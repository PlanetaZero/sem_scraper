/**
 * Rate Limiting Middleware
 * Previene abuso de la API y ataques de fuerza bruta
 */

const rateLimit = require('express-rate-limit');

/**
 * Rate limiter general para todas las rutas API
 */
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 100, // 100 requests por ventana de 15 minutos
  message: {
    error: 'Demasiadas peticiones desde esta IP, intenta más tarde',
    retryAfter: '15 minutos'
  },
  standardHeaders: true, // Retornar rate limit info en headers `RateLimit-*`
  legacyHeaders: false, // Deshabilitar headers `X-RateLimit-*`
  // Skip successful requests (opcional)
  skipSuccessfulRequests: false,
  // Skip failed requests (opcional)
  skipFailedRequests: false
});

/**
 * Rate limiter estricto para endpoints de scraping (más restrictivo)
 */
const scrapingLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hora
  max: 10, // 10 requests de scraping por hora por IP
  message: {
    error: 'Límite de scraping alcanzado. Máximo 10 requests por hora.',
    retryAfter: '1 hora'
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
  skipFailedRequests: true // No contar requests fallidos
});

/**
 * Rate limiter para endpoints de batch (muy restrictivo)
 */
const batchLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hora
  max: 5, // 5 requests de batch por hora por IP
  message: {
    error: 'Límite de scraping por lotes alcanzado. Máximo 5 requests por hora.',
    retryAfter: '1 hora'
  },
  standardHeaders: true,
  legacyHeaders: false
});

/**
 * Rate limiter para endpoints de status (más permisivo)
 */
const statusLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minuto
  max: 60, // 60 requests por minuto (para polling)
  message: {
    error: 'Demasiadas peticiones de estado. Reduce la frecuencia de polling.',
    retryAfter: '1 minuto'
  },
  standardHeaders: true,
  legacyHeaders: false
});

module.exports = {
  generalLimiter,
  scrapingLimiter,
  batchLimiter,
  statusLimiter
};

