/**
 * Sanitizador de paths para prevenir path traversal
 * Valida y normaliza paths de archivos/directorios
 */

const path = require('path');
const fs = require('fs').promises;

class PathSanitizer {
  /**
   * Sanitiza un path de archivo/directorio
   * Previene path traversal (../../../etc/passwd)
   * @param {string} filePath - Path a sanitizar
   * @param {string} baseDir - Directorio base permitido
   * @returns {string} - Path sanitizado y normalizado
   * @throws {Error} - Si el path está fuera del directorio base
   */
  static sanitize(filePath, baseDir) {
    if (!filePath || typeof filePath !== 'string') {
      throw new Error('Path inválido: debe ser string');
    }

    if (!baseDir || typeof baseDir !== 'string') {
      throw new Error('Directorio base inválido: debe ser string');
    }

    // Normalizar path (resolver .., ., etc.)
    const normalized = path.normalize(filePath);
    
    // Si el path es absoluto, verificar directamente
    // Si es relativo, resolverlo contra baseDir
    let resolved;
    if (path.isAbsolute(normalized)) {
      resolved = normalized;
    } else {
      resolved = path.resolve(baseDir, normalized);
    }

    // Resolver directorio base también (por si tiene ..)
    const baseResolved = path.resolve(baseDir);

    // Verificar que el path resuelto esté dentro del directorio base
    // Comparar paths normalizados
    const resolvedNormalized = path.normalize(resolved);
    const baseResolvedNormalized = path.normalize(baseResolved);

    if (!resolvedNormalized.startsWith(baseResolvedNormalized)) {
      throw new Error(`Path fuera del directorio permitido: ${filePath} (resuelto: ${resolved})`);
    }

    return resolvedNormalized;
  }

  /**
   * Sanitiza nombre de archivo (solo el nombre, sin directorios)
   * Elimina caracteres peligrosos
   * @param {string} filename - Nombre de archivo
   * @returns {string} - Nombre sanitizado
   */
  static sanitizeFilename(filename) {
    if (!filename || typeof filename !== 'string') {
      return 'file';
    }

    // Eliminar caracteres peligrosos
    let sanitized = filename
      .replace(/[<>:"|?*\x00-\x1f]/g, '') // Caracteres no permitidos en nombres de archivo
      .replace(/\.\./g, '') // Eliminar .. 
      .replace(/\/+/g, '-') // Reemplazar / con - (no permitido en nombres de archivo en muchos sistemas)
      .replace(/^\.+/, '') // Eliminar . al inicio
      .trim();

    // Si queda vacío, usar nombre por defecto
    if (!sanitized) {
      sanitized = 'file';
    }

    // Limitar longitud
    const maxLength = 255;
    if (sanitized.length > maxLength) {
      const ext = path.extname(sanitized);
      const name = path.basename(sanitized, ext);
      sanitized = name.substring(0, maxLength - ext.length) + ext;
    }

    return sanitized;
  }

  /**
   * Verifica que un path existe y está dentro del directorio base
   * @param {string} filePath - Path a verificar
   * @param {string} baseDir - Directorio base
   * @returns {Promise<boolean>} - true si existe y es seguro
   */
  static async isValidPath(filePath, baseDir) {
    try {
      const sanitized = this.sanitize(filePath, baseDir);
      await fs.access(sanitized);
      return true;
    } catch (e) {
      return false;
    }
  }

  /**
   * Sanitiza un path para uso en ZIP (elimina ..)
   * @param {string} filePath - Path relativo para ZIP
   * @returns {string} - Path sanitizado para ZIP
   */
  static sanitizeForZip(filePath) {
    if (!filePath || typeof filePath !== 'string') {
      return 'file';
    }

    // Eliminar .. y caracteres peligrosos
    let sanitized = filePath
      .replace(/\.\./g, '') // Eliminar ..
      .replace(/^\/+/, '') // Eliminar / al inicio
      .replace(/\/+/g, '/') // Normalizar separadores
      .replace(/[<>:"|?*\x00-\x1f]/g, '') // Caracteres peligrosos
      .trim();

    // Si queda vacío o solo tiene /, usar nombre por defecto
    if (!sanitized || sanitized === '/') {
      sanitized = 'file';
    }

    return sanitized;
  }

  /**
   * Crea un path seguro combinando directorio base y subpath
   * @param {string} baseDir - Directorio base
   * @param {string} subPath - Subpath relativo
   * @returns {string} - Path seguro combinado
   */
  static safeJoin(baseDir, subPath) {
    return this.sanitize(subPath, baseDir);
  }
}

module.exports = PathSanitizer;

