/**
 * SCRAPER POR LOTES
 * Ejecuta scraping de múltiples fuentes con control de concurrencia
 * Cola de tareas, logs por fuente y globales
 */

const UniversalScraper = require('./UniversalScraper');
const SourceManager = require('./sourceManager');
const path = require('path');
const fs = require('fs').promises;

class BatchScraper {
  constructor(sourceManagerOrConfig = {}, onProgress = null) {
    // Si se pasa un SourceManager directamente, usarlo; si no, crear uno nuevo
    if (sourceManagerOrConfig && typeof sourceManagerOrConfig.getAllSources === 'function') {
      // Es un SourceManager
      this.sourceManager = sourceManagerOrConfig;
      this.config = {};
      this.onProgress = onProgress || (() => {});
    } else {
      // Es un config
      this.config = sourceManagerOrConfig;
      this.onProgress = onProgress || (() => {});
      this.sourceManager = new SourceManager(this.onProgress);
    }
    this.outputDir = null;
    this.maxConcurrency = this.config.maxConcurrency || this.config.concurrencyLimit || 1; // Por defecto secuencial
    this.activeTasks = new Set();
    this.completedTasks = [];
    this.failedTasks = [];
  }

  /**
   * Inicializa directorio de salida
   */
  async initialize() {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const projectName = this.config.name || 'batch-import';
    this.outputDir = path.join(process.cwd(), 'output', projectName, timestamp);
    await fs.mkdir(this.outputDir, { recursive: true });

    this.onProgress({
      type: 'success',
      message: `📁 Directorio de salida creado: ${this.outputDir}`
    });
  }

  /**
   * Añade fuentes desde múltiples formatos
   */
  addSources(sources) {
    if (typeof sources === 'string') {
      // URL individual
      return [this.sourceManager.addSourceFromUrl(sources)];
    } else if (Array.isArray(sources)) {
      // Array de URLs
      return sources.map(url => this.sourceManager.addSourceFromUrl(url));
    } else if (sources.text) {
      // Texto con múltiples URLs
      return this.sourceManager.addSourcesFromText(sources.text, sources.config);
    } else if (sources.url) {
      // URL individual con config
      return [this.sourceManager.addSourceFromUrl(sources.url, sources.config)];
    }

    return [];
  }

  /**
   * Construye listas para todas las fuentes
   */
  async buildAllLists() {
    return await this.sourceManager.buildAllLists();
  }

  /**
   * Ejecuta scraping de una fuente
   */
  async scrapeSource(sourceId) {
    const source = this.sourceManager.getSource(sourceId);
    if (!source) {
      throw new Error(`Fuente ${sourceId} no encontrada`);
    }

    if (!source.list) {
      throw new Error(`Lista no construida para fuente ${sourceId}`);
    }

    const selectedPages = source.list.getSelectedPages();
    if (selectedPages.length === 0) {
      this.onProgress({
        type: 'warning',
        message: `⚠️  Fuente ${source.url}: No hay páginas seleccionadas`
      });
      return { sourceId, success: false, reason: 'no_pages_selected' };
    }

    this.onProgress({
      type: 'info',
      message: `🔄 Iniciando scraping de fuente: ${source.url} (${selectedPages.length} páginas)`
    });

    try {
      // Crear directorio específico para esta fuente
      const sourceSlug = this.generateSlug(source.url);
      const sourceOutputDir = path.join(this.outputDir, sourceSlug);
      await fs.mkdir(sourceOutputDir, { recursive: true });

      // Configurar scraper para esta fuente
      const scraperConfig = {
        ...this.config,
        name: `${this.config.name || 'batch'}-${sourceSlug}`,
        startUrl: source.url,
        importList: source.list.toJSON(), // Pasar lista existente
        listMode: 'manual', // Ya tenemos la lista
        output: {
          ...this.config.output,
          baseDir: sourceOutputDir
        }
      };

      const scraper = new UniversalScraper(scraperConfig, (log) => {
        // Prefijar logs con el ID de la fuente
        this.onProgress({
          ...log,
          sourceId: sourceId,
          sourceUrl: source.url,
          message: `[${sourceSlug}] ${log.message}`
        });
      });

      const result = await scraper.run();

      // Actualizar estado de la fuente
      source.status = 'completed';
      source.result = {
        outputDir: sourceOutputDir,
        totalPages: result.totalPages,
        importList: result.importList
      };

      this.onProgress({
        type: 'success',
        message: `✅ Fuente ${source.url} completada: ${result.totalPages} páginas`
      });

      await scraper.cleanup();

      return {
        sourceId,
        success: true,
        result
      };

    } catch (error) {
      source.status = 'error';
      source.error = error.message;

      this.onProgress({
        type: 'error',
        message: `❌ Error en fuente ${source.url}: ${error.message}`
      });

      return {
        sourceId,
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Ejecuta scraping de todas las fuentes con control de concurrencia
   */
  async run() {
    try {
      await this.initialize();

      // Construir listas si no están construidas
      const sources = this.sourceManager.getAllSources();
      const sourcesWithoutList = sources.filter(s => !s.list);
      
      if (sourcesWithoutList.length > 0) {
        this.onProgress({
          type: 'info',
          message: `📋 Construyendo listas para ${sourcesWithoutList.length} fuentes...`
        });
        await this.buildAllLists();
      }

      // Obtener fuentes listas para scrapear
      const readySources = sources.filter(s => s.status === 'ready' && s.list);
      
      if (readySources.length === 0) {
        throw new Error('No hay fuentes listas para scrapear');
      }

      this.onProgress({
        type: 'info',
        message: `🚀 Iniciando scraping de ${readySources.length} fuentes (concurrencia: ${this.maxConcurrency})`
      });

      // Ejecutar con control de concurrencia
      const results = [];
      const queue = [...readySources];
      
      while (queue.length > 0 || this.activeTasks.size > 0) {
        // Iniciar tareas hasta el límite de concurrencia
        while (this.activeTasks.size < this.maxConcurrency && queue.length > 0) {
          const source = queue.shift();
          const task = this.scrapeSource(source.id)
            .then(result => {
              this.activeTasks.delete(source.id);
              results.push(result);
              if (result.success) {
                this.completedTasks.push(result);
              } else {
                this.failedTasks.push(result);
              }
            })
            .catch(error => {
              this.activeTasks.delete(source.id);
              const result = {
                sourceId: source.id,
                success: false,
                error: error.message
              };
              results.push(result);
              this.failedTasks.push(result);
            });

          this.activeTasks.add(source.id);
        }

        // Esperar un poco antes de verificar de nuevo
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      // Generar resumen
      const stats = this.getStats();
      this.onProgress({
        type: 'success',
        message: `✅ Scraping por lotes completado: ${stats.completed} éxito, ${stats.failed} errores`
      });

      return {
        results,
        outputDir: this.outputDir,
        stats,
        sources: this.sourceManager.toJSON()
      };

    } catch (error) {
      this.onProgress({
        type: 'error',
        message: `❌ Error fatal en scraping por lotes: ${error.message}`
      });
      throw error;
    }
  }

  /**
   * Genera slug desde URL
   */
  generateSlug(url) {
    try {
      const urlObj = new URL(url);
      let slug = urlObj.hostname.replace(/^www\./, '');
      if (urlObj.pathname && urlObj.pathname !== '/') {
        slug += '-' + urlObj.pathname.replace(/\//g, '-').replace(/^-|-$/g, '');
      }
      return slug.replace(/[^a-z0-9-]/gi, '-').substring(0, 50);
    } catch (e) {
      return `source-${Date.now()}`;
    }
  }

  /**
   * Obtiene estadísticas
   */
  getStats() {
    return {
      ...this.sourceManager.getStats(),
      completed: this.completedTasks.length,
      failed: this.failedTasks.length,
      active: this.activeTasks.size
    };
  }

  /**
   * Limpia recursos
   */
  async cleanup() {
    // Las tareas activas se cerrarán automáticamente
    this.activeTasks.clear();
  }
}

module.exports = BatchScraper;

