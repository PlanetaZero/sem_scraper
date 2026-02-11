/**
 * DETECTORES INTELIGENTES
 * Identifican tecnología, modo de renderizado y características de la web
 * Sin asumir nada - solo observar
 */

const { safeWaitForTimeout } = require('../utils/pageHelpers');

class TechnologyDetector {
  constructor(page = null) {
    this.page = page;
  }

  /**
   * Detecta tecnologías usadas en la web
   */
  async detectTechnologies(url) {
    const technologies = {
      spa: false,
      framework: null,
      hasShadowDOM: false,
      hasIframes: false,
      hasInfiniteScroll: false,
      renderingMode: 'unknown',
      requiresJS: false
    };

    if (!this.page) {
      // Detección básica desde URL
      return {
        ...technologies,
        renderingMode: 'static',
        requiresJS: false
      };
    }

    try {
      const detection = await this.page.evaluate(() => {
        const result = {
          spa: false,
          framework: null,
          hasShadowDOM: false,
          hasIframes: false,
          hasInfiniteScroll: false,
          renderingMode: 'unknown',
          requiresJS: false,
          hasReact: false,
          hasVue: false,
          hasAngular: false,
          hasNext: false,
          hasNuxt: false
        };

        // Detectar frameworks
        if (window.React || window.__REACT_DEVTOOLS_GLOBAL_HOOK__) {
          result.framework = 'React';
          result.hasReact = true;
        }
        if (window.Vue || window.__VUE__) {
          result.framework = 'Vue';
          result.hasVue = true;
        }
        if (window.ng || document.querySelector('[ng-version]')) {
          result.framework = 'Angular';
          result.hasAngular = true;
        }
        if (window.__NEXT_DATA__) {
          result.framework = 'Next.js';
          result.hasNext = true;
        }
        if (window.__NUXT__) {
          result.framework = 'Nuxt.js';
          result.hasNuxt = true;
        }

        // Detectar SPA (si hay router)
        if (window.location.hash || 
            window.history.pushState || 
            result.framework ||
            document.querySelector('[router-link], [ng-href], [data-route]')) {
          result.spa = true;
        }

        // Detectar Shadow DOM
        if (document.querySelector('*').shadowRoot || 
            document.querySelector('* /deep/ *') ||
            document.querySelector('* ::shadow *')) {
          result.hasShadowDOM = true;
        }

        // Detectar iframes
        result.hasIframes = document.querySelectorAll('iframe').length > 0;

        // Detectar infinite scroll (indicadores comunes)
        const scrollIndicators = [
          '[class*="infinite"]',
          '[class*="scroll"]',
          '[data-infinite]',
          '[id*="infinite"]'
        ];
        result.hasInfiniteScroll = scrollIndicators.some(selector => 
          document.querySelector(selector) !== null
        );

        // Detectar modo de renderizado
        const bodyText = document.body ? document.body.innerText : '';
        const hasContent = bodyText.length > 100;
        const hasScripts = document.querySelectorAll('script').length > 0;
        
        if (hasContent && !hasScripts) {
          result.renderingMode = 'static';
        } else if (hasContent && hasScripts && !result.spa) {
          result.renderingMode = 'ssr';
        } else if (result.spa) {
          result.renderingMode = 'spa';
        } else {
          result.renderingMode = 'hybrid';
        }

        // Requiere JS si hay scripts y poco contenido inicial
        result.requiresJS = hasScripts && bodyText.length < 500;

        return result;
      });

      return { ...technologies, ...detection };

    } catch (error) {
      return technologies;
    }
  }

  /**
   * Detecta si el contenido está estable (ya no cambia)
   */
  async detectContentStability(page, checkInterval = 1000, maxChecks = 5) {
    if (!page) return true;

    try {
      let previousLength = 0;
      let stableCount = 0;

      for (let i = 0; i < maxChecks; i++) {
        await safeWaitForTimeout(page, checkInterval);
        
        const currentLength = await page.evaluate(() => {
          return document.body ? document.body.innerText.length : 0;
        });

        if (currentLength === previousLength && currentLength > 0) {
          stableCount++;
          if (stableCount >= 2) {
            return true; // Contenido estable
          }
        } else {
          stableCount = 0;
        }

        previousLength = currentLength;
      }

      return stableCount >= 2;

    } catch (error) {
      return false;
    }
  }

  /**
   * Detecta modo de renderizado desde el HTML inicial
   */
  async detectRenderingMode(url, htmlContent = null) {
    if (htmlContent) {
      // Análisis estático del HTML
      const hasScripts = htmlContent.includes('<script');
      const hasReact = htmlContent.includes('react') || htmlContent.includes('React');
      const hasVue = htmlContent.includes('vue') || htmlContent.includes('Vue');
      const hasAngular = htmlContent.includes('angular') || htmlContent.includes('ng-');
      
      if (!hasScripts) {
        return 'static';
      } else if (hasReact || hasVue || hasAngular) {
        return 'spa';
      } else {
        return 'ssr';
      }
    }

    return 'unknown';
  }

  /**
   * Detecta si hay contenido real o solo estructura
   */
  async hasRealContent(page) {
    if (!page) return false;

    try {
      const content = await page.evaluate(() => {
        const body = document.body;
        if (!body) return false;

        const text = body.innerText || body.textContent || '';
        const textLength = text.trim().length;
        
        // Contar elementos con contenido
        const contentElements = body.querySelectorAll('p, article, main, section, h1, h2, h3');
        const hasContentElements = contentElements.length > 0;
        
        // Verificar que no sea solo navegación
        const navElements = body.querySelectorAll('nav, header, footer');
        const navText = Array.from(navElements).reduce((acc, el) => {
          return acc + (el.innerText || '').length;
        }, 0);
        
        const mainText = textLength - navText;
        
        return {
          hasContent: mainText >= 50, // Al menos 50 caracteres de contenido real (para webs simples)
          textLength: mainText,
          hasContentElements
        };
      });

      // Aceptar si tiene contenido suficiente O si tiene elementos de contenido aunque el texto sea poco
      return content.hasContent || (content.hasContentElements && content.textLength >= 30);

    } catch (error) {
      return false;
    }
  }
}

module.exports = TechnologyDetector;

