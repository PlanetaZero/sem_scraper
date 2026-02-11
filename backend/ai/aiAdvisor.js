/**
 * MÓDULO DE IA - ASESOR INTELIGENTE
 * Analiza webs y recomienda estrategias
 * NO ejecuta scraping, solo asesora
 */

class AIAdvisor {
  constructor(apiKey = null) {
    this.apiKey = apiKey || process.env.OPENAI_API_KEY || process.env.AI_API_KEY;
    this.enabled = !!this.apiKey;
    this.provider = process.env.AI_PROVIDER || 'openai'; // 'openai' o 'anthropic'
  }

  /**
   * Verifica si la IA está disponible
   */
  isAvailable() {
    return this.enabled;
  }

  /**
   * Detecta tecnología de la web desde HTML
   */
  async detectTechnology(url, html = null) {
    if (!this.isAvailable()) {
      return null;
    }

    try {
      // Análisis básico sin IA (fallback)
      const basicAnalysis = this.basicTechnologyDetection(html);
      
      // Si hay HTML, intentar análisis con IA
      if (html && html.length > 0) {
        return await this.aiTechnologyDetection(url, html, basicAnalysis);
      }

      return basicAnalysis;

    } catch (error) {
      console.warn('Error en detección de tecnología con IA:', error.message);
      return this.basicTechnologyDetection(html);
    }
  }

  /**
   * Análisis básico sin IA (fallback)
   */
  basicTechnologyDetection(html) {
    if (!html) {
      return {
        type: 'unknown',
        requiresJS: false,
        recommendation: 'browser'
      };
    }

    const hasReact = html.includes('react') || html.includes('React') || html.includes('__REACT');
    const hasVue = html.includes('vue') || html.includes('Vue') || html.includes('__VUE__');
    const hasAngular = html.includes('angular') || html.includes('ng-') || html.includes('ng.version');
    const hasScripts = html.includes('<script');
    const hasContent = html.length > 1000;

    let type = 'html';
    let requiresJS = false;
    let recommendation = 'fetch';

    if (hasReact || hasVue || hasAngular) {
      type = 'spa';
      requiresJS = true;
      recommendation = 'browser';
    } else if (hasScripts && !hasContent) {
      type = 'spa';
      requiresJS = true;
      recommendation = 'browser';
    } else if (hasScripts && hasContent) {
      type = 'ssr';
      recommendation = 'fetch'; // Puede funcionar con fetch
    } else {
      type = 'html';
      recommendation = 'fetch';
    }

    return {
      type,
      requiresJS,
      recommendation,
      framework: hasReact ? 'React' : hasVue ? 'Vue' : hasAngular ? 'Angular' : null
    };
  }

  /**
   * Análisis con IA (si está disponible)
   */
  async aiTechnologyDetection(url, html, basicAnalysis) {
    if (this.provider === 'openai') {
      return await this.openAIDetection(url, html, basicAnalysis);
    } else if (this.provider === 'anthropic') {
      return await this.anthropicDetection(url, html, basicAnalysis);
    }

    return basicAnalysis;
  }

  /**
   * Detección usando OpenAI
   */
  async openAIDetection(url, html, basicAnalysis) {
    try {
      // Usar fetch nativo de Node.js 18+ (no requiere import)
      if (typeof fetch === 'undefined') {
        throw new Error('fetch no está disponible. Se requiere Node.js 18+');
      }
      
      // Limitar HTML para no exceder límites
      const htmlSample = html.substring(0, 5000);
      
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini', // Modelo económico
          messages: [
            {
              role: 'system',
              content: 'Eres un experto en análisis de tecnologías web. Analiza el HTML y determina: tipo de web (html/ssr/spa), framework usado, si requiere JavaScript, y la mejor estrategia de scraping (fetch/browser/interactive). Responde SOLO con JSON válido.'
            },
            {
              role: 'user',
              content: `Analiza esta web:\nURL: ${url}\n\nHTML (muestra):\n${htmlSample}\n\nResponde con JSON: {"type": "html|ssr|spa", "framework": "React|Vue|Angular|null", "requiresJS": true|false, "recommendation": "fetch|browser|interactive", "confidence": 0.0-1.0}`
            }
          ],
          temperature: 0.3,
          max_tokens: 200
        })
      });

      if (!response.ok) {
        throw new Error(`OpenAI API error: ${response.status}`);
      }

      const data = await response.json();
      const aiResponse = data.choices[0].message.content;
      
      // Parsear respuesta JSON
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const aiAnalysis = JSON.parse(jsonMatch[0]);
        return {
          ...basicAnalysis,
          ...aiAnalysis,
          aiEnhanced: true,
          confidence: aiAnalysis.confidence || 0.7
        };
      }

      return basicAnalysis;

    } catch (error) {
      console.warn('Error en detección OpenAI:', error.message);
      return basicAnalysis;
    }
  }

  /**
   * Detección usando Anthropic (Claude)
   */
  async anthropicDetection(url, html, basicAnalysis) {
    // Similar a OpenAI pero con API de Anthropic
    // Por ahora, retornar análisis básico
    return basicAnalysis;
  }

  /**
   * Analiza fallos y recomienda solución
   */
  async analyzeFailure(logs, url, attemptedStrategy) {
    if (!this.isAvailable()) {
      return {
        recommendation: 'browser',
        reason: 'Análisis básico: probar con navegador',
        confidence: 0.5
      };
    }

    try {
      const logSummary = logs
        .filter(log => log.type === 'error' || log.type === 'warning')
        .slice(-5)
        .map(log => log.message)
        .join('\n');

      if (this.provider === 'openai') {
        return await this.openAIFailureAnalysis(logs, url, attemptedStrategy, logSummary);
      }

      return {
        recommendation: attemptedStrategy === 'fetch' ? 'browser' : 'interactive',
        reason: 'Análisis básico',
        confidence: 0.5
      };

    } catch (error) {
      console.warn('Error en análisis de fallos:', error.message);
      return {
        recommendation: attemptedStrategy === 'fetch' ? 'browser' : 'interactive',
        reason: 'Error en análisis',
        confidence: 0.3
      };
    }
  }

  /**
   * Análisis de fallos con OpenAI
   */
  async openAIFailureAnalysis(logs, url, attemptedStrategy, logSummary) {
    try {
      // Usar fetch nativo de Node.js 18+ (no requiere import)
      if (typeof fetch === 'undefined') {
        return {
          recommendation: attemptedStrategy === 'fetch' ? 'browser' : 'interactive',
          reason: 'fetch no disponible (requiere Node.js 18+)',
          confidence: 0.5
        };
      }
      
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content: 'Eres un experto en debugging de web scraping. Analiza los errores y recomienda la mejor estrategia. Responde SOLO con JSON válido.'
            },
            {
              role: 'user',
              content: `URL: ${url}\nEstrategia intentada: ${attemptedStrategy}\n\nErrores:\n${logSummary}\n\nRecomienda: {"recommendation": "fetch|browser|interactive", "reason": "explicación", "confidence": 0.0-1.0}`
            }
          ],
          temperature: 0.3,
          max_tokens: 150
        })
      });

      if (!response.ok) {
        throw new Error(`OpenAI API error: ${response.status}`);
      }

      const data = await response.json();
      const aiResponse = data.choices[0].message.content;
      
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }

      return {
        recommendation: attemptedStrategy === 'fetch' ? 'browser' : 'interactive',
        reason: 'Análisis básico',
        confidence: 0.5
      };

    } catch (error) {
      console.warn('Error en análisis OpenAI:', error.message);
      return {
        recommendation: attemptedStrategy === 'fetch' ? 'browser' : 'interactive',
        reason: 'Error en análisis',
        confidence: 0.3
      };
    }
  }

  /**
   * Recomienda estrategia completa basada en contexto
   */
  async recommendStrategy(context) {
    if (!this.isAvailable()) {
      return {
        strategy: 'browser',
        waitStrategy: { type: 'minTextLength', value: 1000 },
        timeout: 90000,
        confidence: 0.5,
        reason: 'Recomendación básica'
      };
    }

    try {
      const { url, html, previousAttempts = [] } = context;

      // Análisis básico primero
      const basicAnalysis = this.basicTechnologyDetection(html);

      // Si hay intentos previos fallidos, analizar
      if (previousAttempts.length > 0) {
        const failureAnalysis = await this.analyzeFailure(
          previousAttempts,
          url,
          previousAttempts[0].strategy
        );
        
        return {
          strategy: failureAnalysis.recommendation,
          waitStrategy: { type: 'minTextLength', value: 1000 },
          timeout: 90000,
          confidence: failureAnalysis.confidence,
          reason: failureAnalysis.reason,
          aiEnhanced: true
        };
      }

      // Análisis inicial con IA
      const techAnalysis = await this.detectTechnology(url, html);

      return {
        strategy: techAnalysis.recommendation || 'browser',
        waitStrategy: techAnalysis.requiresJS 
          ? { type: 'minTextLength', value: 1000 }
          : { type: 'time', value: 2000 },
        timeout: techAnalysis.requiresJS ? 90000 : 30000,
        confidence: techAnalysis.confidence || 0.7,
        reason: `Web ${techAnalysis.type}, framework: ${techAnalysis.framework || 'ninguno'}`,
        aiEnhanced: techAnalysis.aiEnhanced || false
      };

    } catch (error) {
      console.warn('Error en recomendación de estrategia:', error.message);
      return {
        strategy: 'browser',
        waitStrategy: { type: 'minTextLength', value: 1000 },
        timeout: 90000,
        confidence: 0.3,
        reason: 'Error en análisis'
      };
    }
  }
}

module.exports = AIAdvisor;

