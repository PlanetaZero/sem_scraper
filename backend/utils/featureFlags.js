/**
 * Sistema de Feature Flags para migración progresiva
 * Permite activar/desactivar nuevas funcionalidades sin desplegar
 * 
 * Uso:
 *   const flags = require('./utils/featureFlags');
 *   if (flags.USE_FETCH_NATIVE) {
 *     // Nuevo código
 *   } else {
 *     // Código legacy
 *   }
 */

const flags = {
  /**
   * Fase 1: Fundaciones
   */
  USE_FETCH_NATIVE: process.env.FF_FETCH_NATIVE !== 'false', // true por defecto (ya migrado)
  USE_TYPESCRIPT: process.env.FF_TYPESCRIPT === 'true',
  
  /**
   * Fase 2: Backend Core
   */
  USE_ES_MODULES_UTILS: process.env.FF_ES_MODULES_UTILS === 'true',
  USE_ES_MODULES_ENGINE: process.env.FF_ES_MODULES_ENGINE === 'true',
  
  /**
   * Fase 4: Express 5.x
   */
  USE_EXPRESS_5: process.env.FF_EXPRESS_5 === 'true',
  
  /**
   * Fase 5: Backend Completo
   */
  USE_ES_MODULES_BACKEND: process.env.FF_ES_MODULES_BACKEND === 'true',
  
  /**
   * Fase 6: Frontend
   */
  USE_VITE_BUILD: process.env.FF_VITE_BUILD === 'true',
  USE_FRONTEND_MODULES: process.env.FF_FRONTEND_MODULES === 'true'
};

/**
 * Obtiene el valor de un feature flag
 * @param {string} flagName - Nombre del flag
 * @returns {boolean} Valor del flag
 */
function getFlag(flagName) {
  if (!(flagName in flags)) {
    console.warn(`[FeatureFlags] Flag desconocido: ${flagName}`);
    return false;
  }
  return flags[flagName];
}

/**
 * Lista todos los flags activos
 * @returns {Object} Objeto con flags activos
 */
function getActiveFlags() {
  return Object.entries(flags)
    .filter(([_, value]) => value === true)
    .reduce((acc, [key, value]) => {
      acc[key] = value;
      return acc;
    }, {});
}

module.exports = {
  ...flags,
  getFlag,
  getActiveFlags
};


