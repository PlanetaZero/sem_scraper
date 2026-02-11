/**
 * EXTRACTOR UNIVERSAL
 * Extrae contenido de cualquier tipo de web
 * Maneja Shadow DOM, iframes, y estructuras complejas
 */

class UniversalExtractor {
  constructor(page = null, onProgress = null) {
    this.page = page;
    this.onProgress = onProgress || (() => {});
  }

  /**
   * Extrae contenido completo de forma universal
   */
  async extract(config = {}) {
    const contentSelector = config.contentSelector || 'body';
    const excludeSelectors = config.exclude || [];

    if (this.page) {
      return await this.extractFromPage(contentSelector, excludeSelectors);
    } else if (config.html) {
      return await this.extractFromHTML(config.html, contentSelector, excludeSelectors);
    }

    throw new Error('No hay página ni HTML para extraer');
  }

  /**
   * Extrae desde página renderizada
   * Incluye reintentos para manejar frames desprendidos
   */
  async extractFromPage(contentSelector, excludeSelectors) {
    // Limpiar elementos no deseados primero
    if (excludeSelectors.length > 0) {
      await this.cleanContent(excludeSelectors);
    }

    // Extraer contenido con manejo de errores y reintentos
    let content = null;
    let attempts = 0;
    const maxAttempts = 3;

    while (attempts < maxAttempts && !content) {
      try {
        // Extraer contenido
        content = await this.page.evaluate((selector) => {
        const element = document.querySelector(selector);
        if (!element) return null;

        // Extraer desde Shadow DOM si existe
        const extractFromShadow = (el) => {
          let html = '';
          let text = '';
          
          if (el.shadowRoot) {
            const shadowContent = el.shadowRoot.innerHTML;
            html += shadowContent;
            const shadowText = el.shadowRoot.textContent || '';
            text += shadowText;
          }
          
          return { html, text };
        };

        // Extraer headings
        const headings = Array.from(element.querySelectorAll('h1, h2, h3, h4, h5, h6'))
          .map(h => ({
            level: parseInt(h.tagName.charAt(1)),
            text: h.innerText.trim(),
            id: h.id || null
          }));

        // Extraer texto
        const text = element.innerText || element.textContent || '';
        const wordCount = text.split(/\s+/).filter(w => w.length > 0).length;

        // Extraer HTML
        const html = element.innerHTML;

        // Extraer desde iframes (si es posible)
        const iframes = Array.from(element.querySelectorAll('iframe'));
        let iframeContent = '';
        iframes.forEach(iframe => {
          try {
            // Intentar acceder al contenido del iframe (solo mismo origen)
            if (iframe.contentDocument) {
              iframeContent += iframe.contentDocument.body.innerText || '';
            }
          } catch (e) {
            // Cross-origin, ignorar
          }
        });

        return {
          title: document.title || '',
          html: html,
          text: text + iframeContent,
          url: window.location.href,
          headings: headings,
          wordCount: wordCount,
          charCount: text.length
        };
      }, contentSelector);

        if (content) {
          break;
        }

      } catch (error) {
        attempts++;
        
        if (error.message.includes('detached') || error.message.includes('desprendido')) {
          this.onProgress({
            type: 'warning',
            message: `Frame desprendido al extraer (intento ${attempts}/${maxAttempts}), reintentando...`
          });
          
          if (attempts < maxAttempts) {
            const { safeWaitForTimeout } = require('../utils/pageHelpers');
            await safeWaitForTimeout(this.page, 1000);
            continue;
          }
        }

        this.onProgress({
          type: 'error',
          message: `Error extrayendo contenido: ${error.message}`
        });
        throw error;
      }
    }

    if (!content) {
      return null;
    }

    // Generar slug
    const slug = this.generateSlug(content.title || content.url);

    return {
      ...content,
      slug,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Limpia elementos no deseados del DOM
   */
  async cleanContent(excludeSelectors = []) {
    if (!excludeSelectors || excludeSelectors.length === 0) {
      return;
    }

    try {
      const selectors = excludeSelectors.join(', ');
      await this.page.evaluate((selectors) => {
        if (!document || !document.body) return;
        
        document.querySelectorAll(selectors).forEach(el => {
          try {
            el.remove();
          } catch (e) {
            // Ignorar errores al eliminar elementos
          }
        });
      }, selectors);
    } catch (error) {
      // Si falla la limpieza, continuar de todas formas
      this.onProgress({
        type: 'warning',
        message: `Error limpiando contenido: ${error.message}`
      });
    }
  }

  /**
   * Extrae desde HTML estático
   */
  async extractFromHTML(html, contentSelector, excludeSelectors) {
    // Para HTML estático, usar una librería de parsing o regex básico
    // Por ahora, retornar estructura básica
    const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const wordCount = text.split(/\s+/).filter(w => w.length > 0).length;

    return {
      title: this.extractTitle(html),
      html: html,
      text: text,
      url: '',
      headings: [],
      wordCount: wordCount,
      charCount: text.length,
      slug: 'page',
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Extrae título del HTML
   */
  extractTitle(html) {
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    return titleMatch ? titleMatch[1].trim() : 'Sin título';
  }

  /**
   * Genera slug
   */
  generateSlug(text) {
    return text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .substring(0, 100);
  }
}

module.exports = UniversalExtractor;

