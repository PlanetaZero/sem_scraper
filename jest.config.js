/**
 * Configuración de Jest para testing
 */

module.exports = {
  testEnvironment: 'node',
  
  // Directorios de tests
  roots: ['<rootDir>/backend'],
  
  // Patrones de archivos de test
  testMatch: [
    '**/__tests__/**/*.test.js',
    '**/?(*.)+(spec|test).js'
  ],
  
  // Archivos a incluir en coverage
  collectCoverageFrom: [
    'backend/**/*.js',
    '!backend/server.js',
    '!backend/**/*.test.js',
    '!backend/**/__tests__/**',
    '!backend/**/node_modules/**'
  ],
  
  // Umbrales de coverage (objetivo para módulos críticos)
  coverageThreshold: {
    global: {
      branches: 30, // Empezar con 30%, aumentar gradualmente
      functions: 30,
      lines: 30,
      statements: 30
    },
    // Umbrales más altos para módulos críticos de seguridad
    './backend/utils/security.js': {
      branches: 70,
      functions: 70,
      lines: 70,
      statements: 70
    },
    './backend/utils/urlValidator.js': {
      branches: 70,
      functions: 70,
      lines: 70,
      statements: 70
    },
    './backend/utils/regexValidator.js': {
      branches: 70,
      functions: 70,
      lines: 70,
      statements: 70
    },
    './backend/utils/pathSanitizer.js': {
      branches: 70,
      functions: 70,
      lines: 70,
      statements: 70
    }
  },
  
  // Coverage reporters
  coverageReporters: ['text', 'lcov', 'html'],
  
  // Módulos que necesitan transformación (si usamos TypeScript en el futuro)
  transform: {},
  
  // Timeout para tests (importante para scraping)
  testTimeout: 30000,
  
  // Setup files (ejecutar antes de todos los tests)
  setupFilesAfterEnv: [],
  
  // Ignorar node_modules
  testPathIgnorePatterns: ['/node_modules/'],
  
  // Variables de entorno para tests
  testEnvironmentOptions: {
    NODE_ENV: 'test'
  }
};

