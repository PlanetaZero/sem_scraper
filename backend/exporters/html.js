/**
 * EXPORTADOR HTML LIMPIO
 * Genera HTML limpio como fuente de verdad
 */

const path = require('path');
const fs = require('fs').promises;

class HTMLExporter {
  constructor(outputDir, config = {}) {
    this.outputDir = outputDir;
    this.htmlDir = path.join(outputDir, 'html');
    this.config = config;
  }

  /**
   * Inicializa directorio
   */
  async initialize() {
    await fs.mkdir(this.htmlDir, { recursive: true });
  }

  /**
   * Exporta contenido a HTML limpio
   */
  async export(content, onProgress = null) {
    const progress = onProgress || (() => {});

    try {
      await this.initialize();

      const filename = `${content.slug || 'page'}.html`;
      const filepath = path.join(this.htmlDir, filename);

      progress({
        type: 'info',
        message: `Exportando HTML: ${filename}`
      });

      // Crear HTML limpio con metadatos
      let html = `<!DOCTYPE html>
<html lang="${content.technologies?.language || 'es'}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${this.escapeHtml(content.title || 'Sin título')}</title>
  <meta name="scraped-url" content="${content.url || ''}">
  <meta name="scraped-date" content="${content.timestamp || ''}">
  <meta name="scraped-strategy" content="${content.strategy || 'unknown'}">
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      max-width: 800px;
      margin: 0 auto;
      padding: 20px;
      line-height: 1.6;
    }
    h1, h2, h3 { color: #333; }
    pre { background: #f4f4f4; padding: 10px; overflow-x: auto; }
    code { background: #f4f4f4; padding: 2px 4px; }
  </style>
</head>
<body>
  <header>
    <h1>${this.escapeHtml(content.title || 'Sin título')}</h1>
    <p><small>Fuente: <a href="${content.url || '#'}">${content.url || ''}</a></small></p>
    <p><small>Extraído: ${new Date(content.timestamp || Date.now()).toLocaleString()}</small></p>
    <p><small>Estrategia: ${content.strategy || 'unknown'}</small></p>
  </header>
  <main>
    ${content.html || ''}
  </main>
</body>
</html>`;

      await fs.writeFile(filepath, html, 'utf-8');

      progress({
        type: 'success',
        message: `HTML generado: ${filename}`
      });

      return {
        filename,
        filepath,
        size: (await fs.stat(filepath)).size
      };

    } catch (error) {
      progress({
        type: 'error',
        message: `Error exportando HTML: ${error.message}`
      });
      throw error;
    }
  }

  /**
   * Exporta múltiples contenidos
   */
  async exportAll(contents, onProgress = null) {
    const progress = onProgress || (() => {});
    const results = [];

    for (let i = 0; i < contents.length; i++) {
      const content = contents[i];
      progress({
        type: 'info',
        message: `Exportando HTML ${i + 1}/${contents.length}: ${content.title || content.url}`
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
          message: `Error en HTML ${i + 1}: ${error.message}`
        });
      }
    }

    return results;
  }

  /**
   * Escapa HTML
   */
  escapeHtml(text) {
    if (!text) return '';
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}

module.exports = HTMLExporter;

