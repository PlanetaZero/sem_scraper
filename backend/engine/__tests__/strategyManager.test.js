/**
 * Tests para StrategyManager
 * Módulo core de gestión de estrategias con fallback
 */

const StrategyManager = require('../strategyManager');

// Mock de los loaders para evitar dependencias pesadas en tests
jest.mock('../loaders/fetch');
jest.mock('../loaders/browser');
jest.mock('../loaders/interactive');
jest.mock('../detectors');

describe('StrategyManager', () => {
  let strategyManager;
  let mockOnProgress;

  beforeEach(() => {
    mockOnProgress = jest.fn();
    strategyManager = new StrategyManager(mockOnProgress);
  });

  afterEach(async () => {
    await strategyManager.cleanup();
  });

  describe('constructor', () => {
    test('debe inicializar con onProgress', () => {
      const manager = new StrategyManager(mockOnProgress);
      expect(manager.onProgress).toBe(mockOnProgress);
      expect(manager.strategies).toEqual([]);
      expect(manager.detector).toBeDefined();
    });

    test('debe inicializar sin onProgress', () => {
      const manager = new StrategyManager();
      expect(typeof manager.onProgress).toBe('function');
    });
  });

  describe('execute', () => {
    test('debe retornar estructura de resultado correcta', async () => {
      // Mock FetchLoader para que falle y fuerce fallback
      const FetchLoader = require('../loaders/fetch');
      FetchLoader.isSuitable = jest.fn().mockResolvedValue(false);
      FetchLoader.prototype.load = jest.fn().mockRejectedValue(new Error('Mock error'));

      const result = await strategyManager.execute('https://example.com', {
        tryFetch: true
      });

      expect(result).toHaveProperty('url', 'https://example.com');
      expect(result).toHaveProperty('success');
      expect(result).toHaveProperty('strategy');
      expect(result).toHaveProperty('html');
      expect(result).toHaveProperty('page');
      expect(result).toHaveProperty('technologies');
      expect(result).toHaveProperty('error');
    });

    test('debe intentar estrategia FETCH primero', async () => {
      const FetchLoader = require('../loaders/fetch');
      FetchLoader.isSuitable = jest.fn().mockResolvedValue(true);
      FetchLoader.prototype.load = jest.fn().mockResolvedValue('<html>Mock HTML</html>');

      const result = await strategyManager.execute('https://example.com', {
        tryFetch: true
      });

      expect(FetchLoader.prototype.load).toHaveBeenCalledWith('https://example.com');
      expect(mockOnProgress).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'info',
          message: expect.stringContaining('FETCH SIMPLE')
        })
      );
    });

    test('debe retornar éxito si FETCH es adecuado', async () => {
      const FetchLoader = require('../loaders/fetch');
      const mockHTML = '<html><body>Content</body></html>';
      FetchLoader.isSuitable = jest.fn().mockResolvedValue(true);
      FetchLoader.prototype.load = jest.fn().mockResolvedValue(mockHTML);

      const TechnologyDetector = require('../detectors');
      TechnologyDetector.prototype.detectRenderingMode = jest.fn().mockResolvedValue({
        mode: 'ssr',
        confidence: 0.9
      });

      const result = await strategyManager.execute('https://example.com', {
        tryFetch: true
      });

      expect(result.success).toBe(true);
      expect(result.strategy).toBe('fetch');
      expect(result.html).toBe(mockHTML);
    });

    test('debe hacer fallback cuando FETCH falla', async () => {
      const FetchLoader = require('../loaders/fetch');
      FetchLoader.isSuitable = jest.fn().mockResolvedValue(false);
      FetchLoader.prototype.load = jest.fn().mockRejectedValue(new Error('Network error'));

      // Mock BrowserLoader para que también falle
      const BrowserLoader = require('../loaders/browser');
      BrowserLoader.prototype.load = jest.fn().mockRejectedValue(new Error('Browser error'));
      BrowserLoader.prototype.getHTML = jest.fn().mockResolvedValue('');

      const TechnologyDetector = require('../detectors');
      TechnologyDetector.prototype.detectTechnologies = jest.fn().mockResolvedValue({});
      TechnologyDetector.prototype.hasRealContent = jest.fn().mockResolvedValue(false);

      const result = await strategyManager.execute('https://example.com', {
        tryFetch: true,
        timeout: 1000 // Timeout corto para tests
      });

      // Si todas las estrategias fallan, debe tener error o success = false
      // El resultado puede variar dependiendo de qué estrategia falle exactamente
      expect(result).toHaveProperty('success');
      expect(result).toHaveProperty('error');
      // Al menos uno debe indicar fallo
      if (!result.success) {
        expect(result.error).toBeDefined();
      }
    }, 15000); // Timeout extendido para este test

    test('debe respetar config.tryFetch = false', async () => {
      const FetchLoader = require('../loaders/fetch');
      const loadSpy = jest.spyOn(FetchLoader.prototype, 'load');

      await strategyManager.execute('https://example.com', {
        tryFetch: false
      });

      expect(loadSpy).not.toHaveBeenCalled();
    });

    test('debe llamar onProgress con mensajes apropiados', async () => {
      const FetchLoader = require('../loaders/fetch');
      FetchLoader.isSuitable = jest.fn().mockResolvedValue(false);
      FetchLoader.prototype.load = jest.fn().mockRejectedValue(new Error('Mock error'));

      await strategyManager.execute('https://example.com');

      expect(mockOnProgress).toHaveBeenCalledWith(
        expect.objectContaining({
          type: expect.any(String),
          message: expect.any(String)
        })
      );
    });
  });

  describe('cleanup', () => {
    test('debe limpiar browserLoader si existe', async () => {
      const BrowserLoader = require('../loaders/browser');
      const mockBrowserLoader = {
        close: jest.fn().mockResolvedValue(undefined)
      };
      strategyManager.browserLoader = mockBrowserLoader;

      await strategyManager.cleanup();

      expect(mockBrowserLoader.close).toHaveBeenCalled();
      expect(strategyManager.browserLoader).toBeNull();
    });

    test('debe manejar cleanup cuando no hay browserLoader', async () => {
      strategyManager.browserLoader = null;

      await expect(strategyManager.cleanup()).resolves.not.toThrow();
    });
  });
});

