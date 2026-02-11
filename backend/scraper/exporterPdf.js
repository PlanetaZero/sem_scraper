/**
 * FASE 2 - EXPORTACIÓN
 * Exportador a PDF con estructura organizada
 */

const path = require('path');
const fs = require('fs').promises;

class PDFExporter {
  constructor(page, outputDir, config = {}) {
    this.page = page;
    this.outputDir = outputDir;
    this.pdfDir = path.join(outputDir, 'pdfs');
    this.config = {
      format: config.format || 'A4',
      printBackground: config.printBackground !== false,
      margin: config.margin || {
        top: '20mm',
        right: '20mm',
        bottom: '20mm',
        left: '20mm'
      }
    };
  }

  /**
   * Inicializa el directorio de PDFs
   */
  async initialize() {
    await fs.mkdir(this.pdfDir, { recursive: true });
  }

  /**
   * Exporta una página a PDF
   */
  async export(content, onProgress = null) {
    const progress = onProgress || (() => {});

    try {
      await this.initialize();

      const filename = `${content.slug || 'page'}.pdf`;
      const filepath = path.join(this.pdfDir, filename);

      progress({
        type: 'info',
        message: `Exportando PDF: ${filename}`
      });

      // Navegar a la URL si es necesario
      if (content.url) {
        await this.page.goto(content.url, {
          waitUntil: 'networkidle',
          timeout: 60000
        });
        const { safeWaitForTimeout } = require('../utils/pageHelpers');
        await safeWaitForTimeout(this.page, 1000);
      } else if (content.html) {
        await this.page.setContent(content.html, {
          waitUntil: 'networkidle'
        });
        const { safeWaitForTimeout } = require('../utils/pageHelpers');
        await safeWaitForTimeout(this.page, 1000);
      }

      // Generar PDF (Playwright)
      const pdfOptions = {
        path: filepath,
        printBackground: this.config.printBackground,
        margin: this.config.margin
      };
      
      // Playwright acepta 'A4' como string
      if (this.config.format) {
        pdfOptions.format = this.config.format.toUpperCase() === 'A4' ? 'A4' : this.config.format;
      }
      
      await this.page.pdf(pdfOptions);

      progress({
        type: 'success',
        message: `PDF generado: ${filename}`
      });

      return {
        filename,
        filepath,
        size: (await fs.stat(filepath)).size
      };

    } catch (error) {
      progress({
        type: 'error',
        message: `Error exportando PDF: ${error.message}`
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
        message: `Exportando PDF ${i + 1}/${contents.length}: ${content.title || content.url}`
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
          message: `Error en PDF ${i + 1}: ${error.message}`
        });
        results.push({
          url: content.url,
          error: error.message
        });
      }
    }

    return results;
  }
}

module.exports = PDFExporter;

