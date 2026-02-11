/**
 * GESTOR DE FUENTES MÚLTIPLES
 * Gestiona múltiples webs como fuentes independientes
 * Soporta: URL individual, lista pegada, archivo, importación masiva
 */

const ImportList = require('./importList');
const ListBuilder = require('./listBuilder');

class SourceManager {
  constructor(config = {}, onProgress = null) {
    this.config = config;
    this.onProgress = onProgress || (() => {});
    this.sources = new Map(); // sourceId -> {url, list, config, status}
    this.nextSourceId = 1;
  }

  /**
   * Añade una fuente desde URL individual
   */
  addSourceFromUrl(url, config = {}) {
    const sourceId = `source-${this.nextSourceId++}`;
    
    this.sources.set(sourceId, {
      id: sourceId,
      url: url,
      list: null, // Se construirá después
      config: {
        listMode: config.listMode || 'auto',
        maxDepth: config.maxDepth || 2,
        sameDomain: config.sameDomain !== false,
        ...config
      },
      status: 'pending',
      createdAt: new Date().toISOString()
    });

    this.onProgress({
      type: 'info',
      message: `📋 Fuente añadida: ${url}`
    });

    return sourceId;
  }

  /**
   * Añade múltiples fuentes desde texto (una URL por línea)
   */
  addSourcesFromText(text, config = {}) {
    const lines = text.split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0 && !line.startsWith('#'));

    const sourceIds = [];
    for (const line of lines) {
      try {
        // Intentar parsear como URL
        new URL(line);
        const sourceId = this.addSourceFromUrl(line, config);
        sourceIds.push(sourceId);
      } catch (e) {
        // Si no es URL válida, intentar como CSV (url,config)
        const parts = line.split(',').map(p => p.trim());
        if (parts.length > 0) {
          try {
            new URL(parts[0]);
            const sourceId = this.addSourceFromUrl(parts[0], {
              ...config,
              ...(parts[1] ? { listMode: parts[1] } : {})
            });
            sourceIds.push(sourceId);
          } catch (e2) {
            this.onProgress({
              type: 'warning',
              message: `⚠️  Línea ignorada (no es URL válida): ${line}`
            });
          }
        }
      }
    }

    this.onProgress({
      type: 'success',
      message: `✅ ${sourceIds.length} fuentes añadidas desde texto`
    });

    return sourceIds;
  }

  /**
   * Construye lista para una fuente
   */
  async buildListForSource(sourceId) {
    const source = this.sources.get(sourceId);
    if (!source) {
      throw new Error(`Fuente ${sourceId} no encontrada`);
    }

    this.onProgress({
      type: 'info',
      message: `🔍 Construyendo lista para: ${source.url}`
    });

    try {
      const listBuilder = new ListBuilder(source.config, this.onProgress);
      const importList = await listBuilder.buildList(source.url, source.config.listMode || 'auto');
      
      source.list = importList;
      source.status = 'ready';
      
      this.onProgress({
        type: 'success',
        message: `✅ Lista construida para ${source.url}: ${importList.getStats().total} páginas`
      });

      return importList;
    } catch (error) {
      source.status = 'error';
      source.error = error.message;
      
      this.onProgress({
        type: 'error',
        message: `❌ Error construyendo lista para ${source.url}: ${error.message}`
      });
      
      throw error;
    }
  }

  /**
   * Construye listas para todas las fuentes
   */
  async buildAllLists() {
    const sourceIds = Array.from(this.sources.keys());
    const results = [];

    for (const sourceId of sourceIds) {
      try {
        const list = await this.buildListForSource(sourceId);
        results.push({ sourceId, success: true, list });
      } catch (error) {
        results.push({ sourceId, success: false, error: error.message });
      }
    }

    return results;
  }

  /**
   * Obtiene una fuente
   */
  getSource(sourceId) {
    return this.sources.get(sourceId);
  }

  /**
   * Obtiene todas las fuentes
   */
  getAllSources() {
    return Array.from(this.sources.values());
  }

  /**
   * Actualiza la lista de una fuente
   */
  updateSourceList(sourceId, importList) {
    const source = this.sources.get(sourceId);
    if (!source) {
      throw new Error(`Fuente ${sourceId} no encontrada`);
    }

    if (importList instanceof ImportList) {
      source.list = importList;
    } else {
      // Si es JSON, reconstruir
      source.list = new ImportList(source.config);
      source.list.fromJSON(importList);
    }

    source.status = 'ready';
  }

  /**
   * Elimina una fuente
   */
  removeSource(sourceId) {
    return this.sources.delete(sourceId);
  }

  /**
   * Limpia todas las fuentes
   */
  clear() {
    this.sources.clear();
    this.nextSourceId = 1;
  }

  /**
   * Obtiene estadísticas
   */
  getStats() {
    const all = Array.from(this.sources.values());
    return {
      total: all.length,
      ready: all.filter(s => s.status === 'ready').length,
      pending: all.filter(s => s.status === 'pending').length,
      error: all.filter(s => s.status === 'error').length,
      totalPages: all.reduce((sum, s) => {
        return sum + (s.list ? s.list.getStats().total : 0);
      }, 0),
      selectedPages: all.reduce((sum, s) => {
        return sum + (s.list ? s.list.getStats().selected : 0);
      }, 0)
    };
  }

  /**
   * Exporta a JSON
   */
  toJSON() {
    return {
      sources: Array.from(this.sources.values()).map(source => ({
        ...source,
        list: source.list ? source.list.toJSON() : null
      })),
      stats: this.getStats()
    };
  }

  /**
   * Importa desde JSON
   */
  fromJSON(data) {
    this.clear();
    
    if (data.sources) {
      for (const sourceData of data.sources) {
        const source = {
          ...sourceData,
          list: null
        };

        if (sourceData.list) {
          source.list = new ImportList(source.config);
          source.list.fromJSON(sourceData.list);
        }

        this.sources.set(sourceData.id, source);
      }
    }

    // Actualizar nextSourceId
    const maxId = Math.max(...Array.from(this.sources.values()).map(s => {
      const match = s.id.match(/source-(\d+)/);
      return match ? parseInt(match[1]) : 0;
    }), 0);
    this.nextSourceId = maxId + 1;
  }
}

module.exports = SourceManager;

