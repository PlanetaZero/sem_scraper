/**
 * MÓDULO OSINT: FINGERPRINTING
 * Genera huella digital de la organización
 * Detecta tecnologías, software, patrones
 * Inspirado en FOCA - uso pasivo (OSINT)
 */

class Fingerprint {
  constructor(onProgress = null) {
    this.onProgress = onProgress || (() => {});
  }

  /**
   * Genera fingerprint de una organización desde múltiples fuentes
   */
  async generateFingerprint(technologies, documents, metadata) {
    const fingerprint = {
      generatedAt: new Date().toISOString(),
      technologies: {},
      software: {},
      patterns: {},
      authors: {},
      domains: new Set(),
      correlations: []
    };

    // 1. Tecnologías detectadas
    if (technologies) {
      fingerprint.technologies = {
        frameworks: technologies.framework ? [technologies.framework] : [],
        renderingMode: technologies.renderingMode || 'unknown',
        spa: technologies.spa || false
      };
    }

    // 2. Software detectado en metadatos
    if (metadata && metadata.length > 0) {
      const softwareCounts = {};
      const authorCounts = {};
      const producerCounts = {};

      metadata.forEach(doc => {
        if (doc.metadata) {
          // Software
          if (doc.metadata.creator) {
            softwareCounts[doc.metadata.creator] = (softwareCounts[doc.metadata.creator] || 0) + 1;
          }
          if (doc.metadata.producer) {
            producerCounts[doc.metadata.producer] = (producerCounts[doc.metadata.producer] || 0) + 1;
          }

          // Autores
          if (doc.metadata.author) {
            authorCounts[doc.metadata.author] = (authorCounts[doc.metadata.author] || 0) + 1;
          }
        }
      });

      fingerprint.software = {
        creators: softwareCounts,
        producers: producerCounts
      };

      fingerprint.authors = authorCounts;
    }

    // 3. Patrones detectados
    if (documents && documents.length > 0) {
      const extensions = {};
      const namingPatterns = [];

      documents.forEach(doc => {
        // Extensiones
        const ext = doc.extension || 'unknown';
        extensions[ext] = (extensions[ext] || 0) + 1;

        // Patrones de nombres
        if (doc.filename) {
          const pattern = this.detectNamingPattern(doc.filename);
          if (pattern) {
            namingPatterns.push(pattern);
          }
        }
      });

      fingerprint.patterns = {
        documentTypes: extensions,
        namingPatterns: this.analyzeNamingPatterns(namingPatterns)
      };
    }

    // 4. Correlaciones
    fingerprint.correlations = this.findCorrelations(metadata, documents);

    // Convertir Set a Array
    fingerprint.domains = Array.from(fingerprint.domains);

    this.onProgress({
      type: 'success',
      message: '[OSINT] Fingerprint generado'
    });

    return fingerprint;
  }

  /**
   * Detecta patrones de nombres de archivos
   */
  detectNamingPattern(filename) {
    // Patrones comunes
    if (/^\d{4}-\d{2}-\d{2}/.test(filename)) {
      return 'date-prefix';
    }
    if (/^[A-Z]{2,4}_/.test(filename)) {
      return 'code-prefix';
    }
    if (/^[a-z]+-[a-z]+/.test(filename)) {
      return 'kebab-case';
    }
    if (/^[A-Z][a-z]+[A-Z]/.test(filename)) {
      return 'camelCase';
    }
    return null;
  }

  /**
   * Analiza patrones de nombres
   */
  analyzeNamingPatterns(patterns) {
    const counts = {};
    patterns.forEach(p => {
      counts[p] = (counts[p] || 0) + 1;
    });
    return counts;
  }

  /**
   * Encuentra correlaciones entre documentos
   */
  findCorrelations(metadata, documents) {
    const correlations = [];

    if (!metadata || metadata.length < 2) {
      return correlations;
    }

    // Correlación por autor
    const authors = {};
    metadata.forEach((doc, idx) => {
      if (doc.metadata && doc.metadata.author) {
        const author = doc.metadata.author;
        if (!authors[author]) {
          authors[author] = [];
        }
        authors[author].push({
          document: doc.filename || doc.url,
          date: doc.metadata.creationDate || doc.metadata.modifiedAt
        });
      }
    });

    // Agregar correlaciones significativas
    Object.keys(authors).forEach(author => {
      if (authors[author].length > 1) {
        correlations.push({
          type: 'author',
          value: author,
          documents: authors[author].length,
          details: authors[author]
        });
      }
    });

    // Correlación por software
    const software = {};
    metadata.forEach(doc => {
      if (doc.metadata && doc.metadata.creator) {
        const sw = doc.metadata.creator;
        if (!software[sw]) {
          software[sw] = [];
        }
        software[sw].push(doc.filename || doc.url);
      }
    });

    Object.keys(software).forEach(sw => {
      if (software[sw].length > 1) {
        correlations.push({
          type: 'software',
          value: sw,
          documents: software[sw].length,
          details: software[sw]
        });
      }
    });

    return correlations;
  }

  /**
   * Exporta fingerprint a JSON
   */
  async exportToJSON(fingerprint, outputDir) {
    const fs = require('fs').promises;
    const path = require('path');

    const filepath = path.join(outputDir, 'osint', 'fingerprint.json');
    await fs.mkdir(path.dirname(filepath), { recursive: true });

    await fs.writeFile(
      filepath,
      JSON.stringify(fingerprint, null, 2),
      'utf-8'
    );

    return filepath;
  }

  /**
   * Exporta fingerprint a CSV
   */
  async exportToCSV(fingerprint, outputDir) {
    const fs = require('fs').promises;
    const path = require('path');

    const filepath = path.join(outputDir, 'osint', 'fingerprint.csv');
    await fs.mkdir(path.dirname(filepath), { recursive: true });

    let csv = 'Type,Value,Count,Details\n';

    // Software
    if (fingerprint.software.creators) {
      Object.keys(fingerprint.software.creators).forEach(sw => {
        csv += `Software,${sw},${fingerprint.software.creators[sw]},\n`;
      });
    }

    // Autores
    if (fingerprint.authors) {
      Object.keys(fingerprint.authors).forEach(author => {
        csv += `Author,${author},${fingerprint.authors[author]},\n`;
      });
    }

    // Correlaciones
    fingerprint.correlations.forEach(corr => {
      csv += `Correlation,${corr.type}:${corr.value},${corr.documents},"${corr.details.join('; ')}"\n`;
    });

    await fs.writeFile(filepath, csv, 'utf-8');

    return filepath;
  }
}

module.exports = Fingerprint;

