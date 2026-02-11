/**
 * Validador y normalizador centralizado de URLs
 * Elimina duplicación de validación en múltiples módulos
 */

class URLValidator {
  /**
   * Valida una URL
   * @param {string} url - URL a validar
   * @param {object} options - Opciones de validación
   * @returns {object} - { valid: boolean, url?: string, error?: string }
   */
  static validate(url, options = {}) {
    const { 
      maxLength = 2048, 
      requireProtocol = false,
      allowLocalhost = false 
    } = options;

    if (!url || typeof url !== 'string') {
      return { valid: false, error: 'URL no válida' };
    }

    const trimmed = url.trim();
    
    if (trimmed.length === 0) {
      return { valid: false, error: 'URL vacía' };
    }

    if (trimmed.length > maxLength) {
      return { valid: false, error: `URL demasiado larga (máx. ${maxLength} caracteres)` };
    }

    // Normalizar URL (añadir https:// si falta y se requiere)
    let normalized = trimmed;
    if (requireProtocol && !trimmed.match(/^https?:\/\//i)) {
      normalized = `https://${trimmed}`;
    }

    try {
      const urlObj = new URL(normalized);
      
      // Validar localhost si no está permitido
      if (!allowLocalhost && (urlObj.hostname === 'localhost' || urlObj.hostname === '127.0.0.1')) {
        return { valid: false, error: 'URLs locales no permitidas' };
      }

      return { valid: true, url: normalized };
    } catch (e) {
      return { valid: false, error: 'Formato de URL inválido' };
    }
  }

  /**
   * Normaliza una URL (elimina fragmentos, parámetros de tracking, etc.)
   * @param {string} url - URL a normalizar
   * @param {object} options - Opciones de normalización
   * @returns {string} - URL normalizada
   */
  static normalize(url, options = {}) {
    const {
      keepHash = false, // Mantener hash (útil para SPAs con hash routes)
      removeTrackingParams = true, // Eliminar parámetros de tracking
      removeHash = !keepHash // Eliminar hash por defecto
    } = options;

    try {
      const urlObj = new URL(url);
      
      // Eliminar hash si no se mantiene
      if (removeHash && !keepHash) {
        urlObj.hash = '';
      }

      // Eliminar parámetros de tracking comunes
      if (removeTrackingParams) {
        const trackingParams = [
          'utm_source', 'utm_medium', 'utm_campaign', 
          'utm_term', 'utm_content',
          'fbclid', 'gclid', '_ga', 'ref', 
          'source', 'medium', 'campaign'
        ];
        trackingParams.forEach(param => {
          urlObj.searchParams.delete(param);
        });
      }

      return urlObj.toString();
    } catch (e) {
      // Si no es una URL válida, retornar tal cual
      return url;
    }
  }

  /**
   * Valida un lote de URLs (para importación masiva)
   * @param {string} text - Texto con URLs separadas por líneas
   * @param {object} options - Opciones de validación
   * @returns {object} - { valid: boolean, urls: string[], errors: array, total: number, validCount: number, errorCount: number }
   */
  static validateBatch(text, options = {}) {
    const { maxUrls = 1000 } = options;
    const lines = text.split('\n')
      .map(l => l.trim())
      .filter(l => l.length > 0 && !l.startsWith('#')); // Filtrar comentarios

    if (lines.length === 0) {
      return { 
        valid: false, 
        error: 'No se encontraron URLs',
        urls: [],
        errors: [],
        total: 0,
        validCount: 0,
        errorCount: 0
      };
    }

    if (lines.length > maxUrls) {
      return { 
        valid: false, 
        error: `Demasiadas URLs (máx. ${maxUrls})`,
        urls: [],
        errors: [],
        total: lines.length,
        validCount: 0,
        errorCount: 0
      };
    }

    const results = [];
    const errors = [];

    lines.forEach((line, index) => {
      const result = this.validate(line, { requireProtocol: true });
      if (result.valid) {
        results.push(result.url);
      } else {
        errors.push({ 
          line: index + 1, 
          url: line, 
          error: result.error 
        });
      }
    });

    return {
      valid: errors.length === 0,
      urls: results,
      errors: errors,
      total: lines.length,
      validCount: results.length,
      errorCount: errors.length
    };
  }

  /**
   * Verifica si una URL es del mismo origen que otra
   * @param {string} url1 - Primera URL
   * @param {string} url2 - Segunda URL
   * @returns {boolean} - true si son del mismo origen
   */
  static isSameOrigin(url1, url2) {
    try {
      const urlObj1 = new URL(url1);
      const urlObj2 = new URL(url2);
      return urlObj1.origin === urlObj2.origin;
    } catch (e) {
      return false;
    }
  }

  /**
   * Obtiene el dominio de una URL
   * @param {string} url - URL
   * @returns {string|null} - Dominio o null si inválido
   */
  static getDomain(url) {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname;
    } catch (e) {
      return null;
    }
  }
}

module.exports = URLValidator;

