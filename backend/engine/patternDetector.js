/**
 * DETECTOR AUTOMÁTICO DE PATRONES WEB
 * Analiza una URL y detecta patrones web automáticamente
 * Basado en heurísticas generales, sin hardcodeo de dominios
 */

const { safeEvaluate } = require('../utils/pageHelpers');
const patternRegistry = require('./patternRegistry');

class PatternDetector {
  constructor(page = null, html = null, onProgress = null) {
    this.page = page;
    this.html = html;
    this.onProgress = onProgress || (() => {});
  }

  /**
   * Detecta patrones automáticamente
   * @returns {Promise<{patterns: Array, confidence: Object, metadata: Object}>}
   */
  async detect() {
    try {
      this.onProgress({
        type: 'info',
        message: '[PATTERN-DETECTOR] Iniciando detección automática...'
      });

      let analysis = {};

      // Analizar desde página si está disponible
      if (this.page) {
        analysis = await this.analyzeFromPage();
      } 
      // Analizar desde HTML si está disponible
      else if (this.html) {
        analysis = await this.analyzeFromHTML(this.html);
      } 
      else {
        throw new Error('Se requiere página o HTML para detección');
      }

      // Detectar patrones basados en el análisis
      const detectedPatterns = this.matchPatterns(analysis);

      this.onProgress({
        type: 'success',
        message: `[PATTERN-DETECTOR] Detectados ${detectedPatterns.length} patrones`
      });

      return {
        patterns: detectedPatterns,
        confidence: this.buildConfidenceMap(detectedPatterns),
        metadata: analysis,
        recommendedStrategy: patternRegistry.getRecommendedStrategy(detectedPatterns),
        fallbackStrategy: patternRegistry.getFallbackStrategy(detectedPatterns)
      };

    } catch (error) {
      this.onProgress({
        type: 'error',
        message: `[PATTERN-DETECTOR] Error: ${error.message}`
      });
      
      // Retornar detección por defecto
      return {
        patterns: [],
        confidence: {},
        metadata: {},
        recommendedStrategy: 'browser',
        fallbackStrategy: 'interactive'
      };
    }
  }

  /**
   * Analiza desde página renderizada
   */
  async analyzeFromPage() {
    return await safeEvaluate(this.page, () => {
      const analysis = {
        html: {
          size: document.documentElement.outerHTML.length,
          hasBody: !!document.body,
          bodySize: document.body ? document.body.innerHTML.length : 0
        },
        javascript: {
          scripts: document.querySelectorAll('script').length,
          inlineScripts: Array.from(document.querySelectorAll('script')).filter(s => !s.src).length,
          externalScripts: Array.from(document.querySelectorAll('script')).filter(s => s.src).length,
          hasFramework: false,
          framework: null
        },
        structure: {
          links: document.querySelectorAll('a[href]').length,
          internalLinks: 0,
          externalLinks: 0,
          images: document.querySelectorAll('img').length,
          iframes: document.querySelectorAll('iframe').length,
          lists: document.querySelectorAll('ul, ol').length,
          paragraphs: document.querySelectorAll('p').length,
          headings: document.querySelectorAll('h1, h2, h3, h4, h5, h6').length
        },
        content: {
          textLength: (document.body?.innerText || '').length,
          hasMainContent: false,
          mainContentSelector: null
        },
        features: {
          hasShadowDOM: false,
          hasWebComponents: false,
          hasLazyLoad: false,
          hasInfiniteScroll: false,
          hasMetaGenerator: false,
          metaGenerator: null
        },
        cms: {
          hasWpContent: false,
          hasCmsClasses: false,
          cmsType: null
        }
      };

      // Analizar enlaces
      const allLinks = document.querySelectorAll('a[href]');
      const baseHostname = window.location.hostname;
      
      allLinks.forEach(link => {
        try {
          const href = link.getAttribute('href');
          if (!href) return;
          
          const url = new URL(href, window.location.href);
          if (url.hostname === baseHostname || url.hostname === window.location.hostname) {
            analysis.structure.internalLinks++;
          } else {
            analysis.structure.externalLinks++;
          }
        } catch (e) {
          // URL inválida
        }
      });

      // Detectar frameworks
      const scripts = Array.from(document.querySelectorAll('script'));
      const scriptSources = scripts.map(s => s.src || s.textContent || '').join(' ');
      
      if (scriptSources.includes('react') || scriptSources.includes('React')) {
        analysis.javascript.hasFramework = true;
        analysis.javascript.framework = 'react';
      } else if (scriptSources.includes('vue') || scriptSources.includes('Vue')) {
        analysis.javascript.hasFramework = true;
        analysis.javascript.framework = 'vue';
      } else if (scriptSources.includes('angular') || scriptSources.includes('Angular')) {
        analysis.javascript.hasFramework = true;
        analysis.javascript.framework = 'angular';
      } else if (scriptSources.includes('next') || scriptSources.includes('Next')) {
        analysis.javascript.hasFramework = true;
        analysis.javascript.framework = 'next';
      } else if (scriptSources.includes('nuxt') || scriptSources.includes('Nuxt')) {
        analysis.javascript.hasFramework = true;
        analysis.javascript.framework = 'nuxt';
      }

      // Detectar Shadow DOM
      const shadowRoots = document.querySelectorAll('*');
      shadowRoots.forEach(el => {
        if (el.shadowRoot) {
          analysis.features.hasShadowDOM = true;
        }
      });

      // Detectar Web Components
      if (window.customElements) {
        analysis.features.hasWebComponents = true;
      }

      // Detectar lazy loading
      const lazyImages = document.querySelectorAll('img[loading="lazy"]');
      if (lazyImages.length > 0) {
        analysis.features.hasLazyLoad = true;
      }

      // Detectar meta generator (CMS)
      const metaGenerator = document.querySelector('meta[name="generator"]');
      if (metaGenerator) {
        analysis.features.hasMetaGenerator = true;
        analysis.features.metaGenerator = metaGenerator.getAttribute('content') || '';
        
        const content = analysis.features.metaGenerator.toLowerCase();
        if (content.includes('wordpress')) {
          analysis.cms.cmsType = 'wordpress';
          analysis.cms.hasWpContent = true;
        } else if (content.includes('drupal')) {
          analysis.cms.cmsType = 'drupal';
        } else if (content.includes('joomla')) {
          analysis.cms.cmsType = 'joomla';
        }
      }

      // Detectar clases CMS
      const bodyClasses = document.body?.className || '';
      if (bodyClasses.includes('wp-') || bodyClasses.includes('wordpress')) {
        analysis.cms.hasCmsClasses = true;
        analysis.cms.cmsType = 'wordpress';
      }

      // Detectar contenido principal
      const mainSelectors = ['main', '[role="main"]', '.main-content', '#main', '#content', '.content'];
      for (const selector of mainSelectors) {
        const element = document.querySelector(selector);
        if (element) {
          analysis.content.hasMainContent = true;
          analysis.content.mainContentSelector = selector;
          break;
        }
      }

      // Calcular ratios
      analysis.ratios = {
        jsToHTML: analysis.html.size > 0 ? analysis.javascript.scripts / (analysis.html.size / 1000) : 0,
        linksToText: analysis.content.textLength > 0 ? analysis.structure.links / (analysis.content.textLength / 100) : 0,
        internalToExternal: analysis.structure.externalLinks > 0 ? analysis.structure.internalLinks / analysis.structure.externalLinks : analysis.structure.internalLinks
      };

      return analysis;
    });
  }

  /**
   * Analiza desde HTML estático
   */
  async analyzeFromHTML(html) {
    // Análisis básico desde HTML sin renderizar
    const analysis = {
      html: {
        size: html.length,
        hasBody: html.includes('<body'),
        bodySize: 0
      },
      javascript: {
        scripts: (html.match(/<script/g) || []).length,
        inlineScripts: 0,
        externalScripts: 0,
        hasFramework: false,
        framework: null
      },
      structure: {
        links: (html.match(/<a[^>]*href/g) || []).length,
        internalLinks: 0,
        externalLinks: 0,
        images: (html.match(/<img/g) || []).length,
        iframes: (html.match(/<iframe/g) || []).length,
        lists: (html.match(/<[uo]l/g) || []).length,
        paragraphs: (html.match(/<p/g) || []).length,
        headings: (html.match(/<h[1-6]/g) || []).length
      },
      features: {
        hasMetaGenerator: html.includes('meta name="generator"'),
        metaGenerator: null
      },
      cms: {
        hasWpContent: html.includes('wp-content') || html.includes('wp-includes'),
        hasCmsClasses: html.includes('wp-') || html.includes('wordpress'),
        cmsType: null
      }
    };

    // Detectar frameworks en HTML
    if (html.includes('react') || html.includes('React')) {
      analysis.javascript.hasFramework = true;
      analysis.javascript.framework = 'react';
    } else if (html.includes('vue') || html.includes('Vue')) {
      analysis.javascript.hasFramework = true;
      analysis.javascript.framework = 'vue';
    } else if (html.includes('angular') || html.includes('Angular')) {
      analysis.javascript.hasFramework = true;
      analysis.javascript.framework = 'angular';
    }

    // Detectar CMS
    const metaMatch = html.match(/<meta[^>]*name=["']generator["'][^>]*content=["']([^"']+)["']/i);
    if (metaMatch) {
      analysis.features.metaGenerator = metaMatch[1];
      const content = metaMatch[1].toLowerCase();
      if (content.includes('wordpress')) {
        analysis.cms.cmsType = 'wordpress';
        analysis.cms.hasWpContent = true;
      }
    }

    return analysis;
  }

  /**
   * Coincide patrones con el análisis
   */
  matchPatterns(analysis) {
    const detectedPatterns = [];
    const allPatterns = patternRegistry.getAllPatterns();

    for (const pattern of allPatterns) {
      const score = this.scorePattern(pattern, analysis);
      if (score > 0.5) { // Umbral de confianza
        detectedPatterns.push({
          pattern: pattern.id,
          confidence: score,
          reasons: this.getReasons(pattern, analysis)
        });
      }
    }

    // Ordenar por confianza
    return detectedPatterns.sort((a, b) => b.confidence - a.confidence);
  }

  /**
   * Calcula score para un patrón
   */
  scorePattern(pattern, analysis) {
    let score = 0;
    let matches = 0;
    let total = 0;

    const signals = pattern.signals || {};

    // Verificar cada señal
    for (const [signal, expected] of Object.entries(signals)) {
      total++;
      const actual = this.checkSignal(signal, analysis);
      if (actual === expected) {
        matches++;
        score += 0.2;
      }
    }

    // Ajustar score basado en ratios y características
    if (pattern.id === 'html_clasico') {
      if (analysis.ratios?.jsToHTML < 0.1 && analysis.javascript.scripts < 5) {
        score += 0.3;
      }
    }

    if (pattern.id === 'spa') {
      if (analysis.javascript.hasFramework && analysis.ratios?.jsToHTML > 0.5) {
        score += 0.3;
      }
      if (analysis.html?.bodySize < 1000 && analysis.javascript.scripts > 3) {
        score += 0.2;
      }
    }

    if (pattern.id === 'documentacion_indice') {
      if (analysis.ratios?.linksToText > 0.1 && analysis.structure.internalLinks > 10) {
        score += 0.3;
      }
    }

    if (pattern.id === 'cms') {
      if (analysis.cms.hasWpContent || analysis.cms.hasCmsClasses || analysis.features.hasMetaGenerator) {
        score += 0.4;
      }
    }

    if (pattern.id === 'lazy_scroll') {
      if (analysis.features.hasLazyLoad) {
        score += 0.3;
      }
    }

    if (pattern.id === 'shadow_dom') {
      if (analysis.features.hasShadowDOM || analysis.features.hasWebComponents) {
        score += 0.4;
      }
    }

    if (pattern.id === 'iframe_content') {
      if (analysis.structure.iframes > 0) {
        score += 0.3;
      }
    }

    // Normalizar score (máximo 1.0)
    return Math.min(1.0, score);
  }

  /**
   * Verifica una señal específica
   */
  checkSignal(signal, analysis) {
    switch (signal) {
      case 'lowJS':
        return (analysis.javascript?.scripts || 0) < 5;
      case 'staticContent':
        return (analysis.ratios?.jsToHTML || 0) < 0.1;
      case 'directHTML':
        return analysis.html?.size > 0;
      case 'noFramework':
        return !analysis.javascript?.hasFramework;
      case 'minimalHTML':
        return (analysis.html?.bodySize || 0) < 1000;
      case 'heavyJS':
        return (analysis.javascript?.scripts || 0) > 5;
      case 'frameworkDetected':
        return analysis.javascript?.hasFramework === true;
      case 'clientRouting':
        return analysis.javascript?.hasFramework === true;
      case 'dynamicContent':
        return analysis.javascript?.hasFramework === true;
      case 'indexPage':
        return (analysis.ratios?.linksToText || 0) > 0.1;
      case 'manyInternalLinks':
        return (analysis.structure?.internalLinks || 0) > 10;
      case 'structuredNavigation':
        return (analysis.structure?.lists || 0) > 2;
      case 'infiniteScroll':
        return analysis.features?.hasInfiniteScroll === true;
      case 'lazyLoad':
        return analysis.features?.hasLazyLoad === true;
      case 'shadowRoot':
        return analysis.features?.hasShadowDOM === true;
      case 'webComponents':
        return analysis.features?.hasWebComponents === true;
      case 'mainIframe':
        return (analysis.structure?.iframes || 0) > 0;
      case 'metaGenerator':
        return analysis.features?.hasMetaGenerator === true;
      case 'wpContent':
        return analysis.cms?.hasWpContent === true;
      case 'cmsClasses':
        return analysis.cms?.hasCmsClasses === true;
      default:
        return false;
    }
  }

  /**
   * Obtiene razones para la detección
   */
  getReasons(pattern, analysis) {
    const reasons = [];
    
    if (pattern.id === 'spa' && analysis.javascript.hasFramework) {
      reasons.push(`Framework detectado: ${analysis.javascript.framework}`);
    }
    
    if (pattern.id === 'documentacion_indice' && analysis.structure.internalLinks > 10) {
      reasons.push(`${analysis.structure.internalLinks} enlaces internos detectados`);
    }
    
    if (pattern.id === 'cms' && analysis.cms.cmsType) {
      reasons.push(`CMS detectado: ${analysis.cms.cmsType}`);
    }

    return reasons;
  }

  /**
   * Construye mapa de confianza
   */
  buildConfidenceMap(detectedPatterns) {
    const confidence = {};
    for (const pattern of detectedPatterns) {
      confidence[pattern.pattern] = pattern.confidence;
    }
    return confidence;
  }
}

module.exports = PatternDetector;

