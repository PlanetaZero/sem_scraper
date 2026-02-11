const express = require('express');
const router = express.Router();
const ScraperEngine = require('../scraper/ScraperEngine');
const UniversalScraper = require('../engine/UniversalScraper'); // Nuevo scraper universal
const BatchScraper = require('../engine/batchScraper'); // Scraper por lotes
const ListBuilder = require('../engine/listBuilder');
const SourceManager = require('../engine/sourceManager');
const SecurityManager = require('../utils/security');
const PathSanitizer = require('../utils/pathSanitizer'); // ✅ SEGURO: Sanitización de paths
const URLValidator = require('../utils/urlValidator'); // ✅ SEGURO: Validación de URLs
const RegexValidator = require('../utils/regexValidator'); // ✅ SEGURO: Validación de regex
const { scrapingLimiter, batchLimiter, statusLimiter } = require('../middleware/rateLimiter'); // ✅ SEGURO: Rate limiting
const path = require('path');
const fs = require('fs').promises;
const archiver = require('archiver');

// Almacenar sesiones de scraping activas
const activeSessions = new Map();

// Almacenar gestores de fuentes y batch por sesión
const activeSourceManagers = new Map();
const activeBatchScrapers = new Map();

// Gestor de seguridad
const securityManager = new SecurityManager({
  whitelist: process.env.ALLOWED_DOMAINS ? process.env.ALLOWED_DOMAINS.split(',') : [],
  maxConcurrent: parseInt(process.env.MAX_CONCURRENT_SCRAPES) || 1
});

/**
 * POST /api/scrape/start
 * Inicia un proceso de scraping
 * ✅ Rate limiting: 10 requests por hora
 */
router.post('/start', scrapingLimiter, async (req, res) => {
  try {
    const config = req.body;

    // Validación de seguridad
    const validation = securityManager.validateConfig(config);
    if (!validation.valid) {
      return res.status(400).json({
        error: 'Configuración inválida',
        details: validation.errors
      });
    }

    // Verificar límite de concurrencia
    if (!securityManager.canStartScrape()) {
      return res.status(429).json({
        error: 'Límite de concurrencia alcanzado. Ya hay un scraping activo.'
      });
    }

    // Crear ID de sesión
    const sessionId = `scrape-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    // Callback de progreso
    const progressLog = [];
    const onProgress = (data) => {
      progressLog.push({
        ...data,
        timestamp: new Date().toISOString()
      });
    };

    // Registrar inicio
    securityManager.startScrape();

    // Determinar modo: normal o intelligent
    const mode = config.mode || 'normal'; // 'normal' o 'intelligent'
    const useUniversal = config.useUniversal !== false; // Por defecto true
    
    // Configurar modo en el scraper
    if (useUniversal) {
      config.mode = mode;
    }
    
    // Iniciar scraping en background
    const scraper = useUniversal 
      ? new UniversalScraper(config, onProgress)
      : new ScraperEngine(config, onProgress);
    
    scraper.run()
      .then(result => {
        securityManager.endScrape();
        activeSessions.set(sessionId, {
          status: 'completed',
          result,
          progressLog,
          completedAt: new Date().toISOString()
        });
      })
      .catch(error => {
        securityManager.endScrape();
        activeSessions.set(sessionId, {
          status: 'error',
          error: error.message,
          progressLog,
          completedAt: new Date().toISOString()
        });
      });

    activeSessions.set(sessionId, {
      status: 'running',
      progressLog,
      startedAt: new Date().toISOString()
    });

    res.json({
      sessionId,
      status: 'started',
      message: 'Scraping iniciado'
    });

  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
});

/**
 * GET /api/scrape/status/:sessionId
 * Obtiene el estado de una sesión
 * ✅ Rate limiting: 60 requests por minuto (para polling)
 */
router.get('/status/:sessionId', statusLimiter, (req, res) => {
  const session = activeSessions.get(req.params.sessionId);
  
  if (!session) {
    return res.status(404).json({
      error: 'Sesión no encontrada'
    });
  }

  res.json(session);
});

/**
 * GET /api/scrape/download/:sessionId
 * Descarga los resultados como ZIP
 */
router.get('/download/:sessionId', async (req, res) => {
  try {
    const session = activeSessions.get(req.params.sessionId);
    
    if (!session || session.status !== 'completed') {
      return res.status(404).json({
        error: 'Sesión no encontrada o no completada'
      });
    }

    // ✅ SEGURO: Sanitizar path para prevenir path traversal
    const baseOutputDir = path.join(__dirname, '../../output');
    let outputDir;
    try {
      outputDir = PathSanitizer.sanitize(session.result.outputDir, baseOutputDir);
    } catch (pathError) {
      return res.status(403).json({
        error: 'Path inválido o fuera del directorio permitido'
      });
    }
    
    if (!await fileExists(outputDir)) {
      return res.status(404).json({
        error: 'Directorio de salida no encontrado'
      });
    }

    // ✅ SEGURO: Sanitizar nombre de archivo ZIP
    const dirName = path.basename(outputDir);
    const zipFilename = PathSanitizer.sanitizeFilename(`${dirName}.zip`);
    res.attachment(zipFilename);

    const archive = archiver('zip', { zlib: { level: 9 } });
    archive.pipe(res);
    archive.directory(outputDir, false);
    await archive.finalize();

  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
});

/**
 * GET /api/scrape/preview
 * Obtiene URL para preview (proxy de la web)
 */
router.get('/preview', (req, res) => {
  const url = req.query.url;
  
  if (!url) {
    return res.status(400).json({
      error: 'Se requiere parámetro url'
    });
  }

  // ✅ SEGURO: Validar URL con URLValidator
  const urlValidation = URLValidator.validate(url, { 
    requireProtocol: true,
    allowLocalhost: process.env.NODE_ENV === 'development'
  });
  
  if (!urlValidation.valid) {
    return res.status(400).json({
      error: 'URL inválida',
      details: urlValidation.error
    });
  }
  
  // Usar URL normalizada
  const normalizedUrl = urlValidation.url;

  res.json({
    url: url,
    previewUrl: `/api/scrape/proxy?url=${encodeURIComponent(url)}`
  });
});

/**
 * POST /api/scrape/cleanup/:sessionId
 * Limpia recursos de una sesión
 */
router.post('/cleanup/:sessionId', async (req, res) => {
  const session = activeSessions.get(req.params.sessionId);
  
  if (session && session.result && session.result.browser) {
    // Cerrar navegador si está abierto
    try {
      await session.result.browser.close();
    } catch (e) {
      // Ignorar errores al cerrar
    }
  }

  // Asegurar que se libera el slot de concurrencia
  if (session && session.status === 'running') {
    securityManager.endScrape();
  }

  activeSessions.delete(req.params.sessionId);
  
  res.json({
    message: 'Sesión limpiada'
  });
});

/**
 * POST /api/scrape/list/build
 * Construye lista de importación desde URL inicial
 */
router.post('/list/build', async (req, res) => {
  try {
    const { url, mode = 'auto', config = {} } = req.body;

    if (!url) {
      return res.status(400).json({
        error: 'Se requiere URL'
      });
    }

    // ✅ SEGURO: Validar URL con URLValidator
    const urlValidation = URLValidator.validate(url, { 
      requireProtocol: true,
      allowLocalhost: process.env.NODE_ENV === 'development'
    });
    
    if (!urlValidation.valid) {
      return res.status(400).json({
        error: 'URL inválida',
        details: urlValidation.error
      });
    }
    
    // Usar URL normalizada
    const normalizedUrl = urlValidation.url;

    const onProgress = (data) => {
      // Logs se pueden enviar por SSE o WebSocket en el futuro
    };

    const listBuilder = new ListBuilder(config, onProgress);
    const importList = await listBuilder.buildList(normalizedUrl, mode);

    res.json({
      success: true,
      list: importList.toJSON()
    });

  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
});

/**
 * GET /api/scrape/list/:sessionId
 * Obtiene la lista de importación de una sesión
 */
router.get('/list/:sessionId', (req, res) => {
  const session = activeSessions.get(req.params.sessionId);
  
  if (!session) {
    return res.status(404).json({
      error: 'Sesión no encontrada'
    });
  }

  // Si la sesión tiene lista de importación
  if (session.result && session.result.importList) {
    return res.json({
      success: true,
      list: session.result.importList
    });
  }

  res.json({
    success: false,
    message: 'Lista no disponible para esta sesión'
  });
});

/**
 * POST /api/scrape/list/:sessionId/update
 * Actualiza la lista de importación (seleccionar/deseleccionar páginas)
 */
router.post('/list/:sessionId/update', (req, res) => {
  const session = activeSessions.get(req.params.sessionId);
  
  if (!session) {
    return res.status(404).json({
      error: 'Sesión no encontrada'
    });
  }

  if (session.status === 'running') {
    return res.status(400).json({
      error: 'No se puede actualizar lista mientras el scraping está en ejecución'
    });
  }

  const { selectedUrls, deselectedUrls } = req.body;

  if (session.result && session.result.importList) {
    const ImportList = require('../engine/importList');
    const importList = new ImportList();
    importList.fromJSON(session.result.importList);

    if (selectedUrls && selectedUrls.length > 0) {
      importList.setSelected(selectedUrls, true);
    }

    if (deselectedUrls && deselectedUrls.length > 0) {
      importList.setSelected(deselectedUrls, false);
    }

    // Actualizar en la sesión
    session.result.importList = importList.toJSON();

    res.json({
      success: true,
      list: importList.toJSON()
    });
  } else {
    res.status(404).json({
      error: 'Lista no disponible'
    });
  }
});

/**
 * POST /api/scrape/batch/sources/:sessionId
 * Añade una o varias fuentes al gestor de fuentes de la sesión
 */
router.post('/batch/sources/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { sources, config: baseConfig = {} } = req.body; // sources puede ser una URL, un array de URLs o un texto

    if (!sources) {
      return res.status(400).json({ error: 'Se requiere el parámetro "sources"' });
    }

    let sourceManager = activeSourceManagers.get(sessionId);
    if (!sourceManager) {
      sourceManager = new SourceManager({}, (data) => {
        const session = activeSessions.get(sessionId);
        if (session) {
          session.progressLog.push({ ...data, timestamp: new Date().toISOString() });
        }
      });
      activeSourceManagers.set(sessionId, sourceManager);

      // Crear sesión si no existe
      if (!activeSessions.has(sessionId)) {
        activeSessions.set(sessionId, {
          status: 'pending',
          progressLog: [],
          startedAt: new Date().toISOString()
        });
      }
    }

    let newSourceIds = [];
    try {
      if (Array.isArray(sources)) {
        for (const src of sources) {
          if (!src || !src.url) {
            console.warn('Fuente inválida en array:', src);
            continue;
          }
          // ✅ SEGURO: Validar URL con URLValidator
          const urlValidation = URLValidator.validate(src.url, { 
            requireProtocol: true,
            allowLocalhost: process.env.NODE_ENV === 'development'
          });
          
          if (!urlValidation.valid) {
            console.warn(`URL inválida rechazada: ${src.url} - ${urlValidation.error}`);
            continue;
          }
          
          const sourceConfig = { ...baseConfig, listMode: baseConfig.listMode || 'auto' };
          const sourceId = sourceManager.addSourceFromUrl(urlValidation.url, sourceConfig);
          newSourceIds.push(sourceId);
        }
      } else if (typeof sources === 'string') {
        newSourceIds.push(...sourceManager.addSourcesFromText(sources, baseConfig));
      } else if (typeof sources === 'object' && sources.url) {
        // ✅ SEGURO: Validar URL con URLValidator
        const urlValidation = URLValidator.validate(sources.url, { 
          requireProtocol: true,
          allowLocalhost: process.env.NODE_ENV === 'development'
        });
        
        if (!urlValidation.valid) {
          throw new Error(`URL inválida: ${sources.url} - ${urlValidation.error}`);
        }
        
        const sourceConfig = { ...baseConfig, listMode: baseConfig.listMode || 'auto' };
        const sourceId = sourceManager.addSourceFromUrl(urlValidation.url, sourceConfig);
        newSourceIds.push(sourceId);
      } else {
        return res.status(400).json({ error: 'Formato de fuentes inválido. Debe ser: array de objetos {url, name}, string (URLs separadas por líneas), u objeto {url}' });
      }

      if (newSourceIds.length === 0) {
        return res.status(400).json({ error: 'No se pudo añadir ninguna fuente válida' });
      }

      res.json({
        success: true,
        sourceIds: newSourceIds,
        sources: sourceManager.getAllSources().map(s => ({ 
          id: s.id, 
          name: s.url ? URLValidator.getDomain(s.url) || 'Unknown' : 'Unknown', 
          url: s.url, 
          status: s.status 
        }))
      });
    } catch (addError) {
      console.error('Error añadiendo fuentes:', addError);
      throw new Error(`Error al añadir fuentes: ${addError.message}`);
    }

  } catch (error) {
    console.error('Error en /batch/sources:', error);
    res.status(500).json({ error: error.message || 'Error desconocido al añadir fuentes' });
  }
});

/**
 * POST /api/scrape/batch/build-lists/:sessionId
 * Construye las listas de importación para todas las fuentes añadidas o una específica
 */
router.post('/batch/build-lists/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { listMode = 'auto', sourceId } = req.body;

    const sourceManager = activeSourceManagers.get(sessionId);
    if (!sourceManager) {
      return res.status(404).json({ error: 'Gestor de fuentes no encontrado para esta sesión' });
    }

    const session = activeSessions.get(sessionId);
    if (!session) {
      return res.status(404).json({ error: 'Sesión no encontrada' });
    }

    if (sourceId) {
      // Construir lista para una fuente específica
      const source = sourceManager.getSource(sourceId);
      if (!source) {
        return res.status(404).json({ 
          success: false,
          error: `Fuente con ID ${sourceId} no encontrada` 
        });
      }
      
      // Actualizar listMode en la configuración de la fuente
      source.config.listMode = listMode;
      
      try {
        await sourceManager.buildListForSource(sourceId);
      } catch (buildError) {
        console.error(`Error construyendo lista para fuente ${sourceId}:`, buildError);
        return res.status(500).json({
          success: false,
          error: `Error construyendo lista: ${buildError.message}`
        });
      }
    } else {
      // Construir listas para todas las fuentes
      const sources = sourceManager.getAllSources();
      if (sources.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'No hay fuentes añadidas para construir listas'
        });
      }
      
      for (const source of sources) {
        try {
          source.config.listMode = listMode;
          await sourceManager.buildListForSource(source.id);
        } catch (buildError) {
          console.error(`Error construyendo lista para fuente ${source.id}:`, buildError);
          source.status = 'error';
          source.error = buildError.message;
          // Continuar con las siguientes fuentes
        }
      }
    }

    res.json({
      success: true,
      sources: sourceManager.getAllSources().map(s => ({
        id: s.id,
        name: s.url ? (URLValidator.getDomain(s.url) || 'Unknown') : 'Unknown',
        url: s.url,
        status: s.status,
        error: s.error || null,
        importList: s.list ? s.list.toJSON() : null
      }))
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/scrape/batch/start/:sessionId
 * Inicia el scraping por lotes para todas las fuentes
 * ✅ Rate limiting: 5 requests por hora (muy restrictivo)
 */
router.post('/batch/start/:sessionId', batchLimiter, async (req, res) => {
  try {
    const { sessionId } = req.params;
    const globalConfig = req.body;

    const sourceManager = activeSourceManagers.get(sessionId);
    if (!sourceManager) {
      return res.status(404).json({ error: 'Gestor de fuentes no encontrado para esta sesión' });
    }

    if (!securityManager.canStartScrape()) {
      return res.status(429).json({ error: 'Límite de concurrencia alcanzado. Ya hay un scraping activo.' });
    }

    securityManager.startScrape();

    // Configurar directorio de salida si no existe
    if (!globalConfig.outputDir) {
      globalConfig.outputDir = path.join(__dirname, '../../output', `batch-${sessionId}`);
    }

    // Crear BatchScraper con el SourceManager existente y configurar con globalConfig
    // Crear BatchScraper usando el SourceManager existente
    // El BatchScraper modificado acepta un SourceManager como primer parámetro
    const batchConfig = {
      ...globalConfig,
      maxConcurrency: globalConfig.concurrencyLimit || globalConfig.maxConcurrency || 2
    };
    
    const batchScraper = new BatchScraper(sourceManager, (data) => {
      const session = activeSessions.get(sessionId);
      if (session) {
        session.progressLog.push({ ...data, timestamp: new Date().toISOString() });
      }
    });
    
    // Aplicar configuración global al BatchScraper
    batchScraper.config = { ...batchScraper.config, ...batchConfig };
    batchScraper.maxConcurrency = batchConfig.maxConcurrency;
    activeBatchScrapers.set(sessionId, batchScraper);

    // Actualizar estado de la sesión
    if (!activeSessions.has(sessionId)) {
      activeSessions.set(sessionId, {
        status: 'running',
        progressLog: [],
        startedAt: new Date().toISOString()
      });
    } else {
      activeSessions.get(sessionId).status = 'running';
    }

    // Ejecutar scraping por lotes en background
    batchScraper.run()
      .then(result => {
        securityManager.endScrape();
        const session = activeSessions.get(sessionId);
        if (session) {
          session.status = 'completed';
          session.result = { 
            results: result.results || [], 
            outputDir: result.outputDir || globalConfig.outputDir, 
            totalPages: result.results ? result.results.length : 0,
            stats: result.stats
          };
          session.completedAt = new Date().toISOString();
        }
      })
      .catch(error => {
        securityManager.endScrape();
        const session = activeSessions.get(sessionId);
        if (session) {
          session.status = 'error';
          session.error = error.message;
          session.completedAt = new Date().toISOString();
        }
      });

    res.json({
      sessionId,
      status: 'batch_started',
      message: 'Scraping por lotes iniciado'
    });

  } catch (error) {
    securityManager.endScrape();
    res.status(500).json({ error: error.message });
  }
});

/**
 * Helper: verificar si archivo/carpeta existe
 */
async function fileExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

module.exports = router;

