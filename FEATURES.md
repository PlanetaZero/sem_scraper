# 🚀 Nuevas Funcionalidades

Este documento describe las nuevas funcionalidades añadidas al scraper de forma modular.

## 📋 Funcionalidades Añadidas

### 1. 🔄 Scraping Recursivo con Profundidad Configurable

**Módulo:** `backend/features/recursiveScraper.js`

Permite seguir enlaces automáticamente con límite de profundidad configurable.

**Configuración:**
```javascript
{
  recursive: {
    enabled: true,
    maxDepth: 2,        // Profundidad máxima (0 = solo URL inicial)
    maxPages: 50,       // Límite total de páginas
    sameDomainOnly: true, // Solo mismo dominio
    followPatterns: [/\/blog\//, /\/docs\//], // Patrones a seguir
    excludePatterns: [/\/admin\//, /\/private\//] // Patrones a excluir
  }
}
```

**Uso:**
- Se activa automáticamente si `recursive.enabled = true`
- Sigue enlaces del mismo dominio
- Respeta límites de profundidad y páginas

---

### 2. 📜 Scroll Automático para Lazy Loading

**Módulo:** `backend/features/autoScroll.js`

Hace scroll progresivo para cargar contenido lazy-load.

**Configuración:**
```javascript
{
  autoScroll: {
    delay: 500,        // Delay entre scrolls (ms)
    maxScrolls: 20,   // Máximo de scrolls
    waitAfterScroll: 1000 // Esperar después de cada scroll
  }
}
```

**Características:**
- Scroll progresivo hasta el final
- Detecta estabilidad del contenido
- Vuelve arriba al finalizar

---

### 3. 🖱️ Interacción Básica Automática

**Módulo:** `backend/features/interactionHelper.js`

Acepta cookies, cierra modales, expande elementos automáticamente.

**Configuración:**
```javascript
{
  autoInteractions: {
    acceptCookies: true,    // Aceptar cookies automáticamente
    closeModals: true,      // Cerrar modales/popups
    expandCollapsibles: true // Expandir acordeones
  }
}
```

**Características:**
- Detecta banners de cookies comunes
- Cierra modales y popups
- Expande elementos colapsables

---

### 4. 🎯 Detección de Contenido Principal

**Módulo:** `backend/features/contentDetector.js`

Identifica automáticamente el contenido principal de una página.

**Configuración:**
```javascript
{
  autoDetectContent: true // Activar detección automática
}
```

**Heurísticas:**
- Busca elementos semánticos (`<main>`, `<article>`)
- Encuentra el elemento con más texto
- Identifica contenedores con muchos párrafos

---

### 5. 🏷️ Clasificación de Páginas (IA Opcional)

**Módulo:** `backend/features/pageClassifier.js`

Clasifica páginas por tipo, categoría e importancia.

**Configuración:**
```javascript
{
  classifyPages: {
    useAI: false // true para usar IA, false para heurísticas
  }
}
```

**Tipos detectados:**
- `article`, `product`, `documentation`, `homepage`, `about`, `contact`
- Categorías: `blog`, `ecommerce`, `technical`, `info`, `general`
- Importancia: `high`, `medium`, `low`

---

### 6. 🧹 Limpieza Semántica Mejorada

**Módulo:** `backend/features/semanticCleaner.js`

Elimina ruido manteniendo estructura semántica.

**Configuración:**
```javascript
{
  semanticClean: {
    removeAds: true,        // Eliminar anuncios
    removeNavigation: false, // Mantener navegación
    removeComments: true,    // Eliminar comentarios
    removeScripts: true,     // Eliminar scripts
    removeSocial: true,      // Eliminar widgets sociales
    preserveSemantic: true   // Preservar estructura semántica
  }
}
```

**Características:**
- Elimina anuncios y widgets
- Preserva elementos semánticos importantes
- Mantiene estructura del contenido

---

### 7. 📁 Gestión de Proyectos e Histórico

**Módulo:** `backend/features/projectManager.js`

Gestiona proyectos con historial de ejecuciones.

**Configuración:**
```javascript
{
  enableProjectManager: true, // Activar gestor de proyectos
  name: "mi-proyecto"         // Nombre del proyecto
}
```

**Funcionalidades:**
- Registra cada ejecución
- Mantiene historial (últimas 50 ejecuciones)
- Estadísticas de proyectos
- Lista todos los proyectos

**API:**
```javascript
const projectManager = new ProjectManager();

// Registrar ejecución
await projectManager.recordRun('mi-proyecto', {
  totalPages: 10,
  outputDir: '/path/to/output',
  success: true
});

// Obtener historial
const history = await projectManager.getProjectHistory('mi-proyecto');

// Listar proyectos
const projects = await projectManager.listProjects();

// Estadísticas
const stats = await projectManager.getProjectStats('mi-proyecto');
```

---

## 🔧 Integración

Todas las funcionalidades están integradas en `UniversalScraper` y se activan mediante configuración.

**Ejemplo completo:**
```javascript
const config = {
  name: 'mi-proyecto',
  startUrl: 'https://ejemplo.com',
  mode: 'normal',
  
  // Scraping recursivo
  recursive: {
    enabled: true,
    maxDepth: 2,
    maxPages: 50
  },
  
  // Scroll automático
  autoScroll: {
    delay: 500,
    maxScrolls: 20
  },
  
  // Interacciones automáticas
  autoInteractions: {
    acceptCookies: true,
    closeModals: true,
    expandCollapsibles: true
  },
  
  // Detección de contenido
  autoDetectContent: true,
  
  // Clasificación
  classifyPages: {
    useAI: false
  },
  
  // Limpieza semántica
  semanticClean: {
    removeAds: true,
    removeComments: true,
    preserveSemantic: true
  },
  
  // Gestión de proyectos
  enableProjectManager: true
};

const scraper = new UniversalScraper(config, onProgress);
await scraper.run();
```

---

## ✅ Compatibilidad

- ✅ Compatible con HTML clásico
- ✅ Compatible con SPAs modernas
- ✅ Mantiene modo normal e inteligente
- ✅ No rompe funcionalidades existentes
- ✅ Modular: cada función es independiente

---

## 📝 Notas

- Todas las funcionalidades son **opcionales** y se activan mediante configuración
- El código base permanece **intacto**
- Las nuevas funciones se ejecutan en el orden correcto del flujo
- Compatible con el sistema de estrategias existente

