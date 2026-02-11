const { chromium } = require('playwright');

/**
 * Gestor del navegador Playwright
 * Maneja la creación, configuración y limpieza del navegador
 */
class BrowserManager {
  constructor(config = {}) {
    this.browser = null;
    this.context = null;
    this.config = {
      headless: config.headless !== false,
      viewport: config.viewport || { width: 1920, height: 1080 },
      args: config.args || []
    };
  }

  /**
   * Inicializa el navegador y contexto
   */
  async launch() {
    if (this.browser) {
      return this.browser;
    }

    this.browser = await chromium.launch({
      headless: this.config.headless,
      args: this.config.args
    });

    // Crear contexto con viewport
    this.context = await this.browser.newContext({
      viewport: this.config.viewport
    });

    return this.browser;
  }

  /**
   * Crea una nueva página
   */
  async newPage() {
    if (!this.browser) {
      await this.launch();
    }

    if (!this.context) {
      this.context = await this.browser.newContext({
        viewport: this.config.viewport
      });
    }

    const page = await this.context.newPage();
    return page;
  }

  /**
   * Cierra el navegador y contexto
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
  }

  /**
   * Obtiene el navegador actual
   */
  getBrowser() {
    return this.browser;
  }

  /**
   * Obtiene el contexto actual
   */
  getContext() {
    return this.context;
  }
}

module.exports = BrowserManager;

