/**
 * LIMPIADORES UNIVERSALES
 * Eliminan ruido del contenido: navegación, banners, etc.
 * Funciona con cualquier estructura HTML
 */

class ContentCleaner {
  /**
   * Limpia HTML eliminando elementos no deseados
   */
  static cleanHTML(html, excludeSelectors = []) {
    // Selectores por defecto de elementos a excluir
    const defaultExclude = [
      'nav',
      'header',
      'footer',
      'aside',
      '.sidebar',
      '.navigation',
      '.menu',
      '.navbar',
      '.cookie-banner',
      '.cookie-consent',
      '.ads',
      '.advertisement',
      '[class*="ad-"]',
      '[id*="ad-"]',
      '.modal',
      '.popup',
      '.overlay',
      '.skip-link',
      '.sr-only'
    ];

    const allExclude = [...defaultExclude, ...excludeSelectors];
    
    // Esto se hará en el extractor usando evaluate
    return {
      excludeSelectors: allExclude
    };
  }

  /**
   * Identifica contenido principal automáticamente
   */
  static async identifyMainContent(page) {
    if (!page) return 'body';

    try {
      const mainSelector = await page.evaluate(() => {
        // Buscar elementos comunes de contenido principal
        const candidates = [
          'main',
          'article',
          '[role="main"]',
          '.content',
          '.main-content',
          '.post-content',
          '.entry-content',
          '#content',
          '#main',
          '.article-content'
        ];

        for (const selector of candidates) {
          const element = document.querySelector(selector);
          if (element) {
            const text = element.innerText || element.textContent || '';
            if (text.length > 500) {
              return selector;
            }
          }
        }

        return 'body';
      });

      return mainSelector;

    } catch (error) {
      return 'body';
    }
  }

  /**
   * Elimina elementos del DOM
   */
  static async removeElements(page, selectors) {
    if (!page || !selectors || selectors.length === 0) {
      return;
    }

    try {
      await page.evaluate((selectors) => {
        selectors.forEach(selector => {
          try {
            document.querySelectorAll(selector).forEach(el => {
              el.remove();
            });
          } catch (e) {
            // Ignorar selectores inválidos
          }
        });
      }, selectors);

    } catch (error) {
      // Ignorar errores de limpieza
    }
  }
}

module.exports = ContentCleaner;

