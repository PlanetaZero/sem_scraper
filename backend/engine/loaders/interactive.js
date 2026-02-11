/**
 * ESTRATEGIA 3: INTERACCIÓN SIMULADA
 * Para contenido lazy, acordeones, menús colapsados
 * Hace scroll, clicks, expande elementos
 */

const { safeWaitForTimeout } = require('../../utils/pageHelpers');

class InteractiveLoader {
  constructor(page, onProgress = null) {
    this.page = page;
    this.onProgress = onProgress || (() => {});
  }

  /**
   * Interactúa con la página para revelar contenido
   */
  async interact(options = {}) {
    this.onProgress({
      type: 'info',
      message: '[INTERACTIVE] Iniciando interacciones...'
    });

    try {
      // 1. Expandir menús y acordeones
      await this.expandCollapsibles();

      // 2. Scroll para cargar contenido lazy
      await this.scrollToLoad();

      // 3. Clics en elementos que puedan revelar contenido
      await this.clickRevealers();

      // 4. Esperar a que se cargue el contenido nuevo
      await safeWaitForTimeout(this.page, 2000);

      this.onProgress({
        type: 'success',
        message: '[INTERACTIVE] Interacciones completadas'
      });

    } catch (error) {
      this.onProgress({
        type: 'warning',
        message: `[INTERACTIVE] Error en interacciones: ${error.message}`
      });
      // No lanzar error - las interacciones son opcionales
    }
  }

  /**
   * Expande elementos colapsables
   */
  async expandCollapsibles() {
    await this.page.evaluate(() => {
      // Buscar elementos colapsables comunes
      const selectors = [
        '[aria-expanded="false"]',
        '.collapse:not(.show)',
        '.accordion-collapse:not(.show)',
        '[class*="collapsed"]',
        '[class*="expand"]:not([class*="expanded"])'
      ];

      selectors.forEach(selector => {
        try {
          const elements = document.querySelectorAll(selector);
          elements.forEach(el => {
            if (el.offsetParent !== null) { // Solo si es visible
              el.click();
            }
          });
        } catch (e) {
          // Ignorar errores
        }
      });
    });

    await safeWaitForTimeout(this.page, 1000);
  }

  /**
   * Scroll para cargar contenido lazy
   */
  async scrollToLoad() {
    const scrollSteps = 5;
    const scrollDelay = 500;

    for (let i = 0; i < scrollSteps; i++) {
      await this.page.evaluate((step, total) => {
        const scrollHeight = document.body.scrollHeight;
        const scrollPosition = (scrollHeight / total) * step;
        window.scrollTo(0, scrollPosition);
      }, i + 1, scrollSteps);

      await safeWaitForTimeout(this.page, scrollDelay);
    }

    // Volver arriba
    await this.page.evaluate(() => {
      window.scrollTo(0, 0);
    });

    await safeWaitForTimeout(this.page, 500);
  }

  /**
   * Hace clic en elementos que puedan revelar contenido
   */
  async clickRevealers() {
    await this.page.evaluate(() => {
      const revealSelectors = [
        '[class*="load-more"]',
        '[class*="show-more"]',
        '[class*="expand"]',
        '[aria-label*="more"]',
        '[aria-label*="expand"]'
      ];

      revealSelectors.forEach(selector => {
        try {
          const elements = document.querySelectorAll(selector);
          elements.forEach(el => {
            if (el.offsetParent !== null) {
              el.click();
            }
          });
        } catch (e) {
          // Ignorar errores
        }
      });
    });

    await safeWaitForTimeout(this.page, 1000);
  }
}

module.exports = InteractiveLoader;

