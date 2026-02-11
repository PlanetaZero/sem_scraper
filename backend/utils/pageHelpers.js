/**
 * HELPERS CENTRALIZADOS PARA PÁGINAS DE PLAYWRIGHT
 * Funciones auxiliares para trabajar con objetos page de Playwright
 * Asegura compatibilidad y manejo correcto de errores
 */

const { isValidPlaywrightPage, ensurePageNotClosed } = require('./pageValidator');

/**
 * Espera un tiempo determinado usando waitForTimeout de Playwright
 * Si waitForTimeout no está disponible (página desprendida), usa setTimeout
 * 
 * @param {Page} page - Objeto page de Playwright
 * @param {number} ms - Milisegundos a esperar
 * @returns {Promise<void>}
 */
async function safeWaitForTimeout(page, ms) {
  if (!page) {
    throw new Error('Page no válido');
  }

  // Validar que es un objeto page válido de Playwright
  const validation = isValidPlaywrightPage(page);
  if (!validation.valid) {
    throw new Error(`Page no es válido de Playwright: ${validation.reason}`);
  }

  // Verificar si la página está cerrada
  if (page.isClosed && page.isClosed()) {
    throw new Error('Página cerrada, no se puede esperar');
  }

  // Intentar usar waitForTimeout de Playwright
  if (typeof page.waitForTimeout === 'function') {
    try {
      await page.waitForTimeout(ms);
      return;
    } catch (error) {
      // Si falla, puede ser que la página esté desprendida
      // Usar setTimeout como fallback
      if (error.message.includes('Target closed') || error.message.includes('Target page, context or browser has been closed')) {
        throw new Error('Página cerrada durante la espera');
      }
      // Re-lanzar otros errores
      throw error;
    }
  }

  // Fallback: usar setTimeout nativo
  return new Promise((resolve, reject) => {
    // Verificar que la página sigue válida antes de esperar
    if (page.isClosed && page.isClosed()) {
      reject(new Error('Página cerrada'));
      return;
    }
    
    setTimeout(() => {
      // Verificar nuevamente después de la espera
      if (page.isClosed && page.isClosed()) {
        reject(new Error('Página cerrada durante la espera'));
      } else {
        resolve();
      }
    }, ms);
  });
}

/**
 * Verifica si un objeto page es válido y está abierto
 * 
 * @param {Page} page - Objeto page a verificar
 * @returns {boolean}
 */
function isPageValid(page) {
  if (!page) {
    return false;
  }

  // Usar validador centralizado
  const validation = isValidPlaywrightPage(page);
  if (!validation.valid) {
    return false;
  }

  // Verificar que no está cerrado
  if (page.isClosed && page.isClosed()) {
    return false;
  }

  return true;
}

/**
 * Ejecuta código en la página con verificación de validez
 * 
 * @param {Page} page - Objeto page de Playwright
 * @param {Function} fn - Función a ejecutar en la página
 * @param {...any} args - Argumentos para la función
 * @returns {Promise<any>}
 */
async function safeEvaluate(page, fn, ...args) {
  // Validar que es un objeto page válido de Playwright
  const validation = isValidPlaywrightPage(page);
  if (!validation.valid) {
    throw new Error(`Página no válida para evaluate: ${validation.reason}`);
  }

  // Verificar que no está cerrada
  ensurePageNotClosed(page, 'safeEvaluate');

  try {
    return await page.evaluate(fn, ...args);
  } catch (error) {
    if (error.message.includes('Target closed') || error.message.includes('Target page, context or browser has been closed')) {
      throw new Error('Página cerrada durante evaluate');
    }
    throw error;
  }
}

module.exports = {
  safeWaitForTimeout,
  isPageValid,
  safeEvaluate
};

