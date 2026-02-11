/**
 * FASE 4 - PRODUCTIZACIÓN
 * Utilidades de seguridad: whitelist, validación, límites
 */

class SecurityManager {
  constructor(config = {}) {
    this.whitelist = config.whitelist || [];
    this.maxConcurrent = config.maxConcurrent || 1;
    this.activeScrapes = 0;
  }

  /**
   * Valida si una URL está permitida
   */
  isUrlAllowed(url) {
    if (this.whitelist.length === 0) {
      // Si no hay whitelist, permitir todas (modo desarrollo)
      return true;
    }

    try {
      const urlObj = new URL(url);
      const origin = urlObj.origin;

      return this.whitelist.some(allowed => {
        try {
          const allowedUrl = new URL(allowed);
          return allowedUrl.origin === origin;
        } catch (e) {
          // ✅ SEGURO: Validar regex antes de usar (previene ReDoS)
          const RegexValidator = require('./regexValidator');
          const validation = RegexValidator.validate(allowed);
          
          if (!validation.valid) {
            console.warn(`⚠️  Patrón regex peligroso rechazado en whitelist: ${allowed} - ${validation.error}`);
            return false;
          }

          try {
            const regex = validation.pattern;
            return regex.test(origin);
          } catch (regexError) {
            console.error(`Error evaluando regex: ${regexError.message}`);
            return false;
          }
        }
      });
    } catch (e) {
      return false;
    }
  }

  /**
   * Verifica si se puede iniciar un nuevo scraping
   */
  canStartScrape() {
    return this.activeScrapes < this.maxConcurrent;
  }

  /**
   * Registra inicio de scraping
   */
  startScrape() {
    if (!this.canStartScrape()) {
      throw new Error(`Límite de concurrencia alcanzado (${this.maxConcurrent})`);
    }
    this.activeScrapes++;
  }

  /**
   * Registra fin de scraping
   */
  endScrape() {
    if (this.activeScrapes > 0) {
      this.activeScrapes--;
    }
  }

  /**
   * Valida configuración de scraping
   */
  validateConfig(config) {
    const errors = [];

    if (!config.startUrl) {
      errors.push('Se requiere startUrl');
    } else {
      // Validar URL
      try {
        new URL(config.startUrl);
      } catch (e) {
        errors.push('startUrl inválida');
      }

      // Verificar whitelist
      if (!this.isUrlAllowed(config.startUrl)) {
        errors.push(`URL no permitida: ${config.startUrl}`);
      }
    }

    if (!config.name) {
      errors.push('Se requiere nombre del proyecto');
    }

    if (config.maxPages !== undefined && config.maxPages !== null && config.maxPages < 1) {
      errors.push('maxPages debe ser mayor a 0');
    }

    if (config.timeout && config.timeout < 1000) {
      errors.push('timeout debe ser al menos 1000ms');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }
}

module.exports = SecurityManager;

