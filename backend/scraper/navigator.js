/**
 * Gestor de navegación y esperas inteligentes
 */
class Navigator {
  constructor(page) {
    this.page = page;
  }

  /**
   * Espera inteligente según estrategia
   */
  async waitForContent(strategy) {
    if (!strategy) {
      await safeWaitForTimeout(this.page, 2000);
      return;
    }

    const timeout = strategy.timeout || 30000;

    try {
      switch (strategy.type) {
        case 'selector':
          await this.page.waitForSelector(strategy.value, { timeout });
          break;
        
        case 'text':
          await this.page.waitForFunction(
            (text) => {
              return document.body && 
                     document.body.innerText && 
                     document.body.innerText.includes(text);
            },
            { timeout },
            strategy.value
          );
          break;
        
        case 'function':
          // ✅ SEGURO: Usar whitelist de funciones permitidas (elimina code injection)
          const AllowedFunctions = require('../utils/allowedFunctions');
          try {
            let functionType, functionValue;
            
            if (typeof strategy.value === 'object' && strategy.value !== null) {
              functionType = strategy.value.type || 'custom';
              functionValue = strategy.value.value || strategy.value;
            } else {
              functionType = 'custom';
              functionValue = strategy.value;
            }

            const safeFunction = AllowedFunctions.getFunction(functionType, functionValue);
            await this.page.waitForFunction(safeFunction, { timeout });
          } catch (e) {
            console.warn(`⚠️  Función no permitida o inválida: ${e.message}`);
            // Fallback: espera básica
            await safeWaitForTimeout(this.page, 2000);
          }
          break;
        
        case 'minTextLength':
          const minLength = strategy.value || 100;
          await this.page.waitForFunction(
            (length) => {
              return document.body && 
                     document.body.innerText && 
                     document.body.innerText.length > length;
            },
            { timeout },
            minLength
          );
          break;
        
        case 'time':
          await safeWaitForTimeout(this.page, strategy.value || 2000);
          break;
        
        case 'networkidle':
          // Playwright tiene waitForLoadState
          await this.page.waitForLoadState('networkidle', { timeout });
          break;
        
        default:
          await safeWaitForTimeout(this.page, 2000);
      }
    } catch (error) {
      console.warn(`⚠️  Timeout en espera: ${error.message}`);
    }
  }

  /**
   * Navega a una URL con espera configurada
   */
  async goto(url, options = {}) {
    const waitUntil = options.waitUntil || 'networkidle';
    const timeout = options.timeout || 60000;

    // Playwright usa 'networkidle' en lugar de 'networkidle2'
    const waitUntilOption = waitUntil === 'networkidle2' ? 'networkidle' : waitUntil;

    await this.page.goto(url, {
      waitUntil: waitUntilOption,
      timeout
    });
  }

  /**
   * Extrae enlaces internos de la página
   */
  async extractInternalLinks(baseUrl) {
    const urlObj = new URL(baseUrl);
    const baseOrigin = urlObj.origin;

    const links = await this.page.evaluate((baseOrigin) => {
      const anchors = Array.from(document.querySelectorAll('a[href]'));
      return anchors
        .map(a => {
          try {
            const href = a.getAttribute('href');
            if (!href) return null;
            
            const url = new URL(href, window.location.href);
            
            if (url.origin === baseOrigin) {
              return url.href;
            }
            return null;
          } catch (e) {
            return null;
          }
        })
        .filter(Boolean)
        .filter((url, index, self) => self.indexOf(url) === index);
    }, baseOrigin);

    return links;
  }

  /**
   * Limpia elementos no deseados del DOM
   */
  async cleanContent(excludeSelectors = []) {
    if (!excludeSelectors || excludeSelectors.length === 0) {
      return;
    }

    const selectors = excludeSelectors.join(', ');
    await this.page.evaluate((selectors) => {
      document.querySelectorAll(selectors).forEach(el => el.remove());
    }, selectors);
  }
}

module.exports = Navigator;

