/**
 * MÓDULO OSINT: GESTOR PRINCIPAL
 * Coordina búsqueda de documentos, extracción de metadatos y fingerprinting
 * Inspirado en FOCA - uso pasivo (OSINT)
 */

const DocumentFinder = require('./documentFinder');
const MetadataExtractor = require('./metadataExtractor');
const Fingerprint = require('./fingerprint');
const path = require('path');
const fs = require('fs').promises;

class OSINTManager {
  constructor(outputDir, onProgress = null) {
    this.outputDir = outputDir;
    this.onProgress = onProgress || (() => {});
    this.documentFinder = new DocumentFinder(this.onProgress);
    this.metadataExtractor = new MetadataExtractor(this.onProgress);
    this.fingerprint = new Fingerprint(this.onProgress);
  }

  /**
   * Ejecuta análisis OSINT completo
   */
  async analyze(page, html, baseUrl, technologies = {}) {
    this.onProgress({
      type: 'info',
      message: '[OSINT] Iniciando análisis OSINT...'
    });

    const results = {
      documents: [],
      metadata: [],
      fingerprint: null,
      summary: {}
    };

    try {
      // 1. Buscar documentos
      this.onProgress({
        type: 'info',
        message: '[OSINT] Buscando documentos...'
      });

      let documents = [];
      
      if (page) {
        documents = await this.documentFinder.findDocumentsInPage(page, baseUrl);
      } else if (html) {
        documents = await this.documentFinder.findDocumentsInHTML(html, baseUrl);
      }

      this.onProgress({
        type: 'success',
        message: `[OSINT] Encontrados ${documents.length} documentos`
      });

      results.documents = documents;
      results.summary.documentsFound = documents.length;

      // 2. Descargar documentos (opcional, limitado)
      if (documents.length > 0) {
        const maxDownloads = 20; // Límite por seguridad
        const toDownload = documents.slice(0, maxDownloads);
        
        const downloaded = await this.documentFinder.downloadDocuments(
          toDownload,
          this.outputDir,
          maxDownloads
        );

        results.summary.documentsDownloaded = downloaded.length;

        // 3. Extraer metadatos
        if (downloaded.length > 0) {
          this.onProgress({
            type: 'info',
            message: '[OSINT] Extrayendo metadatos...'
          });

          const metadata = await this.metadataExtractor.extractAll(
            downloaded,
            this.outputDir
          );

          results.metadata = metadata;
          results.summary.metadataExtracted = metadata.length;
        }
      }

      // 4. Generar fingerprint
      this.onProgress({
        type: 'info',
        message: '[OSINT] Generando fingerprint...'
      });

      const fingerprint = await this.fingerprint.generateFingerprint(
        technologies,
        results.documents,
        results.metadata
      );

      results.fingerprint = fingerprint;

      // 5. Exportar resultados
      await this.exportResults(results);

      this.onProgress({
        type: 'success',
        message: '[OSINT] Análisis OSINT completado'
      });

      return results;

    } catch (error) {
      this.onProgress({
        type: 'error',
        message: `[OSINT] Error en análisis: ${error.message}`
      });
      throw error;
    }
  }

  /**
   * Exporta resultados OSINT
   */
  async exportResults(results) {
    const osintDir = path.join(this.outputDir, 'osint');
    await fs.mkdir(osintDir, { recursive: true });

    // Exportar JSON completo
    const jsonPath = path.join(osintDir, 'osint-report.json');
    await fs.writeFile(
      jsonPath,
      JSON.stringify(results, null, 2),
      'utf-8'
    );

    // Exportar fingerprint
    if (results.fingerprint) {
      await this.fingerprint.exportToJSON(results.fingerprint, this.outputDir);
      await this.fingerprint.exportToCSV(results.fingerprint, this.outputDir);
    }

    // Exportar lista de documentos
    const documentsPath = path.join(osintDir, 'documents.json');
    await fs.writeFile(
      documentsPath,
      JSON.stringify(results.documents, null, 2),
      'utf-8'
    );

    // Exportar metadatos
    if (results.metadata.length > 0) {
      const metadataPath = path.join(osintDir, 'metadata.json');
      await fs.writeFile(
        metadataPath,
        JSON.stringify(results.metadata, null, 2),
        'utf-8'
      );
    }

    this.onProgress({
      type: 'success',
      message: '[OSINT] Resultados exportados'
    });
  }
}

module.exports = OSINTManager;

