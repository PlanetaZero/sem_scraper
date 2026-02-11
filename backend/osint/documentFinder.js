/**
 * MÓDULO OSINT: BUSCADOR DE DOCUMENTOS
 * Descubre y descarga documentos (PDF, DOC, XLS, PPT, etc.)
 * Inspirado en FOCA - uso pasivo (OSINT)
 */

const https = require('https');
const http = require('http');
const { URL } = require('url');
const fs = require('fs').promises;
const path = require('path');

class DocumentFinder {
  constructor(onProgress = null) {
    this.onProgress = onProgress || (() => {});
    this.supportedExtensions = [
      'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
      'odt', 'ods', 'odp', 'rtf', 'txt', 'csv',
      'svg', 'xml', 'json', 'zip', 'rar', '7z'
    ];
    this.foundDocuments = [];
  }

  /**
   * Extrae enlaces a documentos de una página HTML
   */
  async findDocumentsInHTML(html, baseUrl) {
    const documents = [];
    
    try {
      const baseUrlObj = new URL(baseUrl);
      const baseDomain = baseUrlObj.hostname;

      // Buscar enlaces a documentos
      const linkPattern = /<a[^>]+href=["']([^"']+)["'][^>]*>/gi;
      let match;

      while ((match = linkPattern.exec(html)) !== null) {
        const href = match[1];
        
        try {
          // Resolver URL
          const absoluteUrl = new URL(href, baseUrl).href;
          const urlObj = new URL(absoluteUrl);

          // Solo mismo dominio
          if (urlObj.hostname !== baseDomain) {
            continue;
          }

          // Verificar si es un documento
          const pathname = urlObj.pathname.toLowerCase();
          const extension = path.extname(pathname).substring(1).toLowerCase();

          if (this.supportedExtensions.includes(extension)) {
            documents.push({
              url: absoluteUrl,
              filename: path.basename(pathname),
              extension: extension,
              type: this.getDocumentType(extension),
              size: null, // Se obtendrá al descargar
              discoveredAt: new Date().toISOString()
            });
          }
        } catch (e) {
          // Ignorar URLs inválidas
        }
      }

      // Buscar en atributos data-*, src, etc.
      const dataPatterns = [
        /data-url=["']([^"']+)["']/gi,
        /data-src=["']([^"']+)["']/gi,
        /data-file=["']([^"']+)["']/gi
      ];

      for (const pattern of dataPatterns) {
        while ((match = pattern.exec(html)) !== null) {
          const href = match[1];
          try {
            const absoluteUrl = new URL(href, baseUrl).href;
            const urlObj = new URL(absoluteUrl);

            if (urlObj.hostname === baseDomain) {
              const pathname = urlObj.pathname.toLowerCase();
              const extension = path.extname(pathname).substring(1).toLowerCase();

              if (this.supportedExtensions.includes(extension)) {
                documents.push({
                  url: absoluteUrl,
                  filename: path.basename(pathname),
                  extension: extension,
                  type: this.getDocumentType(extension),
                  discoveredAt: new Date().toISOString()
                });
              }
            }
          } catch (e) {
            // Ignorar
          }
        }
      }

      // Eliminar duplicados
      const unique = [];
      const seen = new Set();
      
      for (const doc of documents) {
        if (!seen.has(doc.url)) {
          seen.add(doc.url);
          unique.push(doc);
        }
      }

      return unique;

    } catch (error) {
      this.onProgress({
        type: 'error',
        message: `[OSINT] Error buscando documentos: ${error.message}`
      });
      return [];
    }
  }

  /**
   * Busca documentos desde una página de Playwright
   */
  async findDocumentsInPage(page, baseUrl) {
    if (!page) return [];

    try {
      const documents = await page.evaluate((base, extensions) => {
        const docs = [];
        const baseUrlObj = new URL(base);
        const baseDomain = baseUrlObj.hostname;

        // Buscar todos los enlaces
        document.querySelectorAll('a[href]').forEach(link => {
          try {
            const href = link.getAttribute('href');
            if (!href) return;

            const absoluteUrl = new URL(href, base).href;
            const urlObj = new URL(absoluteUrl);

            if (urlObj.hostname === baseDomain) {
              const pathname = urlObj.pathname.toLowerCase();
              const ext = pathname.split('.').pop();

              if (extensions.includes(ext)) {
                docs.push({
                  url: absoluteUrl,
                  filename: pathname.split('/').pop(),
                  extension: ext,
                  text: link.textContent?.trim() || ''
                });
              }
            }
          } catch (e) {
            // Ignorar
          }
        });

        return docs;
      }, baseUrl, this.supportedExtensions);

      return documents.map(doc => ({
        url: doc.url,
        filename: doc.filename,
        extension: doc.extension,
        type: this.getDocumentType(doc.extension),
        linkText: doc.text,
        discoveredAt: new Date().toISOString()
      }));

    } catch (error) {
      this.onProgress({
        type: 'error',
        message: `[OSINT] Error en página: ${error.message}`
      });
      return [];
    }
  }

  /**
   * Descarga un documento
   */
  async downloadDocument(documentUrl, outputDir) {
    try {
      const urlObj = new URL(documentUrl);
      const filename = path.basename(urlObj.pathname) || 'document';
      const filepath = path.join(outputDir, 'documents', filename);

      await fs.mkdir(path.dirname(filepath), { recursive: true });

      const protocol = urlObj.protocol === 'https:' ? https : http;

      return new Promise((resolve, reject) => {
        const request = protocol.get(documentUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
          },
          timeout: 30000
        }, (response) => {
          if (response.statusCode !== 200) {
            reject(new Error(`HTTP ${response.statusCode}`));
            return;
          }

          const fileStream = require('fs').createWriteStream(filepath);
          response.pipe(fileStream);

          fileStream.on('finish', async () => {
            const stats = await fs.stat(filepath);
            resolve({
              url: documentUrl,
              filename: filename,
              filepath: filepath,
              size: stats.size,
              downloadedAt: new Date().toISOString()
            });
          });

          fileStream.on('error', reject);
        });

        request.on('error', reject);
        request.on('timeout', () => {
          request.destroy();
          reject(new Error('Timeout'));
        });
      });

    } catch (error) {
      this.onProgress({
        type: 'error',
        message: `[OSINT] Error descargando ${documentUrl}: ${error.message}`
      });
      throw error;
    }
  }

  /**
   * Descarga múltiples documentos
   */
  async downloadDocuments(documents, outputDir, maxDownloads = 50) {
    const downloaded = [];
    const limit = Math.min(documents.length, maxDownloads);

    this.onProgress({
      type: 'info',
      message: `[OSINT] Descargando ${limit} documentos...`
    });

    for (let i = 0; i < limit; i++) {
      const doc = documents[i];
      try {
        const result = await this.downloadDocument(doc.url, outputDir);
        downloaded.push(result);
        
        this.onProgress({
          type: 'info',
          message: `[OSINT] Descargado: ${result.filename} (${(result.size / 1024).toFixed(2)} KB)`
        });

        // Pequeña pausa entre descargas
        await new Promise(resolve => setTimeout(resolve, 500));

      } catch (error) {
        this.onProgress({
          type: 'warning',
          message: `[OSINT] Error descargando ${doc.filename}: ${error.message}`
        });
      }
    }

    return downloaded;
  }

  /**
   * Obtiene tipo de documento
   */
  getDocumentType(extension) {
    const types = {
      'pdf': 'PDF',
      'doc': 'Word',
      'docx': 'Word',
      'xls': 'Excel',
      'xlsx': 'Excel',
      'ppt': 'PowerPoint',
      'pptx': 'PowerPoint',
      'odt': 'OpenDocument',
      'ods': 'OpenDocument',
      'odp': 'OpenDocument',
      'svg': 'SVG',
      'xml': 'XML',
      'json': 'JSON',
      'txt': 'Text',
      'csv': 'CSV',
      'rtf': 'RTF'
    };

    return types[extension.toLowerCase()] || 'Unknown';
  }
}

module.exports = DocumentFinder;

