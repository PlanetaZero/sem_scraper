/**
 * Tests básicos para UniversalScraper
 * Tests de inicialización, configuración y cleanup básicos
 * (Tests de scraping real requieren mocks más complejos)
 */

let UniversalScraper;

// Mock de dependencias pesadas
jest.mock('../strategyManager', () => {
  return jest.fn().mockImplementation(() => ({
    execute: jest.fn(),
    cleanup: jest.fn().mockResolvedValue(undefined)
  }));
});

jest.mock('../importList', () => {
  return jest.fn().mockImplementation((config) => ({
    config: config || { maxDepth: 2, sameDomain: true, visited: new Set() },
    pages: new Map(),
    fromJSON: jest.fn()
  }));
});

jest.mock('../listBuilder');
jest.mock('../extractor');

// Mock fs.promises
const mockFsMkdir = jest.fn().mockResolvedValue(undefined);
jest.mock('fs', () => ({
  promises: {
    mkdir: mockFsMkdir
  }
}));

// Mock de módulos adicionales que UniversalScraper requiere
jest.mock('../../ai/aiStrategy', () => {
  return jest.fn().mockImplementation(() => ({
    normalMode: jest.fn().mockResolvedValue({ success: true }),
    intelligentMode: jest.fn().mockResolvedValue({ success: true }),
    cleanup: jest.fn().mockResolvedValue(undefined)
  }));
});

jest.mock('../strategyResolver', () => {
  return jest.fn().mockImplementation(() => ({
    resolve: jest.fn()
  }));
});

jest.mock('../../features/projectManager', () => {
  return jest.fn().mockImplementation(() => ({}));
});

// Mock de otros módulos requeridos
jest.mock('../indexDetector', () => jest.fn());
jest.mock('../patternDetector', () => jest.fn());
jest.mock('../cleaners', () => jest.fn());
jest.mock('../../scraper/exporterPdf', () => jest.fn());
jest.mock('../../scraper/exporterMd', () => jest.fn());
jest.mock('../../exporters/html', () => jest.fn());
jest.mock('../../scraper/indexer', () => jest.fn());
jest.mock('../../features/autoScroll', () => jest.fn());
jest.mock('../../features/interactionHelper', () => jest.fn());
jest.mock('../../features/contentDetector', () => jest.fn());
jest.mock('../../features/semanticCleaner', () => jest.fn());
jest.mock('../../features/pageClassifier', () => jest.fn());
jest.mock('../../osint/osintManager', () => jest.fn());

// Importar después de declarar mocks
UniversalScraper = require('../UniversalScraper');

describe('UniversalScraper - Básicos', () => {
  let scraper;
  let mockOnProgress;
  let mockConfig;

  beforeEach(() => {
    mockOnProgress = jest.fn();
    mockConfig = {
      name: 'test-project',
      startUrl: 'https://example.com',
      mode: 'normal'
    };
    scraper = new UniversalScraper(mockConfig, mockOnProgress);
  });

  afterEach(async () => {
    if (scraper && typeof scraper.cleanup === 'function') {
      await scraper.cleanup();
    }
  });

  describe('constructor', () => {
    test('debe inicializar con configuración', () => {
      expect(scraper.config).toEqual(mockConfig);
      expect(scraper.onProgress).toBe(mockOnProgress);
      expect(scraper.mode).toBe('normal');
    });

    test('debe usar modo por defecto si no se especifica', () => {
      const defaultScraper = new UniversalScraper({}, mockOnProgress);
      expect(defaultScraper.mode).toBe('normal');
    });

    test('debe inicializar strategyManager', () => {
      expect(scraper.strategyManager).toBeDefined();
    });

    test('debe inicializar importList', () => {
      expect(scraper.importList).toBeDefined();
    });

    test('debe inicializar importList desde JSON si se proporciona', () => {
      const configWithList = {
        ...mockConfig,
        importList: {
          pages: new Map([['https://example.com', { status: 'pending' }]])
        }
      };
      const scraperWithList = new UniversalScraper(configWithList, mockOnProgress);
      expect(scraperWithList.importList).toBeDefined();
    });
  });

  describe('initialize', () => {
    test('debe crear directorio de salida', async () => {
      const fsPromises = require('fs').promises;
      const mkdirSpy = jest.spyOn(fsPromises, 'mkdir').mockResolvedValue(undefined);

      await scraper.initialize();

      expect(mkdirSpy).toHaveBeenCalled();
      mkdirSpy.mockRestore();
      expect(scraper.outputDir).toBeDefined();
      expect(scraper.outputDir).toContain('test-project');
    });

    test('debe usar nombre por defecto si no se proporciona', async () => {
      const defaultConfig = { startUrl: 'https://example.com' };
      const defaultScraper = new UniversalScraper(defaultConfig, mockOnProgress);
      
      await defaultScraper.initialize();

      expect(defaultScraper.outputDir).toContain('scraped-site');
    });

    test('debe llamar onProgress con mensaje de directorio creado', async () => {
      await scraper.initialize();

      expect(mockOnProgress).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'success',
          message: expect.stringContaining('Directorio creado')
        })
      );
    });

    test('debe generar timestamp único en outputDir', async () => {
      await scraper.initialize();
      const dir1 = scraper.outputDir;

      const scraper2 = new UniversalScraper(mockConfig, jest.fn());
      await scraper2.initialize();
      const dir2 = scraper2.outputDir;

      // Los directorios deben ser diferentes por timestamp
      expect(dir1).not.toBe(dir2);
    });
  });

  describe('configuración de modo', () => {
    test('debe aceptar modo intelligent', () => {
      const intelligentConfig = {
        ...mockConfig,
        mode: 'intelligent'
      };
      const intelligentScraper = new UniversalScraper(intelligentConfig, mockOnProgress);
      
      expect(intelligentScraper.mode).toBe('intelligent');
    });

    test('debe inicializar aiCoordinator en modo intelligent', () => {
      const intelligentConfig = {
        ...mockConfig,
        mode: 'intelligent'
      };
      const intelligentScraper = new UniversalScraper(intelligentConfig, mockOnProgress);
      
      expect(intelligentScraper.aiCoordinator).toBeDefined();
    });
  });

  describe('projectManager', () => {
    test('debe inicializar projectManager por defecto', () => {
      expect(scraper.projectManager).toBeDefined();
    });

    test('debe respetar enableProjectManager = false', () => {
      const configWithoutPM = {
        ...mockConfig,
        enableProjectManager: false
      };
      const scraperWithoutPM = new UniversalScraper(configWithoutPM, mockOnProgress);
      
      expect(scraperWithoutPM.projectManager).toBeNull();
    });
  });

  describe('configuración de importList', () => {
    test('debe usar maxDepth por defecto', () => {
      expect(scraper.importList.config.maxDepth).toBe(2);
    });

    test('debe respetar maxDepth personalizado', () => {
      const configWithDepth = {
        ...mockConfig,
        maxDepth: 5
      };
      const scraperWithDepth = new UniversalScraper(configWithDepth, mockOnProgress);
      
      expect(scraperWithDepth.importList.config.maxDepth).toBe(5);
    });

    test('debe usar sameDomain = true por defecto', () => {
      expect(scraper.importList.config.sameDomain).toBe(true);
    });

    test('debe respetar sameDomain = false', () => {
      const configCrossDomain = {
        ...mockConfig,
        sameDomain: false
      };
      const scraperCrossDomain = new UniversalScraper(configCrossDomain, mockOnProgress);
      
      expect(scraperCrossDomain.importList.config.sameDomain).toBe(false);
    });
  });
});

