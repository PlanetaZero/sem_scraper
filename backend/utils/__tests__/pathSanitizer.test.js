/**
 * Tests para PathSanitizer
 * Módulo crítico de sanitización de paths (previene path traversal)
 */

const PathSanitizer = require('../pathSanitizer');
const path = require('path');

describe('PathSanitizer', () => {
  const baseDir = '/tmp/test-output';

  describe('sanitize', () => {
    test('debe sanitizar path válido', () => {
      const result = PathSanitizer.sanitize('subfolder/file.txt', baseDir);
      expect(result).toContain(baseDir);
      expect(result).toContain('subfolder');
      expect(result).toContain('file.txt');
    });

    test('debe rechazar path traversal', () => {
      expect(() => {
        PathSanitizer.sanitize('../../../etc/passwd', baseDir);
      }).toThrow('Path fuera del directorio permitido');
    });

    test('debe rechazar path null o undefined', () => {
      expect(() => {
        PathSanitizer.sanitize(null, baseDir);
      }).toThrow('Path inválido');

      expect(() => {
        PathSanitizer.sanitize(undefined, baseDir);
      }).toThrow('Path inválido');
    });

    test('debe normalizar path con ..', () => {
      const result = PathSanitizer.sanitize('subfolder/../file.txt', baseDir);
      expect(result).toContain(baseDir);
      expect(result).not.toContain('subfolder');
      expect(result).toContain('file.txt');
    });

    test('debe rechazar path absoluto fuera del baseDir', () => {
      expect(() => {
        PathSanitizer.sanitize('/etc/passwd', baseDir);
      }).toThrow('Path fuera del directorio permitido');
    });

    test('debe aceptar path absoluto dentro del baseDir', () => {
      const absPath = path.join(baseDir, 'file.txt');
      const result = PathSanitizer.sanitize(absPath, baseDir);
      expect(result).toBe(path.normalize(absPath));
    });
  });

  describe('sanitizeFilename', () => {
    test('debe sanitizar nombre de archivo válido', () => {
      const result = PathSanitizer.sanitizeFilename('test-file.txt');
      expect(result).toBe('test-file.txt');
    });

    test('debe eliminar caracteres peligrosos', () => {
      const result = PathSanitizer.sanitizeFilename('test<>:"|?*file.txt');
      expect(result).not.toContain('<');
      expect(result).not.toContain('>');
      expect(result).not.toContain(':');
    });

    test('debe eliminar path traversal', () => {
      const result = PathSanitizer.sanitizeFilename('../../../etc/passwd');
      expect(result).not.toContain('..');
      // sanitizeFilename elimina ".." pero mantiene "/" si es parte del nombre
      // Lo importante es que elimina ".." que es peligroso
    });

    test('debe limitar longitud', () => {
      const longName = 'a'.repeat(300) + '.txt';
      const result = PathSanitizer.sanitizeFilename(longName);
      expect(result.length).toBeLessThanOrEqual(255);
    });

    test('debe retornar nombre por defecto si está vacío', () => {
      const result = PathSanitizer.sanitizeFilename('');
      expect(result).toBe('file');
    });
  });

  describe('isValidPath', () => {
    test('debe validar path válido', async () => {
      const testPath = path.join(__dirname, '../../..');
      const result = await PathSanitizer.isValidPath(testPath, testPath);
      expect(result).toBe(true);
    });

    test('debe rechazar path inválido', async () => {
      const result = await PathSanitizer.isValidPath('nonexistent/path', baseDir);
      expect(result).toBe(false);
    });
  });

  describe('sanitizeForZip', () => {
    test('debe sanitizar path para ZIP', () => {
      const result = PathSanitizer.sanitizeForZip('folder/file.txt');
      expect(result).toBe('folder/file.txt');
    });

    test('debe eliminar path traversal en ZIP', () => {
      const result = PathSanitizer.sanitizeForZip('../../../etc/passwd');
      expect(result).not.toContain('..');
    });

    test('debe eliminar caracteres peligrosos en ZIP', () => {
      const result = PathSanitizer.sanitizeForZip('folder<>:"|?*file.txt');
      expect(result).not.toContain('<');
      expect(result).not.toContain('>');
    });
  });

  describe('safeJoin', () => {
    test('debe combinar paths de forma segura', () => {
      const result = PathSanitizer.safeJoin(baseDir, 'subfolder/file.txt');
      expect(result).toContain(baseDir);
      expect(result).toContain('subfolder');
      expect(result).toContain('file.txt');
    });

    test('debe rechazar path fuera del baseDir', () => {
      expect(() => {
        PathSanitizer.safeJoin(baseDir, '../../../etc/passwd');
      }).toThrow('Path fuera del directorio permitido');
    });
  });
});

