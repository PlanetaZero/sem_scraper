/**
 * ESTRATEGIA 2: HEADLESS BROWSER
 * Para SPAs, contenido dinámico, JS intensivo
 * Usa Playwright para renderizado real
 */

const { chromium } = require('playwright');
const SafeLoader = require('../../scraper/loader');
const { safeWaitForTimeout } = require('../../utils/pageHelpers');

class BrowserLoader {
  constructor(onProgress = null) {
    this.onProgress = onProgress || (() => {});
    this.browser = null;
    this.context = null;
    this.page = null;
  }

  /**
   * Inicializa el navegador
   */
  async initialize(config = {}) {
    if (this.browser) {
      return;
    }

    this.onProgress({
      type: 'info',
      message: '[BROWSER] Iniciando navegador...'
    });

    this.browser = await chromium.launch({
      headless: config.headless !== false,
      args: config.args || []
    });

    this.context = await this.browser.newContext({
      viewport: config.viewport || { width: 1920, height: 1080 }
    });

    this.page = await this.context.newPage();
  }

  /**
   * Carga URL con navegador
   */
  async load(url, options = {}) {
    await this.initialize(options.browser || {});

    this.onProgress({
      type: 'info',
      message: `[BROWSER] Cargando: ${url}`
    });

    try {
      const loader = new SafeLoader(this.page, this.onProgress);
      await loader.safeLoad(url, {
        waitUntil: options.waitUntil || 'networkidle',
        timeout: options.timeout || 90000,
        retries: 2
      });

      // Esperar estabilización
      if (options.waitForStability !== false) {
        await safeWaitForTimeout(this.page, 2000);
      }

      this.onProgress({
        type: 'success',
        message: '[BROWSER] Carga exitosa'
      });

      return this.page;

    } catch (error) {
      this.onProgress({
        type: 'error',
        message: `[BROWSER] Error: ${error.message}`
      });
      throw error;
    }
  }

  /**
   * Obtiene HTML del DOM renderizado
   */
  async getHTML() {
    if (!this.page) {
      throw new Error('Página no cargada');
    }

    return await this.page.evaluate(() => {
      return document.documentElement.outerHTML;
    });
  }

  /**
   * Cierra el navegador
   */
  async close() {
    if (this.context) {
      await this.context.close();
      this.context = null;
    }
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
    this.page = null;
  }
}

module.exports = BrowserLoader;

