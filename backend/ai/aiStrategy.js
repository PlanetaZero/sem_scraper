/**
 * INTEGRACIÓN IA CON STRATEGY MANAGER
 * Coordina decisiones de IA con el motor de estrategias
 */

const AIAdvisor = require('./aiAdvisor');
const StrategyManager = require('../engine/strategyManager');
const FetchLoader = require('../engine/loaders/fetch');

class AIStrategyCoordinator {
  constructor(onProgress = null) {
    this.onProgress = onProgress || (() => {});
    this.aiAdvisor = new AIAdvisor();
    this.strategyManager = new StrategyManager(this.onProgress);
  }

  /**
   * Modo INTELIGENTE: IA analiza y recomienda
   */
  async intelligentMode(url, userConfig = {}) {
    this.onProgress({
      type: 'info',
      message: '🤖 Modo Inteligente: Analizando web con IA...'
    });

    if (!this.aiAdvisor.isAvailable()) {
      this.onProgress({
        type: 'warning',
        message: '⚠️  IA no disponible. Usando análisis básico...'
      });
    }

    try {
      // Paso 1: Intentar fetch rápido para obtener HTML inicial
      let html = null;
      try {
        const fetchLoader = new FetchLoader(this.onProgress);
        html = await fetchLoader.load(url);
      } catch (e) {
        this.onProgress({
          type: 'info',
          message: 'ℹ️  No se pudo obtener HTML inicial, continuando...'
        });
      }

      // Paso 2: IA analiza y recomienda
      const recommendation = await this.aiAdvisor.recommendStrategy({
        url,
        html,
        previousAttempts: []
      });

      this.onProgress({
        type: 'success',
        message: `🤖 IA recomienda: ${recommendation.strategy} (confianza: ${(recommendation.confidence * 100).toFixed(0)}%)`
      });

      this.onProgress({
        type: 'info',
        message: `📋 Razón: ${recommendation.reason}`
      });

      // Paso 3: Aplicar estrategia recomendada
      const config = {
        waitUntil: 'networkidle',
        timeout: recommendation.timeout || 90000,
        tryFetch: recommendation.strategy === 'fetch',
        tryInteractive: recommendation.strategy === 'interactive',
        browser: userConfig.browser || {}
      };

      // Si la recomendación es fetch y tenemos HTML, usar directamente
      if (recommendation.strategy === 'fetch' && html) {
        return {
          success: true,
          strategy: 'fetch',
          html: html,
          recommendation: recommendation,
          aiEnhanced: true
        };
      }

      // Ejecutar estrategia recomendada
      const result = await this.strategyManager.execute(url, config);

      return {
        ...result,
        recommendation: recommendation,
        aiEnhanced: recommendation.aiEnhanced || false
      };

    } catch (error) {
      this.onProgress({
        type: 'error',
        message: `❌ Error en modo inteligente: ${error.message}`
      });

      // Fallback a modo normal
      this.onProgress({
        type: 'warning',
        message: '⚠️  Cambiando a modo normal como fallback...'
      });

      return await this.normalMode(url, userConfig);
    }
  }

  /**
   * Modo NORMAL: Usuario define todo manualmente
   */
  async normalMode(url, userConfig = {}) {
    this.onProgress({
      type: 'info',
      message: '🔧 Modo Normal: Ejecutando configuración manual...'
    });

    const config = {
      waitUntil: userConfig.waitUntil || 'networkidle',
      timeout: userConfig.timeout || 90000,
      tryFetch: userConfig.tryFetch !== false,
      tryInteractive: userConfig.tryInteractive !== false,
      browser: userConfig.browser || {}
    };

    const result = await this.strategyManager.execute(url, config);

    return {
      ...result,
      aiEnhanced: false,
      mode: 'normal'
    };
  }

  /**
   * Ejecuta según modo seleccionado
   */
  async execute(url, mode, userConfig = {}) {
    if (mode === 'intelligent' || mode === 'ai') {
      return await this.intelligentMode(url, userConfig);
    } else {
      return await this.normalMode(url, userConfig);
    }
  }

  /**
   * Limpia recursos
   */
  async cleanup() {
    await this.strategyManager.cleanup();
  }
}

module.exports = AIStrategyCoordinator;

