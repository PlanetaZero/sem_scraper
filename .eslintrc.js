/**
 * Configuración de ESLint para el proyecto
 * Modo incremental: permite JavaScript mientras migramos a TypeScript
 */

module.exports = {
  env: {
    node: true,
    es2022: true,
    jest: true
  },
  extends: [
    'eslint:recommended'
  ],
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'script' // CommonJS por ahora
  },
  rules: {
    // Errores comunes
    'no-console': 'off', // Permitir console.log por ahora (logging)
    'no-unused-vars': ['warn', { 
      argsIgnorePattern: '^_',
      varsIgnorePattern: '^_'
    }],
    'no-undef': 'error',
    
    // Mejores prácticas
    'eqeqeq': ['error', 'always'],
    'curly': ['error', 'all'],
    'no-eval': 'error',
    'no-implied-eval': 'error',
    'no-new-func': 'error',
    
    // Estilo (se manejará con Prettier)
    'indent': 'off',
    'quotes': 'off',
    'semi': 'off',
    'comma-dangle': 'off'
  },
  ignorePatterns: [
    'node_modules/',
    'dist/',
    'coverage/',
    'output/',
    'logs/',
    '*.config.js'
  ]
};


