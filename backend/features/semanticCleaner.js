/**
 * LIMPIEZA SEMÁNTICA MEJORADA
 * Elimina ruido manteniendo estructura semántica
 * Preserva contenido importante
 */

class SemanticCleaner {
  constructor(page, onProgress = null) {
    this.page = page;
    this.onProgress = onProgress || (() => {});
  }

  /**
   * Limpia elementos de ruido manteniendo estructura
   */
  async clean(options = {}) {
    const {
      removeAds = true,
      removeNavigation = false, // Por defecto mantener navegación
      removeComments = true,
      removeScripts = true,
      removeStyles = false,
      removeSocial = true,
      keepSemantic = true // Mantener elementos semánticos
    } = options;

    try {
      const removed = await this.page.evaluate((opts) => {
        let count = 0;

        // Remover anuncios
        if (opts.removeAds) {
          const adSelectors = [
            '[class*="ad"]',
            '[id*="ad"]',
            '[class*="advertisement"]',
            '[class*="banner"]',
            'iframe[src*="ads"]',
            'iframe[src*="doubleclick"]'
          ];

          adSelectors.forEach(selector => {
            try {
              document.querySelectorAll(selector).forEach(el => {
                el.remove();
                count++;
              });
            } catch (e) {}
          });
        }

        // Remover comentarios
        if (opts.removeComments) {
          document.querySelectorAll('.comment, .comments, [class*="comment"]').forEach(el => {
            el.remove();
            count++;
          });
        }

        // Remover scripts
        if (opts.removeScripts) {
          document.querySelectorAll('script').forEach(el => {
            el.remove();
            count++;
          });
        }

        // Remover estilos inline (opcional)
        if (opts.removeStyles) {
          document.querySelectorAll('style').forEach(el => {
            el.remove();
            count++;
          });
        }

        // Remover widgets sociales
        if (opts.removeSocial) {
          const socialSelectors = [
            '[class*="share"]',
            '[class*="social"]',
            '[id*="share"]',
            '[id*="social"]',
            '.share-buttons',
            '.social-media'
          ];

          socialSelectors.forEach(selector => {
            try {
              document.querySelectorAll(selector).forEach(el => {
                el.remove();
                count++;
              });
            } catch (e) {}
          });
        }

        // Remover navegación (opcional)
        if (opts.removeNavigation) {
          document.querySelectorAll('nav, header, footer').forEach(el => {
            el.remove();
            count++;
          });
        }

        return count;
      }, {
        removeAds,
        removeNavigation,
        removeComments,
        removeScripts,
        removeStyles,
        removeSocial
      });

      if (removed > 0) {
        this.onProgress({
          type: 'info',
          message: `[SEMANTIC-CLEANER] ${removed} elementos eliminados`
        });
      }

      return { removed, success: true };

    } catch (error) {
      this.onProgress({
        type: 'warning',
        message: `[SEMANTIC-CLEANER] Error: ${error.message}`
      });
      return { removed: 0, success: false, error: error.message };
    }
  }

  /**
   * Preserva solo contenido semántico
   */
  async preserveSemantic() {
    try {
      await this.page.evaluate(() => {
        // Mantener solo elementos semánticos importantes
        const semanticTags = [
          'article', 'section', 'main', 'header', 'footer',
          'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
          'p', 'ul', 'ol', 'li', 'blockquote',
          'figure', 'figcaption', 'table', 'thead', 'tbody', 'tr', 'td', 'th',
          'code', 'pre', 'a', 'strong', 'em', 'mark'
        ];

        // Remover elementos no semánticos pero mantener estructura
        document.querySelectorAll('*').forEach(el => {
          const tag = el.tagName.toLowerCase();
          if (!semanticTags.includes(tag) && 
              !el.closest('article, section, main')) {
            // Si no es semántico y no está dentro de contenido semántico
            // Convertir a span para mantener texto
            if (el.children.length === 0 && el.textContent) {
              const span = document.createElement('span');
              span.textContent = el.textContent;
              el.parentNode?.replaceChild(span, el);
            }
          }
        });
      });

      this.onProgress({
        type: 'info',
        message: '[SEMANTIC-CLEANER] Estructura semántica preservada'
      });

      return { success: true };

    } catch (error) {
      return { success: false, error: error.message };
    }
  }
}

module.exports = SemanticCleaner;

