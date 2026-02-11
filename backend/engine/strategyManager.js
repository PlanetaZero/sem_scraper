/**
 * MOTOR DE ESTRATEGIAS
 * Coordina múltiples estrategias con fallback automático
 * Ordenadas por coste: más rápido primero
 */

const FetchLoader = require('./loaders/fetch');
const BrowserLoader = require('./loaders/browser');
const InteractiveLoader = require('./loaders/interactive');
const TechnologyDetector = require('./detectors');

class StrategyManager {
  constructor(onProgress = null) {
    this.onProgress = onProgress || (() => {});
    this.strategies = [];
    this.detector = new TechnologyDetector();
  }

  /**
   * Ejecuta estrategias en orden hasta tener éxito
   */
  async execute(url, config = {}) {
    const result = {
      url,
      success: false,
      strategy: null,
      html: null,
      page: null,
      technologies: {},
      error: null
    };

    // ESTRATEGIA 1: FETCH SIMPLE (más rápido)
    if (config.tryFetch !== false) {
      try {
        this.onProgress({
          type: 'info',
          message: '🔍 Estrategia 1/4: FETCH SIMPLE'
        });

        const fetchLoader = new FetchLoader(this.onProgress);
        const html = await fetchLoader.load(url);

        // Verificar si el HTML tiene contenido suficiente
        if (await FetchLoader.isSuitable(html)) {
          result.success = true;
          result.strategy = 'fetch';
          result.html = html;
          
          // Detectar tecnologías desde HTML
          result.technologies = await this.detector.detectRenderingMode(url, html);
          
          this.onProgress({
            type: 'success',
            message: '✅ Estrategia FETCH exitosa'
          });

          return result;
        } else {
          this.onProgress({
            type: 'warning',
            message: '⚠️  FETCH insuficiente, probando navegador...'
          });
        }

      } catch (error) {
        this.onProgress({
          type: 'warning',
          message: `⚠️  FETCH falló: ${error.message}, probando navegador...`
        });
      }
    }

    // ESTRATEGIA 2: HEADLESS BROWSER
    this.browserLoader = new BrowserLoader(this.onProgress);
    let page = null;

      try {
        this.onProgress({
          type: 'info',
          message: '🔍 Estrategia 2/4: HEADLESS BROWSER'
        });

        page = await this.browserLoader.load(url, {
        waitUntil: config.waitUntil || 'networkidle',
        timeout: config.timeout || 90000,
        browser: config.browser || {}
      });

      // Detectar tecnologías
      result.technologies = await this.detector.detectTechnologies(page);
      
      // Verificar contenido real
      const hasContent = await this.detector.hasRealContent(page);
      
      if (hasContent) {
        result.success = true;
        result.strategy = 'browser';
        result.page = page;
        result.html = await this.browserLoader.getHTML();
        result.browserLoader = this.browserLoader; // Mantener referencia
        
        this.onProgress({
          type: 'success',
          message: '✅ Estrategia BROWSER exitosa'
        });

        // No cerrar el navegador aún - puede necesitarse para interacciones
        return result;
      } else {
        // Si no hay contenido suficiente según el detector, verificar HTML básico
        const html = await this.browserLoader.getHTML();
        if (html && html.length > 500) {
          // Aceptar si hay HTML aunque el texto sea poco (webs minimalistas)
          result.success = true;
          result.strategy = 'browser';
          result.page = page;
          result.html = html;
          result.browserLoader = this.browserLoader;
          this.onProgress({
            type: 'success',
            message: '✅ Estrategia BROWSER exitosa (HTML básico detectado)'
          });
          return result;
        }
        this.onProgress({
          type: 'warning',
          message: '⚠️  BROWSER sin contenido suficiente, probando interacciones...'
        });
      }

    } catch (error) {
      this.onProgress({
        type: 'error',
        message: `❌ BROWSER falló: ${error.message}`
      });
      result.error = error.message;
    }

    // ESTRATEGIA 3: INTERACCIÓN SIMULADA
    if (page && config.tryInteractive !== false) {
      try {
        this.onProgress({
          type: 'info',
          message: '🔍 Estrategia 3/4: INTERACCIÓN SIMULADA'
        });

        const interactiveLoader = new InteractiveLoader(page, this.onProgress);
        await interactiveLoader.interact();

        // Verificar contenido después de interacciones
        const hasContent = await this.detector.hasRealContent(page);
        const isStable = await this.detector.detectContentStability(page);

        if (hasContent && isStable) {
          result.success = true;
          result.strategy = 'interactive';
          result.page = page;
          result.html = await this.browserLoader.getHTML();
          result.browserLoader = this.browserLoader; // Mantener referencia
          
          this.onProgress({
            type: 'success',
            message: '✅ Estrategia INTERACTIVE exitosa'
          });

          return result;
        }

      } catch (error) {
        this.onProgress({
          type: 'warning',
          message: `⚠️  INTERACTIVE falló: ${error.message}`
        });
      }
    }

    // ESTRATEGIA 4: ÚLTIMO INTENTO - Esperar más tiempo
    if (page) {
      try {
        this.onProgress({
          type: 'info',
          message: '🔍 Estrategia 4/4: ESPERA EXTENDIDA'
        });

        await safeWaitForTimeout(page, 5000);
        
        const hasContent = await this.detector.hasRealContent(page);
        
        if (hasContent) {
          result.success = true;
          result.strategy = 'extended-wait';
          result.page = page;
          result.html = await this.browserLoader.getHTML();
          result.browserLoader = this.browserLoader; // Mantener referencia
          
          this.onProgress({
            type: 'success',
            message: '✅ Estrategia EXTENDED-WAIT exitosa'
          });

          return result;
        }

      } catch (error) {
        // Ignorar
      }
    }

    // Si llegamos aquí, ninguna estrategia funcionó
    if (page && this.browserLoader) {
      // NO cerrar navegador aún - puede necesitarse para exportación
      // Se cerrará desde cleanup()
    }

    result.error = 'Todas las estrategias fallaron';
    this.onProgress({
      type: 'error',
      message: '❌ Todas las estrategias fallaron'
    });

    return result;
  }

  /**
   * Limpia recursos
   */
  async cleanup() {
    if (this.browserLoader) {
      await this.browserLoader.close();
      this.browserLoader = null;
    }
  }
}

module.exports = StrategyManager;

