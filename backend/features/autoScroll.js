/**
 * SCROLL AUTOMÁTICO PARA LAZY LOADING
 * Hace scroll progresivo para cargar contenido lazy
 * Compatible con cualquier página
 */

const { safeWaitForTimeout } = require('../utils/pageHelpers');

class AutoScroll {
  constructor(page, onProgress = null) {
    this.page = page;
    this.onProgress = onProgress || (() => {});
  }

  /**
   * Hace scroll progresivo hasta el final
   */
  async scrollToBottom(options = {}) {
    const {
      scrollDelay = 500, // Delay entre scrolls
      maxScrolls = 20, // Máximo de scrolls
      waitAfterScroll = 1000, // Esperar después de cada scroll
      checkStable = true // Verificar estabilidad
    } = options;

    this.onProgress({
      type: 'info',
      message: '[AUTO-SCROLL] Iniciando scroll automático...'
    });

    let previousHeight = 0;
    let scrollCount = 0;
    let stableCount = 0;

    try {
      while (scrollCount < maxScrolls) {
        // Obtener altura actual
        const currentHeight = await this.page.evaluate(() => {
          return document.body.scrollHeight;
        });

        // Si la altura no cambió, incrementar contador de estabilidad
        if (currentHeight === previousHeight) {
          stableCount++;
          
          // Si está estable por 3 iteraciones, terminar
          if (checkStable && stableCount >= 3) {
            this.onProgress({
              type: 'info',
              message: '[AUTO-SCROLL] Contenido estable, finalizando scroll'
            });
            break;
          }
        } else {
          stableCount = 0;
        }

        // Hacer scroll hacia abajo
        await this.page.evaluate(() => {
          window.scrollTo(0, document.body.scrollHeight);
        });

        // Esperar a que cargue contenido
        await safeWaitForTimeout(this.page, scrollDelay);

        previousHeight = currentHeight;
        scrollCount++;

        this.onProgress({
          type: 'info',
          message: `[AUTO-SCROLL] Scroll ${scrollCount}/${maxScrolls} (altura: ${currentHeight}px)`
        });
      }

      // Volver arriba
      await this.page.evaluate(() => {
        window.scrollTo(0, 0);
      });

      await safeWaitForTimeout(this.page, waitAfterScroll);

      this.onProgress({
        type: 'success',
        message: `[AUTO-SCROLL] Completado: ${scrollCount} scrolls`
      });

      return { scrollCount, finalHeight: previousHeight };

    } catch (error) {
      this.onProgress({
        type: 'warning',
        message: `[AUTO-SCROLL] Error: ${error.message}`
      });
      return { scrollCount, error: error.message };
    }
  }

  /**
   * Scroll suave con pausas
   */
  async smoothScroll(options = {}) {
    const {
      steps = 10, // Pasos de scroll
      delay = 300 // Delay entre pasos
    } = options;

    try {
      const totalHeight = await this.page.evaluate(() => {
        return document.body.scrollHeight;
      });

      const stepSize = totalHeight / steps;

      for (let i = 1; i <= steps; i++) {
        await this.page.evaluate((position) => {
          window.scrollTo(0, position);
        }, stepSize * i);

        await safeWaitForTimeout(this.page, delay);
      }

      // Volver arriba
      await this.page.evaluate(() => {
        window.scrollTo(0, 0);
      });

      return { success: true };

    } catch (error) {
      return { success: false, error: error.message };
    }
  }
}

module.exports = AutoScroll;

