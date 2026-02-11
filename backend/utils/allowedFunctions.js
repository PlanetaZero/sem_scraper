/**
 * Whitelist de funciones permitidas para wait strategies
 * Previene code injection eliminando new Function()
 */

class AllowedFunctions {
  /**
   * Obtiene una función permitida basada en el tipo de estrategia
   * @param {string} strategyType - Tipo de estrategia (minTextLength, selectorExists, etc.)
   * @param {any} value - Valor para la función
   * @returns {Function} - Función permitida para evaluar en el navegador
   */
  static getFunction(strategyType, value) {
    switch (strategyType) {
      case 'minTextLength':
        return this.createMinTextLengthFunction(value);
      
      case 'selectorExists':
        return this.createSelectorExistsFunction(value);
      
      case 'elementCount':
        return this.createElementCountFunction(value);
      
      case 'textContent':
        return this.createTextContentFunction(value);
      
      case 'custom':
        // Para funciones custom, solo permitir si están en whitelist
        return this.createCustomFunction(value);
      
      default:
        throw new Error(`Tipo de estrategia no permitido: ${strategyType}`);
    }
  }

  /**
   * Crea función para verificar longitud mínima de texto
   * @param {number|string} minLength - Longitud mínima
   * @returns {Function} - Función segura
   */
  static createMinTextLengthFunction(minLength) {
    const length = parseInt(minLength) || 100;
    return () => {
      if (!document || !document.body) return false;
      const text = document.body.innerText || document.body.textContent || '';
      return text.length > length;
    };
  }

  /**
   * Crea función para verificar existencia de selector
   * @param {string} selector - Selector CSS
   * @returns {Function} - Función segura
   */
  static createSelectorExistsFunction(selector) {
    if (!selector || typeof selector !== 'string') {
      throw new Error('Selector inválido');
    }
    // Validar que es un selector CSS válido (básico)
    if (!/^[a-zA-Z0-9\s#\.\[\]:_-]+$/.test(selector)) {
      throw new Error('Selector contiene caracteres no permitidos');
    }
    return () => {
      if (!document) return false;
      try {
        return !!document.querySelector(selector);
      } catch (e) {
        return false;
      }
    };
  }

  /**
   * Crea función para verificar cantidad mínima de elementos
   * @param {object} config - { selector: string, minCount: number }
   * @returns {Function} - Función segura
   */
  static createElementCountFunction(config) {
    let selector, minCount;
    
    if (typeof config === 'object' && config !== null) {
      selector = config.selector || config.selectorCSS;
      minCount = parseInt(config.minCount || config.count || config.value) || 1;
    } else {
      // Fallback para compatibilidad
      selector = String(config || 'body');
      minCount = 1;
    }

    if (!selector || typeof selector !== 'string') {
      throw new Error('Selector inválido para elementCount');
    }

    // Validar selector
    if (!/^[a-zA-Z0-9\s#\.\[\]:_-]+$/.test(selector)) {
      throw new Error('Selector contiene caracteres no permitidos');
    }

    return () => {
      if (!document) return false;
      try {
        const elements = document.querySelectorAll(selector);
        return elements.length >= minCount;
      } catch (e) {
        return false;
      }
    };
  }

  /**
   * Crea función para verificar contenido de texto
   * @param {string} text - Texto a buscar
   * @returns {Function} - Función segura
   */
  static createTextContentFunction(text) {
    if (!text || typeof text !== 'string') {
      throw new Error('Texto inválido');
    }
    const searchText = String(text);
    return () => {
      if (!document || !document.body) return false;
      const bodyText = document.body.innerText || document.body.textContent || '';
      return bodyText.includes(searchText);
    };
  }

  /**
   * Crea función custom (solo para funciones predefinidas en whitelist)
   * @param {string} functionName - Nombre de la función permitida
   * @returns {Function} - Función segura
   */
  static createCustomFunction(functionName) {
    // Whitelist de funciones custom permitidas
    const allowedCustomFunctions = {
      'hasContent': () => {
        if (!document || !document.body) return false;
        const text = document.body.innerText || document.body.textContent || '';
        return text.length > 0;
      },
      'isLoaded': () => {
        return document.readyState === 'complete';
      },
      'hasImages': () => {
        if (!document) return false;
        const images = document.querySelectorAll('img');
        return images.length > 0;
      }
    };

    if (!allowedCustomFunctions[functionName]) {
      throw new Error(`Función custom no permitida: ${functionName}`);
    }

    return allowedCustomFunctions[functionName];
  }

  /**
   * Valida que un valor de estrategia es seguro
   * @param {string} strategyType - Tipo de estrategia
   * @param {any} value - Valor a validar
   * @returns {boolean} - true si es válido
   */
  static validateStrategy(strategyType, value) {
    try {
      // Intentar crear la función para validar
      this.getFunction(strategyType, value);
      return true;
    } catch (e) {
      return false;
    }
  }

  /**
   * Obtiene lista de tipos de estrategias permitidas
   * @returns {string[]} - Lista de tipos permitidos
   */
  static getAllowedTypes() {
    return [
      'minTextLength',
      'selectorExists',
      'elementCount',
      'textContent',
      'custom',
      'time',
      'networkidle'
    ];
  }
}

module.exports = AllowedFunctions;

