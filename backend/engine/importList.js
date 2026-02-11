/**
 * SISTEMA UNIVERSAL DE LISTA DE IMPORTACIÓN
 * Gestiona la lista de páginas a scrapear
 * Separa la construcción de la lista del scraping real
 */

class ImportList {
  constructor(config = {}) {
    this.pages = new Map(); // url -> {url, title, state, metadata}
    this.config = {
      maxDepth: config.maxDepth || 2,
      sameDomain: config.sameDomain !== false,
      visited: new Set(), // URLs ya visitadas para evitar bucles
      ...config
    };
  }

  /**
   * Añade una página a la lista
   */
  addPage(url, metadata = {}) {
    const normalizedUrl = this.normalizeUrl(url);
    
    if (this.config.visited.has(normalizedUrl)) {
      return false; // Ya existe
    }

    this.config.visited.add(normalizedUrl);
    
    this.pages.set(normalizedUrl, {
      url: normalizedUrl,
      title: metadata.title || normalizedUrl,
      text: metadata.text || '',
      state: 'pending',
      depth: metadata.depth || 0,
      parent: metadata.parent || null,
      selected: metadata.selected !== false, // Por defecto seleccionada
      metadata: metadata.metadata || {}
    });

    return true;
  }

  /**
   * Añade múltiples páginas desde un array
   */
  addPages(pages) {
    let added = 0;
    for (const page of pages) {
      if (this.addPage(page.url || page, page)) {
        added++;
      }
    }
    return added;
  }

  /**
   * Normaliza una URL
   */
  normalizeUrl(url) {
    try {
      const urlObj = new URL(url);
      urlObj.hash = ''; // Eliminar fragmentos
      return urlObj.toString();
    } catch (e) {
      return url;
    }
  }

  /**
   * Obtiene todas las páginas seleccionadas
   */
  getSelectedPages() {
    return Array.from(this.pages.values())
      .filter(page => page.selected && page.state === 'pending');
  }

  /**
   * Obtiene todas las páginas
   */
  getAllPages() {
    return Array.from(this.pages.values());
  }

  /**
   * Obtiene páginas por estado
   */
  getPagesByState(state) {
    return Array.from(this.pages.values())
      .filter(page => page.state === state);
  }

  /**
   * Marca una página como completada
   */
  markCompleted(url, result = {}) {
    const normalizedUrl = this.normalizeUrl(url);
    const page = this.pages.get(normalizedUrl);
    
    if (page) {
      page.state = 'success';
      page.result = result;
      page.completedAt = new Date().toISOString();
    }
  }

  /**
   * Marca una página como error
   */
  markError(url, error) {
    const normalizedUrl = this.normalizeUrl(url);
    const page = this.pages.get(normalizedUrl);
    
    if (page) {
      page.state = 'error';
      page.error = error.message || error;
      page.failedAt = new Date().toISOString();
    }
  }

  /**
   * Selecciona/deselecciona páginas
   */
  setSelected(urls, selected = true) {
    for (const url of urls) {
      const normalizedUrl = this.normalizeUrl(url);
      const page = this.pages.get(normalizedUrl);
      if (page) {
        page.selected = selected;
      }
    }
  }

  /**
   * Elimina páginas de la lista
   */
  removePages(urls) {
    let removed = 0;
    for (const url of urls) {
      const normalizedUrl = this.normalizeUrl(url);
      if (this.pages.delete(normalizedUrl)) {
        this.config.visited.delete(normalizedUrl);
        removed++;
      }
    }
    return removed;
  }

  /**
   * Limpia la lista
   */
  clear() {
    this.pages.clear();
    this.config.visited.clear();
  }

  /**
   * Obtiene estadísticas
   */
  getStats() {
    const all = Array.from(this.pages.values());
    return {
      total: all.length,
      selected: all.filter(p => p.selected).length,
      pending: all.filter(p => p.state === 'pending').length,
      success: all.filter(p => p.state === 'success').length,
      error: all.filter(p => p.state === 'error').length
    };
  }

  /**
   * Exporta la lista a JSON
   */
  toJSON() {
    return {
      pages: Array.from(this.pages.values()),
      stats: this.getStats(),
      config: {
        maxDepth: this.config.maxDepth,
        sameDomain: this.config.sameDomain
      }
    };
  }

  /**
   * Importa desde JSON
   */
  fromJSON(data) {
    this.clear();
    if (data.pages) {
      for (const page of data.pages) {
        this.pages.set(page.url, page);
        this.config.visited.add(page.url);
      }
    }
    if (data.config) {
      this.config.maxDepth = data.config.maxDepth || this.config.maxDepth;
      this.config.sameDomain = data.config.sameDomain !== false;
    }
  }

  /**
   * Filtra páginas por dominio
   */
  filterByDomain(baseUrl) {
    try {
      const baseDomain = new URL(baseUrl).hostname;
      const filtered = Array.from(this.pages.values())
        .filter(page => {
          try {
            const pageDomain = new URL(page.url).hostname;
            return pageDomain === baseDomain;
          } catch (e) {
            return false;
          }
        });
      
      // Actualizar lista
      this.pages.clear();
      this.config.visited.clear();
      for (const page of filtered) {
        this.pages.set(page.url, page);
        this.config.visited.add(page.url);
      }
      
      return filtered.length;
    } catch (e) {
      return 0;
    }
  }

  /**
   * Filtra por profundidad máxima
   */
  filterByDepth(maxDepth) {
    const filtered = Array.from(this.pages.values())
      .filter(page => page.depth <= maxDepth);
    
    // Actualizar lista
    this.pages.clear();
    this.config.visited.clear();
    for (const page of filtered) {
      this.pages.set(page.url, page);
      this.config.visited.add(page.url);
    }
    
    return filtered.length;
  }
}

module.exports = ImportList;

