/**
 * Validador de patrones regex
 * Previene ReDoS (Regular Expression Denial of Service)
 */

class RegexValidator {
  /**
   * Patrones regex peligrosos conocidos que pueden causar ReDoS
   */
  static DANGEROUS_PATTERNS = [
    /\([^)]*\*\)\+/, // Grupos con * seguidos de +
    /\([^)]*\+\)\+/, // Grupos con + seguidos de +
    /\([^)]*\*\*/, // Grupos con * seguidos de *
    /\([^)]*\+\+/, // Grupos con + seguidos de +
    /\([^)]*\?\)\*/, // Grupos con ? seguidos de *
    /\([^)]*\?\)\+/, // Grupos con ? seguidos de +
    /\.\*\+/, // .*+
    /\.\+\+/, // .++
    /\.\?\*/, // .?*
    /\(\.\*\)\+/, // (.*)+
    /\(\.\+\)\+/, // (.+)+
    /\(a\+\+\)\+/, // (a+)+
    /\(a\*\)\*/, // (a*)*
    /\(a\|a\)\+/, // (a|a)+
    /\(\[a-z\]\+\)\+/, // ([a-z]+)+
    /\^\+\s*\+\s*\+/, // ^+ +++
    /\^\*\s*\*\s*\*/ // ^* ***
  ];

  /**
   * Valida que un patrón regex es seguro
   * @param {string} pattern - Patrón regex a validar
   * @param {object} options - Opciones de validación
   * @returns {object} - { valid: boolean, error?: string, pattern?: RegExp }
   */
  static validate(pattern, options = {}) {
    const {
      maxLength = 100,
      maxGroups = 5,
      allowDangerous = false
    } = options;

    if (!pattern || typeof pattern !== 'string') {
      return { valid: false, error: 'Patrón regex inválido: debe ser string' };
    }

    const trimmed = pattern.trim();

    if (trimmed.length === 0) {
      return { valid: false, error: 'Patrón regex vacío' };
    }

    // Validar longitud máxima
    if (trimmed.length > maxLength) {
      return { 
        valid: false, 
        error: `Patrón regex demasiado largo (máx. ${maxLength} caracteres)` 
      };
    }

    // Validar patrones peligrosos (ReDoS)
    if (!allowDangerous) {
      for (const dangerousPattern of this.DANGEROUS_PATTERNS) {
        if (dangerousPattern.test(trimmed)) {
          return { 
            valid: false, 
            error: 'Patrón regex potencialmente peligroso (ReDoS): contiene grupo repetitivo' 
          };
        }
      }

      // Validar grupos anidados peligrosos manualmente
      const nestedGroups = /\([^)]*\([^)]*\+[^)]*\)\+[^)]*\)/.test(trimmed);
      if (nestedGroups) {
        return { 
          valid: false, 
          error: 'Patrón regex potencialmente peligroso (ReDoS): grupos anidados repetitivos' 
        };
      }
    }

    // Validar número máximo de grupos de captura
    const captureGroups = (trimmed.match(/\(/g) || []).length;
    if (captureGroups > maxGroups) {
      return { 
        valid: false, 
        error: `Demasiados grupos de captura (máx. ${maxGroups})` 
      };
    }

    // Intentar crear el regex para validar sintaxis
    try {
      const regex = new RegExp(trimmed);
      
      // Test adicional: intentar hacer match con string vacío (no debe causar hang)
      const startTime = Date.now();
      regex.test('');
      const elapsed = Date.now() - startTime;
      
      // Si toma más de 100ms, considerar peligroso
      if (elapsed > 100) {
        return { 
          valid: false, 
          error: 'Patrón regex potencialmente peligroso (ReDoS): tiempo de ejecución alto' 
        };
      }

      return { valid: true, pattern: regex };

    } catch (e) {
      return { 
        valid: false, 
        error: `Sintaxis regex inválida: ${e.message}` 
      };
    }
  }

  /**
   * Crea un RegExp seguro con validación
   * @param {string} pattern - Patrón regex
   * @param {string} flags - Flags del regex (opcional)
   * @param {object} options - Opciones de validación
   * @returns {RegExp} - RegExp seguro
   * @throws {Error} - Si el patrón no es válido
   */
  static createSafeRegex(pattern, flags = '', options = {}) {
    const validation = this.validate(pattern, options);
    
    if (!validation.valid) {
      throw new Error(`Regex inválido: ${validation.error}`);
    }

    try {
      return new RegExp(pattern, flags);
    } catch (e) {
      throw new Error(`Error creando regex: ${e.message}`);
    }
  }

  /**
   * Valida y filtra un array de patrones
   * @param {string[]} patterns - Array de patrones
   * @param {object} options - Opciones de validación
   * @returns {object} - { valid: RegExp[], invalid: Array<{pattern: string, error: string}> }
   */
  static validateBatch(patterns, options = {}) {
    const valid = [];
    const invalid = [];

    patterns.forEach(pattern => {
      const validation = this.validate(pattern, options);
      if (validation.valid) {
        valid.push(validation.pattern);
      } else {
        invalid.push({ pattern, error: validation.error });
      }
    });

    return { valid, invalid };
  }

  /**
   * Escapa caracteres especiales de regex para uso en match literal
   * @param {string} text - Texto a escapar
   * @returns {string} - Texto escapado
   */
  static escape(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}

module.exports = RegexValidator;

