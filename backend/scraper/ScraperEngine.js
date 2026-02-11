/**
 * FASE 1 - CORE ROBUSTO
 * Motor principal de scraping refactorizado
 * Usa loader seguro, router y extractor robustos
 */

const BrowserManager = require('./browser');
const SafeLoader = require('./loader');
const RouteDiscoverer = require('./router');
const UniversalExtractor = require('../engine/extractor');
const PDFExporter = require('./exporterPdf');
const MarkdownExporter = require('./exporterMd');
const Indexer = require('./indexer');
const path = require('path');
const fs = require('fs').promises;

class ScraperEngine {
  constructor(config, onProgress = null) {
    this.config = config;
    this.onProgress = onProgress || (() => {});
    this.browserManager = new BrowserManager(config.browser || {});
    this.visitedUrls = new Set();
    this.outputDir = null;
    this.page = null;
  }

  /**
   * Inicializa el entorno
   */
  async initialize() {
    this.onProgress({ type: 'info', message: 'Iniciando navegador...' });
    
    await this.browserManager.launch();
    this.page = await this.browserManager.newPage();

    // Crear directorio de salida con estructura organizada
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const projectName = this.config.name || 'scraped-site';
    this.outputDir = path.join(process.cwd(), 'output', projectName, timestamp);
    await fs.mkdir(this.outputDir, { recursive: true });

    this.onProgress({ type: 'success', message: `Directorio creado: ${this.outputDir}` });
  }

  /**
   * Procesa una URL con loader seguro
   * ⛔ Si falla safeLoad, aborta el scraping
   */
  async scrapeUrl(url) {
    if (this.visitedUrls.has(url)) {
      return null;
    }

    this.visitedUrls.add(url);
    this.onProgress({ type: 'progress', message: `Procesando: ${url}` });

    try {
      // Usar loader seguro con reintentos
      const loader = new SafeLoader(this.page, this.onProgress);
      const loaded = await loader.safeLoad(url, {
        waitUntil: this.config.waitUntil || 'networkidle',
        timeout: this.config.timeout || 90000, // Aumentado a 90 segundos para SPAs
        retries: 3
      });

      // ⛔ Si la carga falló, abortar
      if (!loaded) {
        throw new Error('Carga fallida, abortando scraping');
      }

      // Esperar contenido según estrategia
      if (this.config.waitStrategy) {
        await loader.waitForContent(this.config.waitStrategy);
      }

      // Extraer contenido usando UniversalExtractor (soporta Shadow DOM, iframes, etc.)
      const extractor = new UniversalExtractor(this.page, this.onProgress);
      const content = await extractor.extract({
        contentSelector: this.config.contentSelector || 'body',
        exclude: this.config.exclude || []
      });

      if (!content) {
        this.onProgress({ type: 'warning', message: `No se pudo extraer contenido de ${url}` });
        throw new Error('Extracción de contenido fallida, abortando');
      }

      return content;

    } catch (error) {
      this.onProgress({ type: 'error', message: `Error crítico en ${url}: ${error.message}` });
      // ⛔ Lanzar error para abortar el proceso completo
      throw error;
    }
  }

  /**
   * Descubre y procesa URLs
   */
  async discoverAndScrape() {
    const results = [];

    // URLs iniciales
    const urlsToProcess = [this.config.startUrl];
    
    if (this.config.routes && Array.isArray(this.config.routes)) {
      const baseUrl = new URL(this.config.startUrl);
      this.config.routes.forEach(route => {
        const url = route.startsWith('http') ? route : new URL(route, baseUrl.origin).href;
        if (!urlsToProcess.includes(url)) {
          urlsToProcess.push(url);
        }
      });
    }

    // Procesar URLs iniciales
    // ⛔ Si falla alguna URL inicial, abortar todo
    for (const url of urlsToProcess) {
      try {
        const result = await this.scrapeUrl(url);
        if (result) {
          results.push(result);
          this.onProgress({ type: 'success', message: `Página procesada correctamente: ${url}` });
        }
      } catch (error) {
        this.onProgress({ type: 'error', message: `Abortando: ${error.message}` });
        throw error; // Abortar todo el proceso
      }
    }

    // Auto-descubrimiento
    if (this.config.autoDiscover !== false) {
      this.onProgress({ type: 'info', message: 'Auto-descubriendo rutas...' });
      
      // Esperar un poco más para que la SPA cargue completamente
      const { safeWaitForTimeout } = require('../utils/pageHelpers');
      await safeWaitForTimeout(this.page, 2000);
      
      const router = new RouteDiscoverer(this.page, this.onProgress);
      const discoveredRoutes = await router.discoverInternalRoutes(this.config.startUrl, {
        sameDomainOnly: true,
        includeHashRoutes: true,
        maxRoutes: this.config.maxPages || 100
      });

      this.onProgress({ 
        type: 'info', 
        message: `Encontradas ${discoveredRoutes.length} rutas antes de filtrar` 
      });

      // Filtrar rutas
      const filteredRoutes = router.filterRoutes(
        discoveredRoutes,
        this.config.includePatterns || [],
        this.config.excludePatterns || []
      );

      this.onProgress({ 
        type: 'info', 
        message: `Procesando ${filteredRoutes.length} rutas descubiertas (después de filtrar)` 
      });

      // Procesar rutas descubiertas
      // ⚠️ Si falla una ruta descubierta, continuar con las siguientes (no abortar)
      for (const route of filteredRoutes) {
        if (this.visitedUrls.has(route)) continue;
        
        try {
          const result = await this.scrapeUrl(route);
          if (result) {
            results.push(result);
            this.onProgress({ type: 'success', message: `Página procesada correctamente: ${route}` });
          }
        } catch (error) {
          // Para rutas descubiertas, solo loguear y continuar
          this.onProgress({ type: 'warning', message: `Error en ruta descubierta ${route}, continuando...` });
          continue;
        }

        // Límite de páginas
        if (this.config.maxPages && results.length >= this.config.maxPages) {
          this.onProgress({ type: 'info', message: `Límite alcanzado: ${this.config.maxPages} páginas` });
          break;
        }
      }
    }

    return results;
  }

  /**
   * Exporta resultados según formatos configurados
   */
  async exportResults(results, formats = ['markdown']) {
    const exportResults = {
      pdf: [],
      markdown: []
    };

    // Exportar PDFs
    if (formats.includes('pdf')) {
      this.onProgress({ type: 'info', message: 'Exportando PDFs...' });
      const pdfExporter = new PDFExporter(this.page, this.outputDir, this.config.output?.pdf || {});
      exportResults.pdf = await pdfExporter.exportAll(results, this.onProgress);
    }

    // Exportar Markdown
    if (formats.includes('markdown')) {
      this.onProgress({ type: 'info', message: 'Exportando Markdown...' });
      const mdExporter = new MarkdownExporter(this.outputDir, this.config.output?.markdown || {});
      exportResults.markdown = await mdExporter.exportAll(results, this.onProgress);
    }

    // Crear índice JSON
    this.onProgress({ type: 'info', message: 'Generando índice JSON...' });
    const indexer = new Indexer(this.outputDir, this.onProgress);
    await indexer.createIndex(results);

    return exportResults;
  }

  /**
   * Ejecuta el proceso completo
   */
  async run() {
    try {
      await this.initialize();
      
      const results = await this.discoverAndScrape();
      
      if (results.length === 0) {
        await this.browserManager.close();
        return { 
          results: [], 
          outputDir: this.outputDir, 
          totalPages: 0 
        };
      }

      this.onProgress({ type: 'success', message: `Scraping completado: ${results.length} páginas` });

      // Exportar según formatos
      const formats = this.config.output?.formats || ['markdown'];
      await this.exportResults(results, formats);

      // Cerrar navegador solo si no se necesita para PDFs
      if (!formats.includes('pdf')) {
        await this.browserManager.close();
      }

      return {
        results,
        outputDir: this.outputDir,
        totalPages: results.length,
        page: formats.includes('pdf') ? this.page : null,
        browser: formats.includes('pdf') ? this.browserManager.getBrowser() : null
      };

    } catch (error) {
      await this.browserManager.close();
      throw error;
    }
  }

  /**
   * Cierra recursos
   */
  async cleanup() {
    await this.browserManager.close();
  }
}

module.exports = ScraperEngine;
