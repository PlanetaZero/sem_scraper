/**
 * SCRAPING RECURSIVO CON PROFUNDIDAD CONFIGURABLE
 * Extiende el scraper para seguir enlaces con límite de profundidad
 * Mantiene compatibilidad con el scraper base
 */

class RecursiveScraper {
  constructor(baseScraper, config = {}) {
    this.baseScraper = baseScraper;
    this.config = {
      maxDepth: config.maxDepth || 1, // Profundidad máxima (0 = solo URL inicial)
      maxPages: config.maxPages || 50, // Límite total de páginas
      sameDomainOnly: config.sameDomainOnly !== false, // Solo mismo dominio
      followPatterns: config.followPatterns || [], // Patrones de URL a seguir
      excludePatterns: config.excludePatterns || [], // Patrones a excluir
      ...config
    };
    this.visitedUrls = new Set();
    this.urlQueue = [];
    this.results = [];
  }

  /**
   * Extrae dominio de una URL
   */
  getDomain(url) {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname;
    } catch {
      return null;
    }
  }

  /**
   * Verifica si una URL debe seguirse
   */
  shouldFollow(url, depth) {
    // Verificar profundidad
    if (depth >= this.config.maxDepth) {
      return false;
    }

    // Verificar si ya fue visitada
    if (this.visitedUrls.has(url)) {
      return false;
    }

    // Verificar límite de páginas
    if (this.visitedUrls.size >= this.config.maxPages) {
      return false;
    }

    // Verificar mismo dominio
    if (this.config.sameDomainOnly) {
      const baseDomain = this.getDomain(this.baseScraper.config.startUrl);
      const urlDomain = this.getDomain(url);
      if (baseDomain !== urlDomain) {
        return false;
      }
    }

    // Verificar patrones de exclusión
    for (const pattern of this.config.excludePatterns) {
      if (url.match(pattern)) {
        return false;
      }
    }

    // Verificar patrones de inclusión
    if (this.config.followPatterns.length > 0) {
      const matches = this.config.followPatterns.some(pattern => url.match(pattern));
      if (!matches) {
        return false;
      }
    }

    return true;
  }

  /**
   * Extrae enlaces de una página
   */
  async extractLinks(page, baseUrl) {
    if (!page) return [];

    try {
      const links = await page.evaluate((base) => {
        const baseUrlObj = new URL(base);
        const extracted = [];

        // Buscar todos los enlaces
        document.querySelectorAll('a[href]').forEach(link => {
          try {
            const href = link.getAttribute('href');
            if (!href) return;

            // Resolver URL relativa
            const absoluteUrl = new URL(href, base).href;

            // Solo URLs del mismo dominio
            const linkUrl = new URL(absoluteUrl);
            if (linkUrl.hostname === baseUrlObj.hostname) {
              extracted.push(absoluteUrl);
            }
          } catch (e) {
            // Ignorar URLs inválidas
          }
        });

        return [...new Set(extracted)]; // Eliminar duplicados
      }, baseUrl);

      return links;
    } catch (error) {
      return [];
    }
  }

  /**
   * Ejecuta scraping recursivo
   */
  async scrapeRecursive(startUrl, depth = 0) {
    if (!this.shouldFollow(startUrl, depth)) {
      return null;
    }

    this.visitedUrls.add(startUrl);

    // Usar el scraper base para procesar la URL
    const content = await this.baseScraper.scrapeUrl(startUrl);

    if (!content) {
      return null;
    }

    this.results.push({ url: startUrl, depth, content });

    // Si no hemos alcanzado la profundidad máxima, buscar más enlaces
    if (depth < this.config.maxDepth && this.visitedUrls.size < this.config.maxPages) {
      const page = content.page;
      
      if (page && !page.isClosed()) {
        const links = await this.extractLinks(page, startUrl);

        // Procesar enlaces encontrados
        for (const link of links) {
          if (this.shouldFollow(link, depth + 1)) {
            await this.scrapeRecursive(link, depth + 1);
          }
        }
      }
    }

    return content;
  }

  /**
   * Ejecuta scraping recursivo desde URL inicial
   */
  async run() {
    const startUrl = this.baseScraper.config.startUrl;
    
    if (!startUrl) {
      throw new Error('URL inicial requerida');
    }

    await this.scrapeRecursive(startUrl, 0);

    return {
      results: this.results,
      totalPages: this.results.length,
      visitedUrls: Array.from(this.visitedUrls)
    };
  }
}

module.exports = RecursiveScraper;

