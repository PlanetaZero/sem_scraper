/**
 * REGISTRO CENTRAL DE PATRONES WEB
 * Define los principales patrones web y sus características
 * Fácilmente extensible
 */

const patterns = {
  /**
   * HTML Clásico: Páginas estáticas sin JavaScript intensivo
   */
  html_clasico: {
    id: 'html_clasico',
    name: 'HTML Clásico',
    description: 'Páginas estáticas tradicionales sin JavaScript intensivo',
    signals: {
      // Señales de detección
      lowJS: true, // Poco JavaScript
      staticContent: true, // Contenido estático
      directHTML: true, // HTML directo disponible
      noFramework: true // Sin frameworks modernos
    },
    risks: ['poco_contenido', 'estructura_simple'],
    recommendedStrategy: 'fetch',
    fallbackStrategy: 'browser',
    confidence: 0.8
  },

  /**
   * CMS: Sistemas de gestión de contenido (WordPress, Drupal, etc.)
   */
  cms: {
    id: 'cms',
    name: 'CMS',
    description: 'Sistema de gestión de contenido (WordPress, Drupal, Joomla, etc.)',
    signals: {
      metaGenerator: true, // Meta generator tag
      wpContent: true, // wp-content, wp-includes
      cmsClasses: true, // Clases CSS típicas de CMS
      structuredContent: true // Contenido estructurado
    },
    risks: ['navegacion_compleja', 'widgets_dinamicos'],
    recommendedStrategy: 'browser',
    fallbackStrategy: 'interactive',
    confidence: 0.7
  },

  /**
   * SPA: Single Page Application (React, Vue, Angular)
   */
  spa: {
    id: 'spa',
    name: 'SPA (Single Page Application)',
    description: 'Aplicación de una sola página con JavaScript intensivo',
    signals: {
      minimalHTML: true, // HTML mínimo inicial
      heavyJS: true, // Mucho JavaScript
      frameworkDetected: true, // Framework detectado
      clientRouting: true, // Enrutamiento del lado del cliente
      dynamicContent: true // Contenido dinámico
    },
    risks: ['carga_lenta', 'contenido_dinamico', 'lazy_loading'],
    recommendedStrategy: 'browser',
    fallbackStrategy: 'interactive',
    confidence: 0.9
  },

  /**
   * SSR Híbrido: Server-Side Rendering con hidratación (Next.js, Nuxt, etc.)
   */
  ssr_hibrido: {
    id: 'ssr_hibrido',
    name: 'SSR Híbrido',
    description: 'Server-Side Rendering con hidratación del lado del cliente',
    signals: {
      initialHTML: true, // HTML inicial presente
      hydrationScripts: true, // Scripts de hidratación
      frameworkDetected: true,
      mixedRendering: true // Renderizado mixto
    },
    risks: ['hidratacion_incompleta', 'contenido_parcial'],
    recommendedStrategy: 'browser',
    fallbackStrategy: 'interactive',
    confidence: 0.8
  },

  /**
   * SSG: Static Site Generation (Gatsby, Hugo, Jekyll, etc.)
   */
  ssg: {
    id: 'ssg',
    name: 'SSG (Static Site Generation)',
    description: 'Generación de sitios estáticos',
    signals: {
      staticHTML: true, // HTML estático completo
      prebuiltAssets: true, // Assets preconstruidos
      noServerLogic: true, // Sin lógica de servidor
      fastLoad: true // Carga rápida
    },
    risks: ['pocos_riesgos'],
    recommendedStrategy: 'fetch',
    fallbackStrategy: 'browser',
    confidence: 0.9
  },

  /**
   * Documentación con Índice: Páginas de documentación con estructura índice → contenido
   */
  documentacion_indice: {
    id: 'documentacion_indice',
    name: 'Documentación con Índice',
    description: 'Sitio de documentación con estructura de índice y páginas de contenido',
    signals: {
      indexPage: true, // Página índice detectada
      manyInternalLinks: true, // Muchos enlaces internos
      structuredNavigation: true, // Navegación estructurada
      contentPages: true // Páginas de contenido relacionadas
    },
    risks: ['profundidad_recursiva', 'enlaces_rotos'],
    recommendedStrategy: 'recursive_with_list',
    fallbackStrategy: 'browser',
    confidence: 0.8
  },

  /**
   * Lazy Scroll: Contenido que se carga al hacer scroll
   */
  lazy_scroll: {
    id: 'lazy_scroll',
    name: 'Lazy Scroll',
    description: 'Contenido que se carga dinámicamente al hacer scroll',
    signals: {
      infiniteScroll: true, // Scroll infinito
      lazyLoad: true, // Lazy loading
      dynamicHeight: true, // Altura dinámica
      scrollTriggers: true // Triggers de scroll
    },
    risks: ['contenido_incompleto', 'timeout'],
    recommendedStrategy: 'interactive',
    fallbackStrategy: 'browser',
    confidence: 0.7
  },

  /**
   * Shadow DOM: Uso de Shadow DOM para encapsulación
   */
  shadow_dom: {
    id: 'shadow_dom',
    name: 'Shadow DOM',
    description: 'Uso de Shadow DOM para encapsulación de componentes',
    signals: {
      shadowRoot: true, // Shadow roots presentes
      webComponents: true, // Web Components
      customElements: true // Custom elements
    },
    risks: ['acceso_limitado', 'extraccion_compleja'],
    recommendedStrategy: 'browser',
    fallbackStrategy: 'interactive',
    confidence: 0.8
  },

  /**
   * Iframe Content: Contenido principal en iframes
   */
  iframe_content: {
    id: 'iframe_content',
    name: 'Contenido en Iframes',
    description: 'Contenido principal cargado en iframes',
    signals: {
      mainIframe: true, // Iframe principal
      crossOrigin: false, // Mismo origen (accesible)
      iframeContent: true // Contenido en iframe
    },
    risks: ['cross_origin', 'acceso_limitado'],
    recommendedStrategy: 'browser',
    fallbackStrategy: 'fetch',
    confidence: 0.7
  },

  /**
   * API Driven: Contenido cargado desde APIs
   */
  api_driven: {
    id: 'api_driven',
    name: 'API Driven',
    description: 'Contenido cargado dinámicamente desde APIs',
    signals: {
      fetchCalls: true, // Llamadas fetch/XHR
      apiEndpoints: true, // Endpoints de API
      jsonContent: true, // Contenido JSON
      dynamicLoading: true // Carga dinámica
    },
    risks: ['rate_limiting', 'autenticacion', 'contenido_dinamico'],
    recommendedStrategy: 'browser',
    fallbackStrategy: 'interactive',
    confidence: 0.8
  },

  /**
   * Documentos Enlazados: Sitio con muchos documentos (PDF, DOC, etc.)
   */
  documentos_enlazados: {
    id: 'documentos_enlazados',
    name: 'Documentos Enlazados',
    description: 'Sitio con muchos documentos enlazados (PDF, DOC, XLS, etc.)',
    signals: {
      documentLinks: true, // Enlaces a documentos
      metadataAvailable: true, // Metadatos disponibles
      documentTypes: true // Tipos de documento detectados
    },
    risks: ['descarga_masiva', 'tamaño_archivos'],
    recommendedStrategy: 'document_extraction',
    fallbackStrategy: 'browser',
    confidence: 0.7
  }
};

/**
 * Obtiene un patrón por ID
 */
function getPattern(patternId) {
  return patterns[patternId] || null;
}

/**
 * Obtiene todos los patrones
 */
function getAllPatterns() {
  return Object.values(patterns);
}

/**
 * Obtiene patrones por estrategia recomendada
 */
function getPatternsByStrategy(strategy) {
  return Object.values(patterns).filter(p => p.recommendedStrategy === strategy);
}

/**
 * Obtiene estrategia recomendada para un conjunto de patrones
 */
function getRecommendedStrategy(detectedPatterns) {
  if (!detectedPatterns || detectedPatterns.length === 0) {
    return 'browser'; // Fallback por defecto
  }

  // Priorizar patrones con mayor confianza
  const sortedPatterns = detectedPatterns
    .map(p => getPattern(p.pattern))
    .filter(p => p !== null)
    .sort((a, b) => (b.confidence || 0.5) - (a.confidence || 0.5));

  if (sortedPatterns.length === 0) {
    return 'browser';
  }

  // Retornar estrategia del patrón con mayor confianza
  return sortedPatterns[0].recommendedStrategy;
}

/**
 * Obtiene estrategia de fallback para un conjunto de patrones
 */
function getFallbackStrategy(detectedPatterns) {
  if (!detectedPatterns || detectedPatterns.length === 0) {
    return 'interactive';
  }

  const sortedPatterns = detectedPatterns
    .map(p => getPattern(p.pattern))
    .filter(p => p !== null)
    .sort((a, b) => (b.confidence || 0.5) - (a.confidence || 0.5));

  if (sortedPatterns.length === 0) {
    return 'interactive';
  }

  return sortedPatterns[0].fallbackStrategy;
}

module.exports = {
  patterns,
  getPattern,
  getAllPatterns,
  getPatternsByStrategy,
  getRecommendedStrategy,
  getFallbackStrategy
};

