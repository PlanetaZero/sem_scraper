# 🌐 Plataforma Completa de Scraping y OSINT

**Plataforma universal** que combina:
- 🔧 Scraper universal (cualquier web, cualquier tecnología)
- 🤖 Modo inteligente asistido por IA
- 🔍 Análisis OSINT tipo FOCA
- 📦 Exportación completa (HTML, Markdown, PDF)
- 🎯 Base para IA local o asistida

## 🏗️ Arquitectura

```
/platform
 ├── backend
 │   ├── engine/              # Motor de estrategias
 │   │   ├── strategyManager.js
 │   │   ├── detectors.js
 │   │   ├── loaders/         # Fetch, Browser, Interactive
 │   │   ├── extractor.js
 │   │   └── UniversalScraper.js
 │   ├── exporters/          # HTML, Markdown, PDF
 │   ├── osint/              # Módulo OSINT (FOCA-style)
 │   │   ├── documentFinder.js
 │   │   ├── metadataExtractor.js
 │   │   ├── fingerprint.js
 │   │   └── osintManager.js
 │   ├── ai/                 # Asistente IA
 │   │   ├── aiAdvisor.js
 │   │   └── aiStrategy.js
 │   ├── features/           # Funcionalidades extendidas
 │   │   ├── recursiveScraper.js
 │   │   ├── autoScroll.js
 │   │   ├── interactionHelper.js
 │   │   ├── contentDetector.js
 │   │   ├── pageClassifier.js
 │   │   ├── semanticCleaner.js
 │   │   └── projectManager.js
 │   ├── server.js
 │   └── routes/
 ├── frontend/               # Web UI
 └── output/                 # Resultados
```

## 🎯 Funcionalidades Principales

### 1. Scraper Universal

**Motor de estrategias con fallback automático:**
1. **FETCH SIMPLE** - HTML estático/SSR
2. **HEADLESS BROWSER** - SPAs (Playwright)
3. **INTERACCIÓN SIMULADA** - Scroll, clicks, expansión
4. **ESPERA EXTENDIDA** - Último recurso

**Características:**
- ✅ Detecta tecnología automáticamente
- ✅ Se adapta sin romperse
- ✅ Maneja Shadow DOM, iframes
- ✅ Limpieza semántica

### 2. Dos Modos de Funcionamiento

#### 🔧 Modo Normal
- Control manual total
- Sin IA
- Reproducible y determinista
- Ideal para offline

#### 🤖 Modo Inteligente
- Solo introduces URL
- IA analiza y recomienda
- Aplicación automática
- Requiere token OpenAI (opcional)

### 3. Módulo OSINT (FOCA-style)

**Funcionalidades:**
- 🔍 **Búsqueda de documentos**: PDF, DOC, XLS, PPT, SVG, etc.
- 📋 **Extracción de metadatos**: Autor, software, fechas, rutas
- 🎯 **Fingerprinting**: Tecnologías, software recurrente, patrones
- 🔗 **Correlaciones**: Autores ↔ documentos ↔ software

**Uso pasivo (OSINT):**
- Solo información pública
- Sin explotación activa
- Sin ataques

### 4. Funcionalidades Extendidas

- **Scraping recursivo** con profundidad configurable
- **Scroll automático** para lazy loading
- **Interacciones básicas** (cookies, modales, expansión)
- **Detección de contenido** principal mejorada
- **Clasificación de páginas** (IA opcional)
- **Limpieza semántica** mejorada
- **Gestión de proyectos** e histórico

### 5. Exportación Completa

Para cada página:
- **HTML limpio** (.html) - Fuente de verdad
- **Markdown** estructurado (.md)
- **PDF** renderizado (A4)
- **index.json** con metadatos completos
- **osint-report.json** (si OSINT activado)

## 🚀 Uso

### Desde Frontend Web

1. Abre `http://localhost:3001`
2. Configura:
   - Nombre del proyecto
   - URL inicial
   - Modo (Normal / Inteligente)
   - Análisis OSINT (opcional)
   - Formatos de salida
3. Inicia scraping
4. Descarga resultados (ZIP)

### Desde API

```javascript
POST /api/scrape/start
{
  "name": "mi-proyecto",
  "startUrl": "https://ejemplo.com",
  "mode": "normal",  // o "intelligent"
  "osint": {
    "enabled": true
  },
  "output": {
    "formats": ["html", "markdown", "pdf"]
  }
}
```

### Configuración Completa

```javascript
{
  "name": "proyecto-osint",
  "startUrl": "https://ejemplo.com",
  "mode": "intelligent",  // Modo inteligente
  
  // Scraping recursivo
  "recursive": {
    "enabled": true,
    "maxDepth": 2,
    "maxPages": 50
  },
  
  // Scroll automático
  "autoScroll": {
    "delay": 500,
    "maxScrolls": 20
  },
  
  // Interacciones
  "autoInteractions": {
    "acceptCookies": true,
    "closeModals": true
  },
  
  // OSINT
  "osint": {
    "enabled": true
  },
  
  // Exportación
  "output": {
    "formats": ["html", "markdown", "pdf"]
  }
}
```

## 📊 Estructura de Salida

```
output/
 └── proyecto/
     └── timestamp/
         ├── html/
         │   └── page.html
         ├── md/
         │   ├── page.md
         │   └── INDICE.md
         ├── pdfs/
         │   └── page.pdf
         ├── osint/              # Si OSINT activado
         │   ├── osint-report.json
         │   ├── fingerprint.json
         │   ├── fingerprint.csv
         │   ├── documents.json
         │   ├── metadata.json
         │   └── documents/
         │       ├── doc1.pdf
         │       └── doc2.docx
         └── index.json
```

## 🔒 Seguridad y Ética

- ⚠️ **Aviso legal**: Uso personal / auditoría autorizada
- 🔐 **Token IA**: Solo en backend, nunca expuesto
- 🛡️ **OSINT pasivo**: Sin explotación activa
- 📝 **Logs anonimizados**: URLs no se envían completas
- ✅ **Validación**: Nunca marcar éxito sin contenido

## 🎯 Casos de Uso

1. **Scraping de documentación** técnica
2. **Captura de conocimiento** para IA local
3. **Análisis OSINT** de organizaciones
4. **Auditoría de seguridad** pasiva
5. **Backup de contenido** web
6. **Extracción de metadatos** de documentos

## 📚 Documentación

- `README.md` - Guía principal
- `FEATURES.md` - Funcionalidades extendidas
- `OSINT.md` - Módulo OSINT
- `MODOS_USO.md` - Modos normal e inteligente

## ✅ Estado

- ✅ Core scraping estable
- ✅ Modo normal e inteligente
- ✅ Módulo OSINT completo
- ✅ Frontend funcional
- ✅ Exportación completa
- ✅ Pruebas reales pasadas

**La plataforma está lista para uso en producción.**

