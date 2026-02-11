/**
 * FASE 2 - EXPORTACIÓN
 * Generador de índice JSON con metadatos completos
 */

const fs = require('fs').promises;
const path = require('path');

class Indexer {
  constructor(outputDir, onProgress = null) {
    this.outputDir = outputDir;
    this.onProgress = onProgress || (() => {});
  }

  /**
   * Crea un índice JSON con metadatos de todas las páginas
   */
  async createIndex(contents) {
    try {
      this.onProgress({
        type: 'info',
        message: 'Generando índice JSON...'
      });

      const index = {
        metadata: {
          generated: new Date().toISOString(),
          totalPages: contents.length,
          totalWords: contents.reduce((sum, c) => sum + (c.wordCount || 0), 0),
          totalChars: contents.reduce((sum, c) => sum + (c.charCount || 0), 0)
        },
      pages: contents.map((content, idx) => ({
        index: idx + 1,
        slug: content.slug || this.generateSlug(content.title || content.url),
        title: content.title || 'Sin título',
        url: content.url,
        wordCount: content.wordCount || 0,
        charCount: content.charCount || 0,
        headings: content.headings || [],
        scraped: content.timestamp,
        strategy: content.strategy || 'unknown', // Estrategia usada
        technologies: content.technologies || {}, // Tecnologías detectadas
        patternDetection: content.patternDetection || null, // Detección de patrones
        resolvedStrategy: content.resolvedStrategy || null, // Estrategia resuelta automáticamente
        files: {
          markdown: `md/${content.slug || 'page'}.md`,
          pdf: `pdfs/${content.slug || 'page'}.pdf`
        }
      }))
      };

      const indexPath = path.join(this.outputDir, 'index.json');
      await fs.writeFile(indexPath, JSON.stringify(index, null, 2), 'utf-8');

      this.onProgress({
        type: 'success',
        message: 'Índice JSON generado'
      });

      return indexPath;

    } catch (error) {
      this.onProgress({
        type: 'error',
        message: `Error generando índice: ${error.message}`
      });
      throw error;
    }
  }

  /**
   * Genera slug para archivos
   */
  generateSlug(text) {
    return text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .substring(0, 100);
  }
}

module.exports = Indexer;

