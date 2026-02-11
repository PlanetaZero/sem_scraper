/**
 * VALIDADOR DE OBJETOS PAGE DE PLAYWRIGHT
 * Verifica que los objetos page sean válidos y de Playwright
 */

/**
 * Verifica si un objeto es una página válida de Playwright
 */
function isValidPlaywrightPage(page) {
  if (!page) {
    return { valid: false, reason: 'Page es null o undefined' };
  }

  // Verificar que tiene métodos esenciales de Playwright
  const requiredMethods = [
    'evaluate',
    'goto',
    'url',
    'isClosed',
    'waitForTimeout',
    'close'
  ];

  const missingMethods = [];
  for (const method of requiredMethods) {
    if (typeof page[method] !== 'function') {
      missingMethods.push(method);
    }
  }

  if (missingMethods.length > 0) {
    return {
      valid: false,
      reason: `Faltan métodos de Playwright: ${missingMethods.join(', ')}`
    };
  }

  // Verificar que NO tiene métodos de Puppeteer
  const puppeteerMethods = [
    'screenshot',
    'pdf',
    'click',
    'type'
  ];

  // Nota: Algunos métodos pueden existir en ambos, pero la forma de usarlos difiere
  // La clave es verificar waitForTimeout que es específico de Playwright

  // Verificar que waitForTimeout existe (específico de Playwright)
  if (typeof page.waitForTimeout !== 'function') {
    return {
      valid: false,
      reason: 'waitForTimeout no disponible - puede ser Puppeteer o página inválida'
    };
  }

  // Verificar que isClosed existe (Playwright)
  if (typeof page.isClosed !== 'function') {
    return {
      valid: false,
      reason: 'isClosed no disponible - puede ser Puppeteer'
    };
  }

  return { valid: true };
}

/**
 * Valida y normaliza un objeto page
 */
function validateAndNormalizePage(page, context = 'unknown') {
  const validation = isValidPlaywrightPage(page);

  if (!validation.valid) {
    throw new Error(
      `[PAGE-VALIDATOR] Página inválida en ${context}: ${validation.reason}`
    );
  }

  return page;
}

/**
 * Verifica que un page no esté cerrado antes de usarlo
 */
function ensurePageNotClosed(page, context = 'unknown') {
  if (!page) {
    throw new Error(`[PAGE-VALIDATOR] Page es null en ${context}`);
  }

  if (typeof page.isClosed !== 'function') {
    throw new Error(`[PAGE-VALIDATOR] Page no tiene isClosed() en ${context}`);
  }

  if (page.isClosed()) {
    throw new Error(`[PAGE-VALIDATOR] Page está cerrada en ${context}`);
  }

  return true;
}

module.exports = {
  isValidPlaywrightPage,
  validateAndNormalizePage,
  ensurePageNotClosed
};

