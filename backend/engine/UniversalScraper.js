/**
 * SCRAPER UNIVERSAL
 * Motor principal que coordina estrategias, detección y extracción
 */

const StrategyManager = require('./strategyManager');
const AIStrategyCoordinator = require('../ai/aiStrategy');
const UniversalExtractor = require('./extractor');
const ContentCleaner = require('./cleaners');
const PDFExporter = require('../scraper/exporterPdf');
const MarkdownExporter = require('../scraper/exporterMd');
const HTMLExporter = require('../exporters/html');
const Indexer = require('../scraper/indexer');

// Nuevas funcionalidades modulares
const AutoScroll = require('../features/autoScroll');
const InteractionHelper = require('../features/interactionHelper');
const ContentDetector = require('../features/contentDetector');
const SemanticCleaner = require('../features/semanticCleaner');
const PageClassifier = require('../features/pageClassifier');
const ProjectManager = require('../features/projectManager');

// Módulo OSINT
const OSINTManager = require('../osint/osintManager');

// Sistema de lista de importación y detección de índice
const IndexDetector = require('./indexDetector');
const ImportList = require('./importList');

// Sistema de detección automática de patrones
const PatternDetector = require('./patternDetector');
const StrategyResolver = require('./strategyResolver');

const path = require('path');
const fs = require('fs').promises;

class UniversalScraper {
  constructor(config, onProgress = null) {
    this.config = config;
    this.onProgress = onProgress || (() => {});
    this.mode = config.mode || 'normal'; // 'normal' o 'intelligent'
    this.strategyManager = new StrategyManager(this.onProgress);
    this.aiCoordinator = new AIStrategyCoordinator(this.onProgress);
    this.strategyResolver = new StrategyResolver(this.onProgress);
    this.outputDir = null;
    this.browserLoader = null; // Mantener referencia al loader del navegador
    
    // Sistema de lista de importación
    if (config.importList) {
      // Si se pasa una lista desde el frontend, reconstruirla
      this.importList = new ImportList({
        maxDepth: config.maxDepth || 2,
        sameDomain: config.sameDomain !== false
      });
      this.importList.fromJSON(config.importList);
    } else {
      this.importList = new ImportList({
        maxDepth: config.maxDepth || 2,
        sameDomain: config.sameDomain !== false
      });
    }
    
    // Inicializar gestor de proyectos si está habilitado
    this.projectManager = config.enableProjectManager !== false 
      ? new ProjectManager() 
      : null;
  }

  /**
   * Inicializa directorio de salida
   */
  async initialize() {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const projectName = this.config.name || 'scraped-site';
    this.outputDir = path.join(process.cwd(), 'output', projectName, timestamp);
    await fs.mkdir(this.outputDir, { recursive: true });

    this.onProgress({
      type: 'success',
      message: `📁 Directorio creado: ${this.outputDir}`
    });
  }

  /**
   * Procesa una URL usando el motor de estrategias
   * Soporta modo NORMAL e INTELIGENTE
   */
  async scrapeUrl(url) {
    this.onProgress({
      type: 'progress',
      message: `🔄 Procesando: ${url} (Modo: ${this.mode === 'intelligent' ? 'Inteligente 🤖' : 'Normal 🔧'})`
    });

    try {
      // NUEVA FUNCIONALIDAD: Detección automática de patrones
      let patternDetection = null;
      let resolvedStrategy = null;

      if (this.config.autoDetectPatterns !== false) {
        try {
          this.onProgress({
            type: 'info',
            message: `🔍 Detectando patrones web automáticamente...`
          });

          // Intentar detección temprana (antes de cargar página completa)
          // Si tenemos HTML inicial, usarlo
          if (this.config.initialHTML) {
            const detector = new PatternDetector(null, this.config.initialHTML, this.onProgress);
            patternDetection = await detector.detect();
          }
        } catch (error) {
          this.onProgress({
            type: 'warning',
            message: `[PATTERN-DETECTION] Error en detección temprana: ${error.message}`
          });
        }
      }

      let strategyResult;

      // MODO INTELIGENTE: IA analiza y recomienda
      if (this.mode === 'intelligent' || this.mode === 'ai') {
        strategyResult = await this.aiCoordinator.intelligentMode(url, {
          waitUntil: this.config.waitUntil,
          timeout: this.config.timeout,
          browser: this.config.browser || {}
        });
      } 
      // MODO NORMAL: Usuario define todo
      else {
        strategyResult = await this.aiCoordinator.normalMode(url, {
          waitUntil: this.config.waitUntil || 'networkidle',
          timeout: this.config.timeout || 90000,
          tryFetch: this.config.tryFetch !== false,
          tryInteractive: this.config.tryInteractive !== false,
          browser: this.config.browser || {}
        });
      }

      // Mantener referencia al browser loader si se usó
      if (strategyResult.strategy !== 'fetch') {
        // El BrowserLoader se mantiene en el StrategyManager
      }

      if (!strategyResult.success) {
        throw new Error(`Estrategias fallaron: ${strategyResult.error}`);
      }

      this.onProgress({
        type: 'info',
        message: `✅ Estrategia exitosa: ${strategyResult.strategy}`
      });

      // NUEVA FUNCIONALIDAD: Interacciones básicas automáticas
      if (strategyResult.page && this.config.autoInteractions !== false) {
        const interactionHelper = new InteractionHelper(strategyResult.page, this.onProgress);
        await interactionHelper.runAll({
          acceptCookies: this.config.autoInteractions?.acceptCookies !== false,
          closeModals: this.config.autoInteractions?.closeModals !== false,
          expandCollapsibles: this.config.autoInteractions?.expandCollapsibles !== false
        });
      }

      // NUEVA FUNCIONALIDAD: Scroll automático para lazy loading
      if (strategyResult.page && this.config.autoScroll) {
        const autoScroll = new AutoScroll(strategyResult.page, this.onProgress);
        await autoScroll.scrollToBottom({
          scrollDelay: this.config.autoScroll.delay || 500,
          maxScrolls: this.config.autoScroll.maxScrolls || 20
        });
      }

      // NUEVA FUNCIONALIDAD: Detección de contenido principal
      let contentSelector = this.config.contentSelector;
      if (!contentSelector && strategyResult.page) {
        // Intentar primero con ContentDetector mejorado
        if (this.config.autoDetectContent !== false) {
          const contentDetector = new ContentDetector(strategyResult.page, this.onProgress);
          contentSelector = await contentDetector.detectMainContent();
        } else {
          // Fallback al método original
          contentSelector = await ContentCleaner.identifyMainContent(strategyResult.page);
        }
        this.onProgress({
          type: 'info',
          message: `📍 Contenido principal detectado: ${contentSelector}`
        });
      }

      // Limpiar elementos no deseados
      if (strategyResult.page && this.config.exclude) {
        await ContentCleaner.removeElements(strategyResult.page, this.config.exclude);
      }

      // NUEVA FUNCIONALIDAD: Limpieza semántica mejorada
      if (strategyResult.page && this.config.semanticClean) {
        const semanticCleaner = new SemanticCleaner(strategyResult.page, this.onProgress);
        await semanticCleaner.clean(this.config.semanticClean);
        if (this.config.semanticClean.preserveSemantic) {
          await semanticCleaner.preserveSemantic();
        }
      }

      // Extraer contenido
      const extractor = new UniversalExtractor(strategyResult.page, this.onProgress);
      const content = await extractor.extract({
        contentSelector: contentSelector || 'body',
        exclude: this.config.exclude || [],
        html: strategyResult.html
      });

      if (!content) {
        throw new Error('No se pudo extraer contenido');
      }

      // NUEVA FUNCIONALIDAD: Detección de índice
      let isIndex = false;
      let indexLinks = [];
      if (strategyResult.page && this.config.autoDetectIndex !== false) {
        try {
          const indexDetector = new IndexDetector(strategyResult.page, this.onProgress);
          const detection = await indexDetector.detect();
          isIndex = detection.isIndex;
          content.isIndex = isIndex;
          content.indexConfidence = detection.confidence;
          content.indexReasons = detection.reasons;

          // Si es índice, extraer enlaces
          if (isIndex) {
            this.onProgress({
              type: 'info',
              message: `📑 Página detectada como ÍNDICE - extrayendo enlaces...`
            });
            indexLinks = await indexDetector.extractIndexLinks(url);
            content.indexLinks = indexLinks;
          }
        } catch (error) {
          this.onProgress({
            type: 'warning',
            message: `[INDEX-DETECTOR] Error: ${error.message}`
          });
        }
      }

      // Agregar metadatos de estrategia
      content.strategy = strategyResult.strategy;
      content.technologies = strategyResult.technologies || {};
      content.page = strategyResult.page; // Mantener página para PDF si se necesita
      content.mode = this.mode; // Modo usado
      content.aiEnhanced = strategyResult.aiEnhanced || false; // Si fue asistido por IA
      content.recommendation = strategyResult.recommendation || null; // Recomendación de IA

      // NUEVA FUNCIONALIDAD: Agregar detección de patrones
      if (patternDetection) {
        content.patternDetection = {
          patterns: patternDetection.patterns.map(p => ({
            pattern: p.pattern,
            confidence: p.confidence,
            reasons: p.reasons || []
          })),
          confidence: patternDetection.confidence,
          recommendedStrategy: patternDetection.recommendedStrategy,
          fallbackStrategy: patternDetection.fallbackStrategy,
          metadata: patternDetection.metadata
        };
      }

      // Agregar estrategia resuelta
      if (resolvedStrategy) {
        content.resolvedStrategy = {
          strategy: resolvedStrategy.strategy,
          fallback: resolvedStrategy.fallback,
          reason: resolvedStrategy.reason,
          patterns: resolvedStrategy.patterns,
          confidence: resolvedStrategy.confidence,
          forced: resolvedStrategy.forced || false
        };
      }

      // NUEVA FUNCIONALIDAD: Análisis OSINT si está habilitado
      if (this.config.osint && this.config.osint.enabled !== false) {
        try {
          const osintManager = new OSINTManager(this.outputDir, this.onProgress);
          const osintResults = await osintManager.analyze(
            strategyResult.page,
            strategyResult.html,
            url,
            strategyResult.technologies
          );
          content.osint = osintResults;
        } catch (error) {
          this.onProgress({
            type: 'warning',
            message: `[OSINT] Error en análisis: ${error.message}`
          });
          // No fallar el scraping si OSINT falla
        }
      }

      // NO cerrar navegador aún - puede necesitarse para PDF
      // Se cerrará en cleanup()

      // Si es índice, añadir enlaces a la lista de importación
      if (isIndex && indexLinks.length > 0) {
        const baseUrl = new URL(url);
        const added = this.importList.addPages(indexLinks.map(link => ({
          url: link.url,
          title: link.title,
          text: link.text,
          depth: 1,
          parent: url,
          metadata: { fromIndex: true }
        })));

        this.onProgress({
          type: 'success',
          message: `📋 ${added} enlaces añadidos a la lista de importación`
        });
      }

      return content;

    } catch (error) {
      this.onProgress({
        type: 'error',
        message: `❌ Error procesando ${url}: ${error.message}`
      });
      throw error;
    }
  }

  /**
   * Ejecuta el scraping completo
   * Ahora usa el sistema de lista de importación
   */
  async run() {
    try {
      await this.initialize();

      // NUEVA FUNCIONALIDAD: Sistema de lista de importación
      // Si no hay lista, construirla desde URL inicial
      if (this.importList.getAllPages().length === 0 && this.config.startUrl) {
        this.onProgress({
          type: 'info',
          message: `📋 Construyendo lista de importación...`
        });

        const ListBuilder = require('./listBuilder');
        const listBuilder = new ListBuilder(this.config, this.onProgress);
        const listMode = this.config.listMode || 'auto'; // 'manual', 'auto', 'hybrid'
        this.importList = await listBuilder.buildList(this.config.startUrl, listMode);
      }

      // Obtener páginas seleccionadas de la lista
      const pagesToScrape = this.importList.getSelectedPages();

      if (pagesToScrape.length === 0) {
        throw new Error('No hay páginas seleccionadas en la lista de importación');
      }

      this.onProgress({
        type: 'info',
        message: `📋 Scrapeando ${pagesToScrape.length} páginas de la lista`
      });

      // Scrapear solo las páginas de la lista
      const results = [];
      for (const pageInfo of pagesToScrape) {
        try {
          this.onProgress({
            type: 'progress',
            message: `🔄 [${results.length + 1}/${pagesToScrape.length}] ${pageInfo.url}`
          });

          const content = await this.scrapeUrl(pageInfo.url);
          
          if (content) {
            // Si es índice, no exportarlo como contenido final
            if (content.isIndex && this.config.skipIndexExport !== false) {
              this.onProgress({
                type: 'info',
                message: `⏭️  Saltando exportación de índice: ${pageInfo.url}`
              });
              this.importList.markCompleted(pageInfo.url, { skipped: true, reason: 'index' });
            } else {
              results.push(content);
              this.importList.markCompleted(pageInfo.url, { success: true });
            }
          }
        } catch (error) {
          this.onProgress({
            type: 'error',
            message: `❌ Error en ${pageInfo.url}: ${error.message}`
          });
          this.importList.markError(pageInfo.url, error);
          // Continuar con siguiente página
        }
      }

      if (results.length === 0) {
        throw new Error('No se procesó ningún contenido');
      }

      this.onProgress({
        type: 'success',
        message: `✅ Scraping completado: ${results.length} páginas procesadas`
      });

      // Exportar resultados
      const formats = this.config.output?.formats || ['markdown'];
      await this.exportResults(results, formats);

      // Guardar estado de la lista
      const listStats = this.importList.getStats();
      this.onProgress({
        type: 'info',
        message: `📊 Estadísticas: ${listStats.success} éxito, ${listStats.error} errores, ${listStats.pending} pendientes`
      });

      return {
        results,
        outputDir: this.outputDir,
        totalPages: results.length,
        importList: this.importList.toJSON()
      };

    } catch (error) {
      this.onProgress({
        type: 'error',
        message: `Error fatal: ${error.message}`
      });
      throw error;
    }
  }

  /**
   * Exporta resultados
   */
  async exportResults(results, formats = ['markdown']) {
    // Exportar HTML (siempre, como fuente de verdad)
    if (formats.includes('html') || this.config.alwaysExportHTML !== false) {
      this.onProgress({ type: 'info', message: 'Exportando HTML limpio...' });
      const htmlExporter = new HTMLExporter(this.outputDir, this.config.output?.html || {});
      await htmlExporter.exportAll(results, this.onProgress);
    }

      // Exportar Markdown
      if (formats.includes('markdown')) {
        this.onProgress({ type: 'info', message: 'Exportando Markdown...' });
        const mdExporter = new MarkdownExporter(this.outputDir, this.config.output?.markdown || {});
        await mdExporter.exportAll(results, this.onProgress);
      }

      // NUEVA FUNCIONALIDAD: Clasificación de páginas
      if (this.config.classifyPages) {
        this.onProgress({ type: 'info', message: 'Clasificando páginas...' });
        const classifier = new PageClassifier({
          useAI: this.config.classifyPages.useAI === true
        });
        
        for (const content of results) {
          content.classification = await classifier.classify(content);
        }
      }

      // NUEVA FUNCIONALIDAD: Registrar en historial de proyecto
      if (this.projectManager && this.config.name) {
        await this.projectManager.recordRun(this.config.name, {
          totalPages: results.length,
          outputDir: this.outputDir,
          success: true,
          timestamp: new Date().toISOString()
        });
      }

    // Exportar PDFs (requiere recrear páginas)
    if (formats.includes('pdf')) {
      this.onProgress({ 
        type: 'warning', 
        message: 'PDF requiere navegador - se generará después si es necesario' 
      });
      // Por ahora, PDF se puede generar después desde HTML
    }

    // Crear índice JSON con metadatos de estrategias
    this.onProgress({ type: 'info', message: 'Generando índice JSON...' });
    const indexer = new Indexer(this.outputDir, this.onProgress);
    
    // Agregar información de estrategias al índice
    const enrichedResults = results.map(r => ({
      ...r,
      strategy: r.strategy || 'unknown',
      technologies: r.technologies || {}
    }));
    
    await indexer.createIndex(enrichedResults);
  }

  /**
   * Limpia recursos
   */
  async cleanup() {
    // Cerrar navegadores si están abiertos
    await this.strategyManager.cleanup();
    await this.aiCoordinator.cleanup();
    
    // Cerrar cualquier browser loader que quede
    if (this.browserLoader) {
      await this.browserLoader.close();
      this.browserLoader = null;
    }
  }
}

module.exports = UniversalScraper;

