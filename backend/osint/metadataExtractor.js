/**
 * MÓDULO OSINT: EXTRACTOR DE METADATOS
 * Extrae metadatos de documentos descargados
 * Inspirado en FOCA - uso pasivo (OSINT)
 */

const fs = require('fs').promises;
const path = require('path');

class MetadataExtractor {
  constructor(onProgress = null) {
    this.onProgress = onProgress || (() => {});
  }

  /**
   * Extrae metadatos de un archivo
   */
  async extractMetadata(filepath) {
    const extension = path.extname(filepath).toLowerCase();
    const metadata = {
      filepath: filepath,
      filename: path.basename(filepath),
      extension: extension.substring(1),
      extractedAt: new Date().toISOString()
    };

    try {
      const stats = await fs.stat(filepath);
      metadata.size = stats.size;
      metadata.createdAt = stats.birthtime.toISOString();
      metadata.modifiedAt = stats.mtime.toISOString();

      // Extraer según tipo
      if (extension === '.pdf') {
        Object.assign(metadata, await this.extractPDFMetadata(filepath));
      } else if (['.doc', '.docx'].includes(extension)) {
        Object.assign(metadata, await this.extractWordMetadata(filepath));
      } else if (['.xls', '.xlsx'].includes(extension)) {
        Object.assign(metadata, await this.extractExcelMetadata(filepath));
      } else if (['.ppt', '.pptx'].includes(extension)) {
        Object.assign(metadata, await this.extractPowerPointMetadata(filepath));
      } else if (extension === '.svg') {
        Object.assign(metadata, await this.extractSVGMetadata(filepath));
      } else if (extension === '.xml') {
        Object.assign(metadata, await this.extractXMLMetadata(filepath));
      }

      return metadata;

    } catch (error) {
      this.onProgress({
        type: 'warning',
        message: `[OSINT] Error extrayendo metadatos de ${path.basename(filepath)}: ${error.message}`
      });
      return metadata;
    }
  }

  /**
   * Extrae metadatos de PDF (básico, sin librerías externas)
   */
  async extractPDFMetadata(filepath) {
    const metadata = {};

    try {
      const content = await fs.readFile(filepath);
      const contentStr = content.toString('binary');

      // Buscar metadatos en el PDF (formato básico)
      const titleMatch = contentStr.match(/\/Title\s*\(([^)]+)\)/);
      const authorMatch = contentStr.match(/\/Author\s*\(([^)]+)\)/);
      const subjectMatch = contentStr.match(/\/Subject\s*\(([^)]+)\)/);
      const creatorMatch = contentStr.match(/\/Creator\s*\(([^)]+)\)/);
      const producerMatch = contentStr.match(/\/Producer\s*\(([^)]+)\)/);
      const creationDateMatch = contentStr.match(/\/CreationDate\s*\(([^)]+)\)/);
      const modDateMatch = contentStr.match(/\/ModDate\s*\(([^)]+)\)/);

      if (titleMatch) metadata.title = this.decodePDFString(titleMatch[1]);
      if (authorMatch) metadata.author = this.decodePDFString(authorMatch[1]);
      if (subjectMatch) metadata.subject = this.decodePDFString(subjectMatch[1]);
      if (creatorMatch) metadata.creator = this.decodePDFString(creatorMatch[1]);
      if (producerMatch) metadata.producer = this.decodePDFString(producerMatch[1]);
      if (creationDateMatch) metadata.creationDate = creationDateMatch[1];
      if (modDateMatch) metadata.modificationDate = modDateMatch[1];

      // Buscar rutas internas
      const pathMatches = contentStr.match(/\/[A-Za-z0-9_\-\.]+/g);
      if (pathMatches) {
        metadata.internalPaths = [...new Set(pathMatches)].slice(0, 20);
      }

    } catch (error) {
      // Ignorar errores de lectura
    }

    return metadata;
  }

  /**
   * Extrae metadatos de Word (básico)
   */
  async extractWordMetadata(filepath) {
    const metadata = {};

    try {
      // Para DOCX, es un ZIP con XML
      if (filepath.endsWith('.docx')) {
        // Por ahora, solo información básica
        metadata.type = 'Word Document';
      } else {
        metadata.type = 'Word Document (Legacy)';
      }
    } catch (error) {
      // Ignorar
    }

    return metadata;
  }

  /**
   * Extrae metadatos de Excel (básico)
   */
  async extractExcelMetadata(filepath) {
    const metadata = {};

    try {
      if (filepath.endsWith('.xlsx')) {
        metadata.type = 'Excel Spreadsheet';
      } else {
        metadata.type = 'Excel Spreadsheet (Legacy)';
      }
    } catch (error) {
      // Ignorar
    }

    return metadata;
  }

  /**
   * Extrae metadatos de PowerPoint (básico)
   */
  async extractPowerPointMetadata(filepath) {
    const metadata = {};

    try {
      if (filepath.endsWith('.pptx')) {
        metadata.type = 'PowerPoint Presentation';
      } else {
        metadata.type = 'PowerPoint Presentation (Legacy)';
      }
    } catch (error) {
      // Ignorar
    }

    return metadata;
  }

  /**
   * Extrae metadatos de SVG
   */
  async extractSVGMetadata(filepath) {
    const metadata = {};

    try {
      const content = await fs.readFile(filepath, 'utf-8');

      // Buscar metadatos en SVG
      const creatorMatch = content.match(/<dc:creator[^>]*>([^<]+)<\/dc:creator>/i);
      const titleMatch = content.match(/<dc:title[^>]*>([^<]+)<\/dc:title>/i);
      const dateMatch = content.match(/<dc:date[^>]*>([^<]+)<\/dc:date>/i);
      const softwareMatch = content.match(/<svg[^>]*inkscape:version="([^"]+)"/i);

      if (creatorMatch) metadata.creator = creatorMatch[1].trim();
      if (titleMatch) metadata.title = titleMatch[1].trim();
      if (dateMatch) metadata.date = dateMatch[1].trim();
      if (softwareMatch) metadata.software = `Inkscape ${softwareMatch[1]}`;

    } catch (error) {
      // Ignorar
    }

    return metadata;
  }

  /**
   * Extrae metadatos de XML
   */
  async extractXMLMetadata(filepath) {
    const metadata = {};

    try {
      const content = await fs.readFile(filepath, 'utf-8');

      // Buscar información básica en XML
      const versionMatch = content.match(/<\?xml[^>]*version="([^"]+)"/i);
      const encodingMatch = content.match(/<\?xml[^>]*encoding="([^"]+)"/i);

      if (versionMatch) metadata.xmlVersion = versionMatch[1];
      if (encodingMatch) metadata.encoding = encodingMatch[1];

    } catch (error) {
      // Ignorar
    }

    return metadata;
  }

  /**
   * Decodifica strings de PDF
   */
  decodePDFString(str) {
    // Decodificación básica de strings PDF
    return str
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\r')
      .replace(/\\t/g, '\t')
      .replace(/\\([0-9]{3})/g, (match, code) => {
        return String.fromCharCode(parseInt(code, 8));
      });
  }

  /**
   * Extrae metadatos de múltiples archivos
   */
  async extractAll(documents, outputDir) {
    const results = [];

    this.onProgress({
      type: 'info',
      message: `[OSINT] Extrayendo metadatos de ${documents.length} documentos...`
    });

    for (const doc of documents) {
      if (doc.filepath) {
        try {
          const metadata = await this.extractMetadata(doc.filepath);
          results.push({
            ...doc,
            metadata: metadata
          });

          this.onProgress({
            type: 'info',
            message: `[OSINT] Metadatos extraídos: ${metadata.filename}`
          });
        } catch (error) {
          this.onProgress({
            type: 'warning',
            message: `[OSINT] Error en ${doc.filename}: ${error.message}`
          });
        }
      }
    }

    return results;
  }
}

module.exports = MetadataExtractor;

