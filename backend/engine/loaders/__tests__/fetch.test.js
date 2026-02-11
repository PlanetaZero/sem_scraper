/**
 * Tests para FetchLoader
 * Verifica que el loader usa fetch nativo correctamente
 */

const FetchLoader = require('../fetch');

describe('FetchLoader', () => {
  let loader;
  let progressLog;

  beforeEach(() => {
    progressLog = [];
    loader = new FetchLoader((progress) => {
      progressLog.push(progress);
    });
  });

  describe('Constructor', () => {
    it('debería crear una instancia sin onProgress', () => {
      expect(() => new FetchLoader()).not.toThrow();
    });

    it('debería crear una instancia con onProgress', () => {
      const callback = jest.fn();
      const instance = new FetchLoader(callback);
      expect(instance).toBeInstanceOf(FetchLoader);
    });

    it('debería lanzar error si fetch no está disponible', () => {
      // Guardar fetch original
      const originalFetch = global.fetch;
      delete global.fetch;

      expect(() => new FetchLoader()).toThrow('fetch no está disponible');

      // Restaurar fetch
      global.fetch = originalFetch;
    });
  });

  describe('load()', () => {
    it('debería cargar HTML de una URL válida', async () => {
      // Mock de fetch
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        text: async () => '<html><body>Test</body></html>'
      });

      const html = await loader.load('https://example.com');

      expect(html).toBe('<html><body>Test</body></html>');
      expect(global.fetch).toHaveBeenCalledWith(
        'https://example.com',
        expect.objectContaining({
          headers: expect.objectContaining({
            'User-Agent': expect.any(String)
          }),
          signal: expect.any(AbortSignal)
        })
      );
    });

    it('debería manejar errores HTTP', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 404
      });

      await expect(loader.load('https://example.com/not-found')).rejects.toThrow('HTTP 404');
    });

    it('debería manejar timeouts', async () => {
      const controller = new AbortController();
      global.fetch = jest.fn().mockImplementation((url, options) => {
        // Simular timeout
        setTimeout(() => {
          controller.abort();
        }, 100);
        return Promise.reject(new Error('AbortError'));
      });

      // Mock AbortController
      jest.spyOn(global, 'AbortController').mockImplementation(() => controller);

      await expect(loader.load('https://example.com')).rejects.toThrow();
    });

    it('debería registrar progreso', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        text: async () => '<html>Test</html>'
      });

      await loader.load('https://example.com');

      expect(progressLog.length).toBeGreaterThan(0);
      expect(progressLog[0]).toHaveProperty('type');
      expect(progressLog[0]).toHaveProperty('message');
    });
  });

  describe('isSuitable()', () => {
    it('debería retornar false para contenido vacío', async () => {
      expect(await FetchLoader.isSuitable('')).toBe(false);
      expect(await FetchLoader.isSuitable(null)).toBe(false);
      expect(await FetchLoader.isSuitable(undefined)).toBe(false);
    });

    it('debería retornar true para contenido con suficiente HTML', async () => {
      const html = '<html><body>' + 'x'.repeat(2000) + '</body></html>';
      expect(await FetchLoader.isSuitable(html)).toBe(true);
    });

    it('debería retornar true para contenido con scripts y suficiente tamaño', async () => {
      // Necesita más de 1000 caracteres para retornar true
      const html = '<html><head><script>console.log("test");</script></head><body>' + 'x'.repeat(1000) + '</body></html>';
      expect(await FetchLoader.isSuitable(html)).toBe(true);
    });

    it('debería retornar false para contenido pequeño incluso con scripts', async () => {
      // Menos de 1000 caracteres retorna false
      const html = '<html><head><script>console.log("test");</script></head><body>Content</body></html>';
      expect(await FetchLoader.isSuitable(html)).toBe(false);
    });
  });
});

