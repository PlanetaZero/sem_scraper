/**
 * INTERACCIÓN BÁSICA AUTOMÁTICA
 * Expande elementos, acepta cookies, cierra modales
 * Compatible con HTML clásico y SPAs
 */

const { safeWaitForTimeout } = require('../utils/pageHelpers');

class InteractionHelper {
  constructor(page, onProgress = null) {
    this.page = page;
    this.onProgress = onProgress || (() => {});
  }

  /**
   * Acepta cookies automáticamente
   */
  async acceptCookies() {
    this.onProgress({
      type: 'info',
      message: '[INTERACTION] Buscando banner de cookies...'
    });

    try {
      const clicked = await this.page.evaluate(() => {
        // Selectores comunes para botones de cookies
        const selectors = [
          'button[id*="cookie"]',
          'button[class*="cookie"]',
          'button[id*="accept"]',
          'button[class*="accept"]',
          '[id*="cookie"] button',
          '[class*="cookie"] button',
          'button:has-text("Aceptar")',
          'button:has-text("Accept")',
          'button:has-text("Aceptar todas")',
          'button:has-text("Accept all")',
          '[data-testid*="cookie"]',
          '[aria-label*="cookie" i]',
          '[aria-label*="accept" i]'
        ];

        for (const selector of selectors) {
          try {
            const elements = document.querySelectorAll(selector);
            for (const el of elements) {
              const text = el.textContent?.toLowerCase() || '';
              if (text.includes('accept') || text.includes('aceptar') || 
                  text.includes('ok') || text.includes('agree')) {
                if (el.offsetParent !== null) { // Visible
                  el.click();
                  return true;
                }
              }
            }
          } catch (e) {
            // Continuar con siguiente selector
          }
        }

        return false;
      });

      if (clicked) {
        await safeWaitForTimeout(this.page, 1000);
        this.onProgress({
          type: 'success',
          message: '[INTERACTION] Cookies aceptadas'
        });
        return true;
      }

      return false;

    } catch (error) {
      this.onProgress({
        type: 'warning',
        message: `[INTERACTION] Error aceptando cookies: ${error.message}`
      });
      return false;
    }
  }

  /**
   * Cierra modales y popups
   */
  async closeModals() {
    this.onProgress({
      type: 'info',
      message: '[INTERACTION] Buscando modales...'
    });

    try {
      const closed = await this.page.evaluate(() => {
        // Selectores comunes para cerrar modales
        const closeSelectors = [
          'button[aria-label*="close" i]',
          'button[aria-label*="cerrar" i]',
          'button[class*="close"]',
          'button[class*="modal-close"]',
          '[class*="modal"] button[class*="close"]',
          '[class*="popup"] button',
          '[data-dismiss="modal"]',
          '.modal-close',
          '.popup-close'
        ];

        for (const selector of closeSelectors) {
          try {
            const elements = document.querySelectorAll(selector);
            for (const el of elements) {
              if (el.offsetParent !== null) {
                el.click();
                return true;
              }
            }
          } catch (e) {
            // Continuar
          }
        }

        return false;
      });

      if (closed) {
        await safeWaitForTimeout(this.page, 500);
        this.onProgress({
          type: 'success',
          message: '[INTERACTION] Modal cerrado'
        });
        return true;
      }

      return false;

    } catch (error) {
      return false;
    }
  }

  /**
   * Expande elementos colapsables
   */
  async expandCollapsibles() {
    this.onProgress({
      type: 'info',
      message: '[INTERACTION] Expandiendo elementos colapsables...'
    });

    try {
      const expanded = await this.page.evaluate(() => {
        let count = 0;

        // Buscar elementos colapsables
        const selectors = [
          '[aria-expanded="false"]',
          '.collapse:not(.show)',
          '.accordion-collapse:not(.show)',
          '[class*="collapsed"]',
          'details:not([open])'
        ];

        selectors.forEach(selector => {
          try {
            const elements = document.querySelectorAll(selector);
            elements.forEach(el => {
              if (el.offsetParent !== null) {
                el.click();
                count++;
              }
            });
          } catch (e) {
            // Ignorar
          }
        });

        return count;
      });

      if (expanded > 0) {
        await safeWaitForTimeout(this.page, 1000);
        this.onProgress({
          type: 'success',
          message: `[INTERACTION] ${expanded} elementos expandidos`
        });
        return expanded;
      }

      return 0;

    } catch (error) {
      this.onProgress({
        type: 'warning',
        message: `[INTERACTION] Error expandiendo: ${error.message}`
      });
      return 0;
    }
  }

  /**
   * Ejecuta todas las interacciones básicas
   */
  async runAll(options = {}) {
    const {
      acceptCookies: doCookies = true,
      closeModals: doModals = true,
      expandCollapsibles: doExpand = true
    } = options;

    const results = {};

    if (doCookies) {
      results.cookies = await this.acceptCookies();
    }

    if (doModals) {
      results.modals = await this.closeModals();
    }

    if (doExpand) {
      results.expanded = await this.expandCollapsibles();
    }

    return results;
  }
}

module.exports = InteractionHelper;

