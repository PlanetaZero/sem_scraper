/**
 * ESTRATEGIA 1: FETCH SIMPLE
 * Para HTML estático o SSR sin JS crítico
 * Más rápido y ligero
 * 
 * Usa fetch nativo de Node.js 18+ (disponible globalmente en Node.js 20+)
 */

class FetchLoader {
  constructor(onProgress = null) {
    this.onProgress = onProgress || (() => {});
    
    // Verificar que fetch está disponible (Node.js 18+)
    if (typeof fetch === 'undefined') {
      throw new Error('fetch no está disponible. Se requiere Node.js 18+');
    }
  }

  /**
   * Carga HTML usando fetch nativo (sin navegador)
   */
  async load(url) {
    this.onProgress({
      type: 'info',
      message: `[FETCH] Intentando carga simple: ${url}`
    });

    try {
      // Usar fetch nativo de Node.js 20+
      // AbortController para timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        },
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const html = await response.text();

      this.onProgress({
        type: 'success',
        message: `[FETCH] Carga exitosa (${html.length} bytes)`
      });

      return html;

    } catch (error) {
      if (error.name === 'AbortError') {
        this.onProgress({
          type: 'error',
          message: '[FETCH] Timeout'
        });
        throw new Error('Timeout');
      }

      this.onProgress({
        type: 'error',
        message: `[FETCH] Error: ${error.message}`
      });
      throw error;
    }
  }

  /**
   * Verifica si esta estrategia es adecuada
   */
  static async isSuitable(htmlContent) {
    if (!htmlContent) return false;

    // Si tiene mucho contenido inicial, probablemente es estático o SSR
    const hasContent = htmlContent.length > 1000;
    const hasScripts = htmlContent.includes('<script');
    
    // Si tiene scripts pero también tiene contenido, puede ser SSR
    return hasContent;
  }
}

module.exports = FetchLoader;

