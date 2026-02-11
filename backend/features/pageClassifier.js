/**
 * CLASIFICACIÓN DE PÁGINAS (IA OPCIONAL)
 * Clasifica páginas por tipo, categoría, importancia
 * Puede usar IA o heurísticas básicas
 */

const AIAdvisor = require('../ai/aiAdvisor');

class PageClassifier {
  constructor(config = {}) {
    this.config = config;
    this.aiAdvisor = config.useAI ? new AIAdvisor() : null;
  }

  /**
   * Clasifica una página usando heurísticas
   */
  classifyByHeuristics(content) {
    const { title, html, url } = content;
    const titleLower = (title || '').toLowerCase();
    const urlLower = (url || '').toLowerCase();
    const htmlLower = (html || '').toLowerCase();

    const classification = {
      type: 'unknown',
      category: 'general',
      importance: 'medium',
      tags: []
    };

    // Detectar tipo de página
    if (urlLower.includes('/blog/') || urlLower.includes('/post/') || 
        titleLower.includes('blog') || htmlLower.includes('article')) {
      classification.type = 'article';
      classification.category = 'blog';
      classification.tags.push('blog', 'article');
    } else if (urlLower.includes('/product/') || htmlLower.includes('add to cart') ||
               htmlLower.includes('comprar') || htmlLower.includes('price')) {
      classification.type = 'product';
      classification.category = 'ecommerce';
      classification.tags.push('product', 'ecommerce');
    } else if (urlLower.includes('/documentation/') || urlLower.includes('/docs/') ||
               htmlLower.includes('documentation') || htmlLower.includes('api')) {
      classification.type = 'documentation';
      classification.category = 'technical';
      classification.tags.push('docs', 'technical');
    } else if (urlLower.includes('/about') || titleLower.includes('about')) {
      classification.type = 'about';
      classification.category = 'info';
      classification.tags.push('about', 'info');
    } else if (urlLower.includes('/contact') || htmlLower.includes('contact')) {
      classification.type = 'contact';
      classification.category = 'info';
      classification.tags.push('contact');
    } else if (urlLower === '/' || urlLower.endsWith('/index')) {
      classification.type = 'homepage';
      classification.category = 'navigation';
      classification.importance = 'high';
      classification.tags.push('homepage', 'index');
    }

    // Detectar importancia
    if (classification.type === 'homepage' || 
        classification.type === 'documentation' ||
        urlLower.includes('/important') || urlLower.includes('/featured')) {
      classification.importance = 'high';
    } else if (urlLower.includes('/archive') || urlLower.includes('/old') ||
               htmlLower.includes('archive')) {
      classification.importance = 'low';
    }

    return classification;
  }

  /**
   * Clasifica usando IA (si está disponible)
   */
  async classifyWithAI(content) {
    if (!this.aiAdvisor || !this.aiAdvisor.isAvailable()) {
      return this.classifyByHeuristics(content);
    }

    try {
      // Usar IA para clasificar
      const htmlSample = (content.html || '').substring(0, 3000);
      const prompt = `Clasifica esta página web:
URL: ${content.url}
Título: ${content.title}
HTML (muestra): ${htmlSample}

Responde con JSON: {"type": "article|product|documentation|homepage|other", "category": "blog|ecommerce|technical|info|general", "importance": "high|medium|low", "tags": ["tag1", "tag2"]}`;

      // Aquí se podría llamar a la IA, por ahora usar heurísticas
      return this.classifyByHeuristics(content);

    } catch (error) {
      // Fallback a heurísticas
      return this.classifyByHeuristics(content);
    }
  }

  /**
   * Clasifica una página
   */
  async classify(content) {
    if (this.config.useAI && this.aiAdvisor && this.aiAdvisor.isAvailable()) {
      return await this.classifyWithAI(content);
    }

    return this.classifyByHeuristics(content);
  }

  /**
   * Clasifica múltiples páginas
   */
  async classifyAll(contents) {
    const classifications = [];

    for (const content of contents) {
      const classification = await this.classify(content);
      classifications.push({
        url: content.url,
        ...classification
      });
    }

    return classifications;
  }
}

module.exports = PageClassifier;

