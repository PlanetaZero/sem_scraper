/**
 * Tests para RegexValidator
 * Módulo crítico de validación de regex (previene ReDoS)
 */

const RegexValidator = require('../regexValidator');

describe('RegexValidator', () => {
  describe('validate', () => {
    test('debe validar un patrón regex seguro', () => {
      const result = RegexValidator.validate('test');
      expect(result.valid).toBe(true);
      expect(result.pattern).toBeInstanceOf(RegExp);
      expect(result.error).toBeUndefined();
    });

    test('debe rechazar patrón peligroso (ReDoS)', () => {
      const result = RegexValidator.validate('(a+)+');
      expect(result.valid).toBe(false);
      expect(result.error).toContain('peligroso');
    });

    test('debe rechazar patrón demasiado largo', () => {
      const longPattern = 'a'.repeat(150);
      const result = RegexValidator.validate(longPattern, { maxLength: 100 });
      expect(result.valid).toBe(false);
      expect(result.error).toContain('demasiado largo');
    });

    test('debe rechazar patrón con demasiados grupos', () => {
      const patternWithManyGroups = '(a)(b)(c)(d)(e)(f)';
      const result = RegexValidator.validate(patternWithManyGroups, { maxGroups: 5 });
      expect(result.valid).toBe(false);
      expect(result.error).toContain('grupos de captura');
    });

    test('debe rechazar patrón vacío', () => {
      const result = RegexValidator.validate('');
      expect(result.valid).toBe(false);
      // El error puede ser "vacío" o "debe ser string" dependiendo de la validación
      expect(result.error).toBeTruthy();
      expect(typeof result.error).toBe('string');
    });

    test('debe rechazar patrón null o undefined', () => {
      expect(RegexValidator.validate(null).valid).toBe(false);
      expect(RegexValidator.validate(undefined).valid).toBe(false);
    });

    test('debe rechazar patrón con sintaxis inválida', () => {
      const result = RegexValidator.validate('[unclosed');
      expect(result.valid).toBe(false);
      expect(result.error).toContain('Sintaxis regex inválida');
    });
  });

  describe('createSafeRegex', () => {
    test('debe crear regex seguro', () => {
      const regex = RegexValidator.createSafeRegex('test');
      expect(regex).toBeInstanceOf(RegExp);
      expect(regex.test('test')).toBe(true);
    });

    test('debe lanzar error para patrón peligroso', () => {
      expect(() => {
        RegexValidator.createSafeRegex('(a+)+');
      }).toThrow();
    });
  });

  describe('validateBatch', () => {
    test('debe validar múltiples patrones', () => {
      const patterns = ['test', 'demo', 'example'];
      const result = RegexValidator.validateBatch(patterns);
      expect(result.valid.length).toBe(3);
      expect(result.invalid.length).toBe(0);
    });

    test('debe detectar patrones inválidos en lote', () => {
      const patterns = ['test', '(a+)+', 'demo'];
      const result = RegexValidator.validateBatch(patterns);
      expect(result.valid.length).toBe(2);
      expect(result.invalid.length).toBe(1);
      expect(result.invalid[0].error).toContain('peligroso');
    });
  });

  describe('escape', () => {
    test('debe escapar caracteres especiales', () => {
      const escaped = RegexValidator.escape('test.com');
      expect(escaped).toBe('test\\.com');
    });

    test('debe escapar múltiples caracteres especiales', () => {
      const escaped = RegexValidator.escape('test.com/page?query=value');
      expect(escaped).toContain('\\?');
      expect(escaped).toContain('\\.');
      // Nota: "=" y "/" no son caracteres especiales que necesiten escape en regex
      // Solo se escapan: . * + ? ^ $ { } ( ) | [ ] \
      // Verificamos que se escaparon los caracteres especiales correctos
      expect(escaped).toContain('test');
      expect(escaped).toContain('query');
      expect(escaped).toContain('value');
    });
  });
});

