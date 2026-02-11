/**
 * DETECCIÓN DE CONTENIDO PRINCIPAL MEJORADA
 * Identifica automáticamente el contenido principal de una página
 * Usa múltiples heurísticas para mayor precisión
 */

class ContentDetector {
  constructor(page, onProgress = null) {
    this.page = page;
    this.onProgress = onProgress || (() => {});
  }

  /**
   * Detecta el selector del contenido principal
   */
  async detectMainContent() {
    try {
      const result = await this.page.evaluate(() => {
        // Heurísticas para encontrar contenido principal
        const candidates = [];

        // 1. Buscar elementos semánticos comunes
        const semanticSelectors = [
          'main',
          'article',
          '[role="main"]',
          '.content',
          '.main-content',
          '#content',
          '#main-content',
          '.post',
          '.entry-content',
          '.article-content'
        ];

        for (const selector of semanticSelectors) {
          const element = document.querySelector(selector);
          if (element) {
            const text = element.innerText || '';
            if (text.length > 200) {
              candidates.push({
                selector,
                textLength: text.length,
                score: 10
              });
            }
          }
        }

        // 2. Buscar el elemento con más texto (excluyendo nav, header, footer)
        const allElements = document.querySelectorAll('body > *');
        let maxText = 0;
        let maxElement = null;

        allElements.forEach(el => {
          const tag = el.tagName.toLowerCase();
          if (['nav', 'header', 'footer', 'aside'].includes(tag)) {
            return; // Ignorar elementos de navegación
          }

          const text = el.innerText || '';
          if (text.length > maxText) {
            maxText = text.length;
            maxElement = el;
          }
        });

        if (maxElement && maxText > 200) {
          // Generar selector único
          let selector = maxElement.tagName.toLowerCase();
          if (maxElement.id) {
            selector = `#${maxElement.id}`;
          } else if (maxElement.className) {
            const classes = maxElement.className.split(' ').filter(c => c).join('.');
            if (classes) {
              selector = `.${classes}`;
            }
          }

          candidates.push({
            selector,
            textLength: maxText,
            score: 8
          });
        }

        // 3. Buscar contenedores con muchos párrafos
        const paragraphs = document.querySelectorAll('p');
        const paragraphCounts = new Map();

        paragraphs.forEach(p => {
          let parent = p.parentElement;
          while (parent && parent !== document.body) {
            const tag = parent.tagName.toLowerCase();
            if (!['nav', 'header', 'footer', 'aside'].includes(tag)) {
              const count = paragraphCounts.get(parent) || 0;
              paragraphCounts.set(parent, count + 1);
            }
            parent = parent.parentElement;
          }
        });

        let maxParagraphs = 0;
        let maxParagraphElement = null;

        paragraphCounts.forEach((count, element) => {
          if (count > maxParagraphs) {
            maxParagraphs = count;
            maxParagraphElement = element;
          }
        });

        if (maxParagraphElement && maxParagraphs >= 3) {
          let selector = maxParagraphElement.tagName.toLowerCase();
          if (maxParagraphElement.id) {
            selector = `#${maxParagraphElement.id}`;
          } else if (maxParagraphElement.className) {
            const classes = maxParagraphElement.className.split(' ').filter(c => c).join('.');
            if (classes) {
              selector = `.${classes}`;
            }
          }

          candidates.push({
            selector,
            textLength: (maxParagraphElement.innerText || '').length,
            score: 7,
            paragraphCount: maxParagraphs
          });
        }

        // Ordenar por score y textLength
        candidates.sort((a, b) => {
          if (b.score !== a.score) {
            return b.score - a.score;
          }
          return b.textLength - a.textLength;
        });

        return candidates[0] || { selector: 'body', textLength: 0, score: 0 };
      });

      if (result.selector && result.selector !== 'body') {
        this.onProgress({
          type: 'info',
          message: `[CONTENT-DETECTOR] Contenido principal detectado: ${result.selector} (${result.textLength} caracteres)`
        });
      }

      return result.selector || 'body';

    } catch (error) {
      this.onProgress({
        type: 'warning',
        message: `[CONTENT-DETECTOR] Error: ${error.message}, usando 'body'`
      });
      return 'body';
    }
  }

  /**
   * Verifica si un selector es válido
   */
  async validateSelector(selector) {
    try {
      const exists = await this.page.evaluate((sel) => {
        try {
          const element = document.querySelector(sel);
          return element !== null;
        } catch {
          return false;
        }
      }, selector);

      return exists;
    } catch {
      return false;
    }
  }
}

module.exports = ContentDetector;

