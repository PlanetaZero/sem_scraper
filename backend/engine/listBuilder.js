/**
 * CONSTRUCTOR DE LISTA DE IMPORTACIÓN
 * Construye la lista de páginas a scrapear desde una URL inicial
 * Soporta: manual, automático, híbrido
 */

const IndexDetector = require('./indexDetector');
const ImportList = require('./importList');
const StrategyManager = require('./strategyManager');

class ListBuilder {
  constructor(config = {}, onProgress = null) {
    this.config = config;
    this.onProgress = onProgress || (() => {});
    this.strategyManager = new StrategyManager(this.onProgress);
  }

  /**
   * Construye lista desde URL inicial
   * @param {string} startUrl - URL inicial
   * @param {string} mode - 'manual', 'auto', 'hybrid'
   * @returns {Promise<ImportList>}
   */
  async buildList(startUrl, mode = 'auto') {
    const importList = new ImportList({
      maxDepth: this.config.maxDepth || 2,
      sameDomain: this.config.sameDomain !== false
    });

    if (mode === 'manual') {
      // Solo añadir URL inicial
      importList.addPage(startUrl, {
        title: startUrl,
        depth: 0,
        selected: true
      });
      return importList;
    }

    // Modo auto o hybrid: detectar si es índice y extraer enlaces
    try {
      this.onProgress({
        type: 'info',
        message: `🔍 Analizando URL inicial: ${startUrl}`
      });

      // Cargar página para análisis (siempre usar navegador para detectar índices)
      // Para SPAs, necesitamos más tiempo y esperar networkidle
      const strategyResult = await this.strategyManager.execute(startUrl, {
        waitUntil: 'networkidle',
        timeout: 90000, // Más tiempo para SPAs complejas
        tryFetch: false, // No usar fetch para análisis de índices, necesita JS renderizado
        tryInteractive: false,
        browser: this.config.browser || { headless: true }
      });

      if (!strategyResult.success) {
        // Si falla, intentar con fetch como último recurso
        const fetchResult = await this.strategyManager.execute(startUrl, {
          waitUntil: 'networkidle',
          timeout: 30000,
          tryFetch: true,
          tryInteractive: false,
          browser: this.config.browser || {}
        });
        
        if (!fetchResult.success) {
          throw new Error('No se pudo cargar la página para análisis');
        }
        
        // Si fetch funciona pero no hay página, crear una página mínima para análisis
        if (!fetchResult.page && fetchResult.html) {
          // Para análisis básico desde HTML, podemos continuar
          // pero la detección de índice será limitada
          this.onProgress({
            type: 'warning',
            message: 'Solo HTML disponible, detección de índice limitada'
          });
        }
      }

      if (!strategyResult.page && !strategyResult.html) {
        throw new Error('No se pudo obtener página ni HTML para análisis');
      }

      // Detectar si es índice (solo si tenemos página renderizada)
      let detection = { isIndex: false, confidence: 0.5, reasons: [] };
      
      if (strategyResult.page) {
        const indexDetector = new IndexDetector(strategyResult.page, this.onProgress);
        detection = await indexDetector.detect();
      } else if (strategyResult.html) {
        // Análisis básico desde HTML (limitado)
        this.onProgress({
          type: 'info',
          message: 'Analizando desde HTML estático (detección limitada)'
        });
        // Por defecto, asumir que no es índice si solo tenemos HTML
        detection = { isIndex: false, confidence: 0.3, reasons: ['Solo HTML disponible, análisis limitado'] };
      }

      // Añadir URL inicial
      importList.addPage(startUrl, {
        title: strategyResult.page ? await this.getPageTitle(strategyResult.page) : startUrl,
        depth: 0,
        selected: !detection.isIndex, // Si es índice, no seleccionar para scrapear
        metadata: {
          isIndex: detection.isIndex,
          confidence: detection.confidence,
          reasons: detection.reasons
        }
      });

      // Si es índice, extraer enlaces (solo si tenemos página)
      if (detection.isIndex && strategyResult.page) {
        this.onProgress({
          type: 'info',
          message: `📑 Página es ÍNDICE - extrayendo enlaces...`
        });

        const indexDetector = new IndexDetector(strategyResult.page, this.onProgress);
        const links = await indexDetector.extractIndexLinks(startUrl);
        
        if (links.length > 0) {
          const added = importList.addPages(links.map(link => ({
            url: link.url,
            title: link.title,
            text: link.text,
            depth: 1,
            parent: startUrl,
            selected: true, // Por defecto seleccionados
            metadata: { fromIndex: true }
          })));

          this.onProgress({
            type: 'success',
            message: `✅ ${added} enlaces extraídos y añadidos a la lista`
          });
        } else {
          this.onProgress({
            type: 'warning',
            message: `⚠️  No se encontraron enlaces relevantes en el índice`
          });
        }
      } else {
        this.onProgress({
          type: 'info',
          message: `📄 Página es CONTENIDO - lista lista para scrapear`
        });
      }

      // Cerrar página de análisis
      if (strategyResult.page) {
        try {
          await strategyResult.page.close();
        } catch (e) {
          // Ignorar errores al cerrar
        }
      }

      return importList;

    } catch (error) {
      this.onProgress({
        type: 'error',
        message: `❌ Error construyendo lista: ${error.message}`
      });
      
      // Fallback: añadir solo URL inicial
      importList.addPage(startUrl, {
        title: startUrl,
        depth: 0,
        selected: true
      });
      
      return importList;
    }
  }

  /**
   * Obtiene el título de la página
   */
  async getPageTitle(page) {
    try {
      return await page.evaluate(() => document.title || '');
    } catch (e) {
      return '';
    }
  }

  /**
   * Construye lista desde múltiples URLs manuales
   */
  buildFromUrls(urls) {
    const importList = new ImportList({
      maxDepth: this.config.maxDepth || 0,
      sameDomain: false // Permitir múltiples dominios
    });

    for (const url of urls) {
      importList.addPage(url, {
        title: url,
        depth: 0,
        selected: true
      });
    }

    return importList;
  }
}

module.exports = ListBuilder;

