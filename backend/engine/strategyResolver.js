/**
 * RESOLVEDOR DE ESTRATEGIAS
 * Asigna automáticamente la mejor estrategia basada en detección de patrones
 * Permite fallback y registro de decisiones
 */

const patternRegistry = require('./patternRegistry');

class StrategyResolver {
  constructor(onProgress = null) {
    this.onProgress = onProgress || (() => {});
    this.decisionHistory = [];
  }

  /**
   * Resuelve la estrategia basada en detección de patrones
   * @param {Object} detection - Resultado de PatternDetector
   * @param {Object} config - Configuración adicional
   * @returns {Object} Estrategia resuelta con metadata
   */
  resolve(detection, config = {}) {
    const {
      patterns = [],
      confidence = {},
      recommendedStrategy = 'browser',
      fallbackStrategy = 'interactive'
    } = detection;

    // Si el usuario fuerza una estrategia, usarla
    if (config.forceStrategy) {
      this.recordDecision({
        strategy: config.forceStrategy,
        reason: 'Usuario forzó estrategia',
        patterns: patterns.map(p => p.pattern),
        confidence,
        forced: true
      });

      return {
        strategy: config.forceStrategy,
        fallback: fallbackStrategy,
        reason: 'Usuario forzó estrategia',
        patterns: patterns.map(p => p.pattern),
        confidence,
        forced: true
      };
    }

    // Usar estrategia recomendada por detección
    const strategy = recommendedStrategy;
    const reason = this.buildReason(patterns, confidence, strategy);

    this.recordDecision({
      strategy,
      fallback: fallbackStrategy,
      reason,
      patterns: patterns.map(p => p.pattern),
      confidence,
      forced: false
    });

    this.onProgress({
      type: 'info',
      message: `[STRATEGY-RESOLVER] Estrategia seleccionada: ${strategy} - ${reason}`
    });

    return {
      strategy,
      fallback: fallbackStrategy,
      reason,
      patterns: patterns.map(p => p.pattern),
      confidence,
      forced: false
    };
  }

  /**
   * Construye razón para la decisión
   */
  buildReason(patterns, confidence, strategy) {
    if (patterns.length === 0) {
      return 'Sin patrones detectados, usando estrategia por defecto';
    }

    const topPattern = patterns[0];
    const patternInfo = patternRegistry.getPattern(topPattern.pattern);

    if (patternInfo) {
      return `Patrón "${patternInfo.name}" detectado (confianza: ${(topPattern.confidence * 100).toFixed(0)}%)`;
    }

    return `Múltiples patrones detectados, estrategia recomendada: ${strategy}`;
  }

  /**
   * Registra una decisión
   */
  recordDecision(decision) {
    this.decisionHistory.push({
      ...decision,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * Obtiene historial de decisiones
   */
  getHistory() {
    return this.decisionHistory;
  }

  /**
   * Limpia historial
   */
  clearHistory() {
    this.decisionHistory = [];
  }
}

module.exports = StrategyResolver;

