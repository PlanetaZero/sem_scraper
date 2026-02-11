/**
 * FASE 1 - CORE ROBUSTO
 * Loader seguro para SPAs con manejo de frames desprendidos
 * NO usa waitForSelector frágil
 * Reintentos automáticos si el frame se desprende
 */

const { safeWaitForTimeout, isPageValid } = require('../utils/pageHelpers');

class SafeLoader {
  constructor(page, onProgress = null) {
    this.page = page;
    this.onProgress = onProgress || (() => {});
    this.maxRetries = 3;
  }

  /**
   * Carga segura de una URL con reintentos
   * Maneja frames desprendidos y errores de navegación
   */
  async safeLoad(url, options = {}) {
    const {
      waitUntil = 'networkidle2',
      timeout = 60000,
      retries = this.maxRetries
    } = options;

    let lastError = null;

    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        this.onProgress({
          type: 'info',
          message: attempt > 1 
            ? `Reintentando carga (${attempt}/${retries}): ${url}`
            : `Cargando: ${url}`
        });

        // Verificar que la página sigue siendo válida (Playwright)
        if (this.page.isClosed()) {
          throw new Error('Página cerrada inesperadamente');
        }

        // Verificar que la página es válida
        const { isPageValid } = require('../utils/pageHelpers');
      if (!isPageValid(this.page)) {
          throw new Error('Página no válida - puede estar desprendida');
        }

        // Navegar con manejo de errores (Playwright usa 'load' o 'networkidle')
        const waitUntilOption = waitUntil === 'networkidle2' ? 'networkidle' : waitUntil;
        
        // Aumentar timeout para SPAs que tardan más
        const navigationTimeout = Math.max(timeout, 90000); // Mínimo 90 segundos
        
        await this.page.goto(url, {
          waitUntil: waitUntilOption,
          timeout: navigationTimeout
        });

        // Verificar que la navegación fue exitosa
        const currentUrl = this.page.url();
        if (!currentUrl || currentUrl === 'about:blank') {
          throw new Error('Navegación falló - URL inválida');
        }

        // Espera pasiva para que el contenido se renderice
        if (isPageValid(this.page)) {
          await safeWaitForTimeout(this.page, 1000);
        } else {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }

        // Verificar que el frame principal sigue activo
        const frameValid = await this.checkFrameValidity();
        if (!frameValid) {
          throw new Error('Frame principal desprendido');
        }

        this.onProgress({
          type: 'success',
          message: `Carga exitosa: ${url}`
        });

        return true;

      } catch (error) {
        lastError = error;
        const errorMsg = error.message || 'Error desconocido';

        this.onProgress({
          type: 'warning',
          message: `Intento ${attempt}/${retries} falló: ${errorMsg}`
        });

        // Si es el último intento, lanzar el error
        if (attempt === retries) {
          this.onProgress({
            type: 'error',
            message: `No se pudo cargar después de ${retries} intentos: ${url}`
          });
          throw new Error(`Error después de ${retries} intentos: ${errorMsg}`);
        }

        // Esperar antes de reintentar (con verificación)
        if (isPageValid(this.page)) {
          await safeWaitForTimeout(this.page, 2000);
        } else {
          await new Promise(resolve => setTimeout(resolve, 2000));
        }

        // Intentar resetear la navegación
        try {
          await this.resetNavigation();
        } catch (resetError) {
          // Si el reset falla, continuar de todas formas
          this.onProgress({
            type: 'warning',
            message: 'Reset de navegación falló, continuando...'
          });
        }
      }
    }

    throw lastError;
  }

  /**
   * Verifica que el frame principal sigue siendo válido
   * Evalúa desde document.body sin depender de frames
   */
  async checkFrameValidity() {
    try {
      const isValid = await this.page.evaluate(() => {
        // Verificar que document y body existen
        if (!document || !document.body) {
          return false;
        }

        // Verificar que no estamos en about:blank
        if (window.location.href === 'about:blank') {
          return false;
        }

        return true;
      });

      return isValid;
    } catch (error) {
      // Si la evaluación falla, el frame probablemente se desprendió
      return false;
    }
  }

  /**
   * Resetea la navegación limpiamente
   * Útil cuando un frame se desprende
   */
  async resetNavigation() {
    try {
      // Intentar navegar a about:blank para resetear
      await this.page.goto('about:blank', { waitUntil: 'domcontentloaded', timeout: 5000 });
      if (isPageValid(this.page)) {
        await safeWaitForTimeout(this.page, 500);
      } else {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
      return true;
    } catch (error) {
      // Si falla, intentar recargar la página actual
      try {
        await this.page.reload({ waitUntil: 'domcontentloaded', timeout: 5000 });
        return true;
      } catch (reloadError) {
        return false;
      }
    }
  }

  /**
   * Espera pasiva controlada basada en contenido
   * NO usa waitForSelector frágil
   * Evalúa desde document.body directamente
   */
  async waitForContent(strategy) {
    if (!strategy) {
      // Espera por defecto
      await safeWaitForTimeout(this.page, 2000);
      return;
    }

    const timeout = strategy.timeout || 30000;
    const startTime = Date.now();

    this.onProgress({
      type: 'info',
      message: `Esperando contenido (estrategia: ${strategy.type})...`
    });

    while (Date.now() - startTime < timeout) {
      try {
        // Verificar que el frame sigue válido
        const frameValid = await this.checkFrameValidity();
        if (!frameValid) {
          throw new Error('Frame desprendido durante espera');
        }

        // Evaluar condición desde document.body
        const conditionMet = await this.evaluateCondition(strategy);

        if (conditionMet) {
          this.onProgress({
            type: 'success',
            message: 'Contenido listo'
          });
          return;
        }

        // Esperar un poco antes de verificar de nuevo
          if (isPageValid(this.page)) {
            await safeWaitForTimeout(this.page, 500);
          } else {
          await new Promise(resolve => setTimeout(resolve, 500));
        }

      } catch (error) {
        // Si el frame se desprende, intentar recuperar
        if (error.message.includes('desprendido') || error.message.includes('detached')) {
          this.onProgress({
            type: 'warning',
            message: 'Frame desprendido durante espera, reintentando...'
          });
          
          if (isPageValid(this.page)) {
            await safeWaitForTimeout(this.page, 1000);
          } else {
            await new Promise(resolve => setTimeout(resolve, 1000));
          }
          continue;
        }

        // Otros errores: continuar intentando hasta timeout
          if (isPageValid(this.page)) {
            await safeWaitForTimeout(this.page, 500);
          } else {
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      }
    }

    // Timeout alcanzado
    this.onProgress({
      type: 'warning',
      message: `Timeout en espera de contenido (${timeout}ms)`
    });
  }

  /**
   * Evalúa condición de espera desde document.body
   * Maneja errores de frames desprendidos
   */
  async evaluateCondition(strategy) {
    try {
      switch (strategy.type) {
        case 'minTextLength': {
          const minLength = strategy.value || 100;
          return await this.page.evaluate((length) => {
            if (!document || !document.body) return false;
            const text = document.body.innerText || document.body.textContent || '';
            return text.length > length;
          }, minLength);
        }

        case 'time': {
          // Para tiempo fijo, usar safeWaitForTimeout
          const delay = strategy.value || 2000;
          if (isPageValid(this.page)) {
            await safeWaitForTimeout(this.page, delay);
          } else {
            await new Promise(resolve => setTimeout(resolve, delay));
          }
          return true;
        }

        case 'selector': {
          // Usar evaluación directa en lugar de waitForSelector
          return await this.page.evaluate((selector) => {
            if (!document || !document.body) return false;
            const element = document.querySelector(selector);
            return element !== null;
          }, strategy.value);
        }

        case 'text': {
          return await this.page.evaluate((text) => {
            if (!document || !document.body) return false;
            const bodyText = document.body.innerText || document.body.textContent || '';
            return bodyText.includes(text);
          }, strategy.value);
        }

        case 'function': {
          // ✅ SEGURO: Usar whitelist de funciones permitidas (elimina code injection)
          const AllowedFunctions = require('../utils/allowedFunctions');
          try {
            // Si strategy.value es un objeto con type y value, usarlo
            // Si es un string, asumir que es el tipo de función
            let functionType, functionValue;
            
            if (typeof strategy.value === 'object' && strategy.value !== null) {
              functionType = strategy.value.type || 'custom';
              functionValue = strategy.value.value || strategy.value;
            } else {
              // Para compatibilidad: si es string, intentar como tipo de función
              functionType = 'custom';
              functionValue = strategy.value;
            }

            const safeFunction = AllowedFunctions.getFunction(functionType, functionValue);
            return await this.page.evaluate(safeFunction);
          } catch (e) {
            this.onProgress({
              type: 'warning',
              message: `Función no permitida o inválida: ${e.message}`
            });
            return false;
          }
        }

        default:
          return true;
      }
    } catch (error) {
      // Si la evaluación falla (frame desprendido), retornar false
      if (error.message.includes('detached') || error.message.includes('desprendido')) {
        return false;
      }
      throw error;
    }
  }
}

module.exports = SafeLoader;

