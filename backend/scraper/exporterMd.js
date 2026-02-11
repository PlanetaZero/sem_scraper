/**
 * FASE 2 - EXPORTACIÓN
 * Exportador a Markdown limpio
 * Mantiene idioma original, preserva estructura
 */

const path = require('path');
const fs = require('fs').promises;

class MarkdownExporter {
  constructor(outputDir, config = {}) {
    this.outputDir = outputDir;
    this.mdDir = path.join(outputDir, 'md');
    this.config = {
      preserveHtml: config.preserveHtml || false,
      includeMetadata: config.includeMetadata !== false
    };
  }

  /**
   * Inicializa el directorio de Markdown
   */
  async initialize() {
    await fs.mkdir(this.mdDir, { recursive: true });
  }

  /**
   * Convierte HTML a Markdown básico
   * Mantiene estructura pero elimina navegación/UI
   */
  htmlToMarkdown(html) {
    if (!html) return '';

    let md = html
      // Headers
      .replace(/<h1[^>]*>(.*?)<\/h1>/gi, '\n# $1\n\n')
      .replace(/<h2[^>]*>(.*?)<\/h2>/gi, '\n## $1\n\n')
      .replace(/<h3[^>]*>(.*?)<\/h3>/gi, '\n### $1\n\n')
      .replace(/<h4[^>]*>(.*?)<\/h4>/gi, '\n#### $1\n\n')
      .replace(/<h5[^>]*>(.*?)<\/h5>/gi, '\n##### $1\n\n')
      .replace(/<h6[^>]*>(.*?)<\/h6>/gi, '\n###### $1\n\n')
      // Negrita
      .replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**')
      .replace(/<b[^>]*>(.*?)<\/b>/gi, '**$1**')
      // Cursiva
      .replace(/<em[^>]*>(.*?)<\/em>/gi, '*$1*')
      .replace(/<i[^>]*>(.*?)<\/i>/gi, '*$1*')
      // Enlaces
      .replace(/<a[^>]*href=["']([^"']+)["'][^>]*>(.*?)<\/a>/gi, '[$2]($1)')
      // Listas ordenadas
      .replace(/<ol[^>]*>/gi, '\n')
      .replace(/<\/ol>/gi, '\n')
      .replace(/<li[^>]*>(.*?)<\/li>/gi, '1. $1\n')
      // Listas no ordenadas
      .replace(/<ul[^>]*>/gi, '\n')
      .replace(/<\/ul>/gi, '\n')
      // Párrafos
      .replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n\n')
      // Saltos de línea
      .replace(/<br[^>]*>/gi, '\n')
      // Código inline
      .replace(/<code[^>]*>(.*?)<\/code>/gi, '`$1`')
      // Código bloque
      .replace(/<pre[^>]*>(.*?)<\/pre>/gi, '\n```\n$1\n```\n')
      // Limpiar HTML restante
      .replace(/<[^>]+>/g, '')
      // Decodificar entidades HTML
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      // Limpiar espacios múltiples
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    return md;
  }

  /**
   * Exporta contenido a Markdown
   */
  async export(content, onProgress = null) {
    const progress = onProgress || (() => {});

    try {
      await this.initialize();

      const filename = `${content.slug || 'page'}.md`;
      const filepath = path.join(this.mdDir, filename);

      progress({
        type: 'info',
        message: `Exportando Markdown: ${filename}`
      });

      let markdown = '';

      // Metadatos en frontmatter
      if (this.config.includeMetadata) {
        markdown += '---\n';
        markdown += `title: ${this.escapeYaml(content.title || 'Sin título')}\n`;
        markdown += `url: ${content.url || ''}\n`;
        markdown += `scraped: ${content.timestamp || new Date().toISOString()}\n`;
        markdown += `wordCount: ${content.wordCount || 0}\n`;
        markdown += '---\n\n';
      }

      // Título principal
      markdown += `# ${content.title || 'Sin título'}\n\n`;

      // Contenido
      if (this.config.preserveHtml && content.html) {
        markdown += content.html;
      } else if (content.html) {
        markdown += this.htmlToMarkdown(content.html);
      } else if (content.text) {
        markdown += content.text;
      }

      // URL al final
      if (content.url) {
        markdown += `\n\n---\n\n*Fuente: [${content.url}](${content.url})*`;
      }

      await fs.writeFile(filepath, markdown, 'utf-8');

      progress({
        type: 'success',
        message: `Markdown generado: ${filename}`
      });

      return {
        filename,
        filepath,
        size: (await fs.stat(filepath)).size
      };

    } catch (error) {
      progress({
        type: 'error',
        message: `Error exportando Markdown: ${error.message}`
      });
      throw error;
    }
  }

  /**
   * Exporta múltiples páginas
   */
  async exportAll(contents, onProgress = null) {
    const progress = onProgress || (() => {});
    const results = [];

    await this.initialize();

    for (let i = 0; i < contents.length; i++) {
      const content = contents[i];
      progress({
        type: 'info',
        message: `Exportando Markdown ${i + 1}/${contents.length}: ${content.title || content.url}`
      });

      try {
        const result = await this.export(content, progress);
        results.push({
          url: content.url,
          title: content.title,
          ...result
        });
      } catch (error) {
        progress({
          type: 'error',
          message: `Error en Markdown ${i + 1}: ${error.message}`
        });
        results.push({
          url: content.url,
          error: error.message
        });
      }
    }

    // Crear índice
    await this.createIndex(contents, progress);

    return results;
  }

  /**
   * Crea un índice de todas las páginas
   */
  async createIndex(contents, onProgress = null) {
    const progress = onProgress || (() => {});

    try {
      const indexPath = path.join(this.mdDir, 'INDICE.md');
      
      let index = '# Índice\n\n';
      index += `*Generado el ${new Date().toLocaleString('es-ES')}*\n\n`;
      index += `Total de páginas: ${contents.length}\n\n`;
      index += '---\n\n';

      contents.forEach((content, idx) => {
        const filename = `${content.slug || 'page'}.md`;
        index += `${idx + 1}. [${content.title || 'Sin título'}](${filename})\n`;
        if (content.url) {
          index += `   - URL: ${content.url}\n`;
        }
        if (content.wordCount) {
          index += `   - Palabras: ${content.wordCount}\n`;
        }
        index += '\n';
      });

      await fs.writeFile(indexPath, index, 'utf-8');

      progress({
        type: 'success',
        message: 'Índice Markdown creado'
      });

      return indexPath;

    } catch (error) {
      progress({
        type: 'error',
        message: `Error creando índice: ${error.message}`
      });
    }
  }

  /**
   * Escapa texto para YAML
   */
  escapeYaml(text) {
    if (!text) return '""';
    return JSON.stringify(text);
  }
}

module.exports = MarkdownExporter;

