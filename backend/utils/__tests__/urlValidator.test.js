/**
 * Tests para URLValidator
 * Módulo crítico de validación de URLs
 */

const URLValidator = require('../urlValidator');

describe('URLValidator', () => {
  describe('validate', () => {
    test('debe validar una URL válida con protocolo', () => {
      const result = URLValidator.validate('https://example.com');
      expect(result.valid).toBe(true);
      expect(result.url).toBe('https://example.com');
      expect(result.error).toBeUndefined();
    });

    test('debe rechazar URL sin protocolo (new URL() requiere protocolo)', () => {
      // Nota: new URL() siempre requiere protocolo, así que sin protocolo fallará
      const result = URLValidator.validate('example.com', { requireProtocol: false });
      expect(result.valid).toBe(false);
      expect(result.error).toBe('Formato de URL inválido');
    });

    test('debe añadir https:// cuando requireProtocol es true y falta protocolo', () => {
      const result = URLValidator.validate('example.com', { requireProtocol: true });
      expect(result.valid).toBe(true);
      expect(result.url).toBe('https://example.com');
    });

    test('debe rechazar URL vacía', () => {
      const result = URLValidator.validate('');
      expect(result.valid).toBe(false);
      // El error puede ser "URL no válida" o "URL vacía" dependiendo de cómo se maneje
      expect(result.error).toBeTruthy();
      expect(typeof result.error).toBe('string');
    });

    test('debe rechazar URL null o undefined', () => {
      expect(URLValidator.validate(null).valid).toBe(false);
      expect(URLValidator.validate(undefined).valid).toBe(false);
      expect(URLValidator.validate().valid).toBe(false);
    });

    test('debe rechazar URL demasiado larga', () => {
      const longUrl = 'https://example.com/' + 'a'.repeat(3000);
      const result = URLValidator.validate(longUrl, { maxLength: 2048 });
      expect(result.valid).toBe(false);
      expect(result.error).toContain('demasiado larga');
    });

    test('debe rechazar localhost cuando allowLocalhost es false', () => {
      const result = URLValidator.validate('http://localhost:3000', { allowLocalhost: false });
      expect(result.valid).toBe(false);
      expect(result.error).toBe('URLs locales no permitidas');
    });

    test('debe permitir localhost cuando allowLocalhost es true', () => {
      const result = URLValidator.validate('http://localhost:3000', { allowLocalhost: true });
      expect(result.valid).toBe(true);
    });

    test('debe rechazar URL inválida', () => {
      const result = URLValidator.validate('not-a-url');
      expect(result.valid).toBe(false);
      expect(result.error).toBe('Formato de URL inválido');
    });
  });

  describe('normalize', () => {
    test('debe normalizar URL eliminando fragmentos', () => {
      const result = URLValidator.normalize('https://example.com/page#section');
      expect(result).toBe('https://example.com/page');
    });

    test('debe mantener hash cuando keepHash es true', () => {
      const result = URLValidator.normalize('https://example.com/page#section', { keepHash: true });
      expect(result).toContain('#section');
    });

    test('debe eliminar parámetros de tracking', () => {
      const url = 'https://example.com/page?utm_source=test&utm_medium=email&fbclid=123';
      const result = URLValidator.normalize(url);
      expect(result).not.toContain('utm_source');
      expect(result).not.toContain('utm_medium');
      expect(result).not.toContain('fbclid');
    });

    test('debe manejar URL inválida sin lanzar error', () => {
      const result = URLValidator.normalize('not-a-url');
      expect(result).toBe('not-a-url');
    });
  });

  describe('validateBatch', () => {
    test('debe validar múltiples URLs válidas', () => {
      const text = 'https://example.com\nhttps://test.com\nhttps://demo.com';
      const result = URLValidator.validateBatch(text, { requireProtocol: true });
      expect(result.valid).toBe(true);
      expect(result.urls.length).toBe(3);
      expect(result.errors.length).toBe(0);
    });

    test('debe detectar URLs inválidas en lote', () => {
      // Usar una URL que realmente falle la validación (sin espacio válido, caracteres inválidos)
      const text = 'https://example.com\nhttp://[invalid\nhttps://test.com';
      const result = URLValidator.validateBatch(text, { requireProtocol: true });
      // validateBatch retorna valid: true si hay al menos una URL válida sin errores
      // pero incluye los errores en el array errors si hay URLs inválidas
      expect(result.urls.length).toBeGreaterThan(0); // Debe haber al menos una URL válida
      expect(result.errors.length).toBeGreaterThan(0); // Debe haber al menos un error
      expect(result.total).toBe(3);
      expect(result.validCount + result.errorCount).toBe(result.total);
    });

    test('debe rechazar lote vacío', () => {
      const result = URLValidator.validateBatch('');
      expect(result.valid).toBe(false);
      expect(result.error).toBe('No se encontraron URLs');
    });

    test('debe rechazar demasiadas URLs', () => {
      const urls = Array(1001).fill('https://example.com').join('\n');
      const result = URLValidator.validateBatch(urls, { maxUrls: 1000 });
      expect(result.valid).toBe(false);
      expect(result.error).toContain('Demasiadas URLs');
    });

    test('debe filtrar comentarios (líneas que empiezan con #)', () => {
      const text = '# Comentario\nhttps://example.com\n# Otro comentario\nhttps://test.com';
      const result = URLValidator.validateBatch(text, { requireProtocol: true });
      expect(result.urls.length).toBe(2);
      expect(result.total).toBe(2);
    });
  });

  describe('isSameOrigin', () => {
    test('debe detectar mismo origen', () => {
      expect(URLValidator.isSameOrigin('https://example.com/page1', 'https://example.com/page2')).toBe(true);
    });

    test('debe detectar orígenes diferentes', () => {
      expect(URLValidator.isSameOrigin('https://example.com', 'https://test.com')).toBe(false);
    });

    test('debe manejar URLs inválidas', () => {
      expect(URLValidator.isSameOrigin('not-a-url', 'https://example.com')).toBe(false);
    });
  });

  describe('getDomain', () => {
    test('debe extraer dominio correctamente', () => {
      expect(URLValidator.getDomain('https://example.com/path')).toBe('example.com');
      expect(URLValidator.getDomain('https://sub.example.com')).toBe('sub.example.com');
    });

    test('debe retornar null para URL inválida', () => {
      expect(URLValidator.getDomain('not-a-url')).toBe(null);
    });
  });
});

