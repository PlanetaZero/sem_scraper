# 🌐 Plataforma Universal de Captura Web

**Plataforma universal de scraping** que funciona con **cualquier tipo de web**, independientemente de tecnología, framework o arquitectura. 

**DOS MODOS DE FUNCIONAMIENTO:**
- 🔧 **Modo Normal**: Control manual total
- 🤖 **Modo Inteligente**: Asistido por IA para análisis y recomendaciones automáticas

**MÓDULO OSINT (FOCA-style):**
- 🔍 Búsqueda de documentos (PDF, DOC, XLS, PPT, etc.)
- 📋 Extracción de metadatos
- 🎯 Fingerprinting de organización
- 🔗 Correlaciones y análisis pasivo

Diseñada como herramienta profesional reutilizable y plataforma OSINT.

## 🎯 Características Principales

### ✅ Motor de Estrategias Universal
- **4 Estrategias con fallback automático**:
  1. **FETCH SIMPLE**: Para HTML estático/SSR (más rápido)
  2. **HEADLESS BROWSER**: Para SPAs y contenido dinámico
  3. **INTERACCIÓN SIMULADA**: Scroll, clicks, expansión de menús
  4. **ESPERA EXTENDIDA**: Último recurso para contenido lento
- **Detección automática**: Identifica tecnología y modo de renderizado
- **Adaptación inteligente**: Cambia de estrategia sin romperse

### ✅ Detección Inteligente
- **Tecnologías**: React, Vue, Angular, Next.js, Nuxt
- **Modo de renderizado**: Static, SSR, SPA, Hybrid
- **Características**: Shadow DOM, iframes, infinite scroll
- **Estabilidad**: Verifica que el contenido ya no cambia

### ✅ Core Robusto
- **SafeLoader**: Carga segura con reintentos automáticos
- **Manejo de frames desprendidos**: Detección y recuperación automática
- **Esperas inteligentes**: No usa waitForSelector frágil
- **RouteDiscoverer**: Descubrimiento de rutas internas
- **ContentExtractor**: Extracción robusta con limpieza automática

### ✅ Exportación Completa
- **HTML limpio**: Fuente de verdad, siempre generado
- **Markdown estructurado**: Preserva idioma original, estructura clara
- **PDF renderizado**: Cuando se necesita navegador
- **Índice JSON**: Metadatos completos con estrategia usada y tecnologías detectadas
- **Estructura organizada**: `/output/<project>/<timestamp>/html/`, `/md/`, `/pdfs/`, `index.json`

### ✅ Frontend Web (FASE 3)
- **Interfaz completa**: Configuración visual sin tocar código
- **Vista previa**: Preview de webs antes de scrapear
- **Progreso en tiempo real**: Logs detallados del proceso
- **Descarga ZIP**: Descarga automática de todos los resultados

### ✅ Productización (FASE 4)
- **Whitelist de dominios**: Control de URLs permitidas
- **Límite de concurrencia**: Un scraping activo a la vez
- **Validación de seguridad**: Verificación de configuraciones
- **Manejo de errores**: Sin crashes, recuperación automática

## 📦 Instalación

```bash
# Instalar dependencias
npm install

# Iniciar servidor
npm start
```

El servidor se inicia en **http://localhost:3001**

## 🚀 Uso Rápido

### Desde el Navegador (Recomendado)

1. Abre **http://localhost:3001**
2. **Selecciona modo:**
   - 🔧 **Modo Normal**: Define todo manualmente
   - 🤖 **Modo Inteligente**: Solo introduce URL, la IA analiza y recomienda
3. Configura según el modo:
   - **Modo Normal**: Define estrategia, espera, formatos
   - **Modo Inteligente**: Solo URL, la IA hace el resto
4. Haz clic en "Vista Previa" (opcional)
5. Inicia el scraping
6. Descarga el ZIP cuando termine

### Configurar IA (Modo Inteligente)

Crea archivo `.env`:
```bash
OPENAI_API_KEY=sk-tu-token-aqui
```

Verifica estado:
```bash
GET http://localhost:3001/api/ai/status
```

### Desde CLI (Legacy)

```bash
node scraper.js config/sem.json
```

## 📁 Estructura del Proyecto

```
/scraper-app
 ├── backend/
 │   ├── server.js              # Servidor Express
 │   ├── engine/                # 🌐 MOTOR UNIVERSAL
 │   │   ├── strategyManager.js # Motor de estrategias
 │   │   ├── detectors.js       # Detección inteligente
 │   │   ├── extractor.js      # Extracción universal
 │   │   ├── cleaners.js        # Limpieza de contenido
 │   │   ├── UniversalScraper.js # Scraper universal
 │   │   └── loaders/
 │   │       ├── fetch.js       # Estrategia 1: Fetch simple
 │   │       ├── browser.js     # Estrategia 2: Navegador
 │   │       └── interactive.js # Estrategia 3: Interacción
 │   ├── scraper/               # Scraper clásico (legacy)
 │   │   ├── browser.js
 │   │   ├── loader.js
 │   │   └── ...
 │   ├── exporters/
 │   │   └── html.js            # Exportador HTML limpio
 │   ├── routes/
 │   │   └── scrape.js          # API REST
 │   └── utils/
 │       └── security.js         # Seguridad y validación
 ├── frontend/
 │   └── public/
 │       ├── index.html         # Interfaz web
 │       ├── app.js             # Lógica frontend
 │       └── styles.css         # Estilos
 ├── output/                    # Resultados organizados
 │   └── <project>/
 │       └── <timestamp>/
 │           ├── html/          # HTML limpio (fuente de verdad)
 │           ├── md/           # Markdown + INDICE.md
 │           ├── pdfs/         # PDFs (si se generan)
 │           └── index.json    # Metadatos con estrategias
 └── package.json
```

## 🔧 Arquitectura Técnica

### Motor de Estrategias Universal

**StrategyManager** (`engine/strategyManager.js`):
- Ejecuta estrategias en orden de coste
- Fallback automático si una falla
- Registra estrategia usada
- Mantiene navegador abierto si se necesita

**TechnologyDetector** (`engine/detectors.js`):
- Detecta frameworks (React, Vue, Angular)
- Identifica modo de renderizado
- Detecta características (Shadow DOM, iframes)
- Verifica estabilidad de contenido

**Loaders** (`engine/loaders/`):
- **FetchLoader**: Carga HTTP simple
- **BrowserLoader**: Playwright con renderizado real
- **InteractiveLoader**: Scroll, clicks, expansión

**UniversalExtractor** (`engine/extractor.js`):
- Extrae desde página o HTML
- Maneja Shadow DOM e iframes
- Identifica contenido principal automáticamente
- Limpieza universal de ruido

### FASE 2 - Exportación

**Estructura de salida**:
```
output/
 └── proyecto/
     └── timestamp/
         ├── pdfs/
         │   ├── pagina-1.pdf
         │   └── pagina-2.pdf
         ├── md/
         │   ├── pagina-1.md
         │   ├── pagina-2.md
         │   └── INDICE.md
         └── index.json
```

**index.json** contiene:
```json
{
  "metadata": {
    "generated": "2026-01-09T...",
    "totalPages": 10,
    "totalWords": 50000,
    "totalChars": 300000
  },
  "pages": [
    {
      "slug": "guia-rcp",
      "title": "Guía de RCP",
      "url": "https://...",
      "wordCount": 5000,
      "headings": [...],
      "files": {
        "markdown": "md/guia-rcp.md",
        "pdf": "pdfs/guia-rcp.pdf"
      }
    }
  ]
}
```

### FASE 3 - Frontend

- **Formulario completo**: Todas las opciones configurables
- **Vista previa**: iframe para inspección
- **Logs en tiempo real**: Polling cada 2 segundos
- **Descarga ZIP**: Archivo completo con todos los resultados

### FASE 4 - Productización

**SecurityManager**:
- Whitelist de dominios (variable `ALLOWED_DOMAINS`)
- Límite de concurrencia (variable `MAX_CONCURRENT_SCRAPES`)
- Validación de configuraciones
- Control de recursos

## 🎨 Estrategias de Espera

1. **minTextLength**: Espera hasta que `document.body.innerText.length > N`
2. **time**: Espera un tiempo fijo (milisegundos)
3. **selector**: Verifica existencia de selector CSS
4. **text**: Busca texto específico en el body
5. **function**: Evalúa función JavaScript personalizada

## 🔒 Seguridad

### Variables de Entorno

```bash
# Whitelist de dominios (separados por coma)
ALLOWED_DOMAINS=https://ejemplo.com,https://otro.com

# Límite de scraping concurrentes
MAX_CONCURRENT_SCRAPES=1
```

### Validaciones

- URLs deben ser válidas
- URLs deben estar en whitelist (si está configurada)
- Solo un scraping activo a la vez (por defecto)
- Timeouts mínimos de 1000ms
- maxPages debe ser positivo

## 📝 Ejemplo: Scraping de SEM

```json
{
  "name": "sem-guies-cliniques",
  "startUrl": "https://guiescliniques.sem.gencat.cat/#/INT",
  "type": "spa",
  "waitStrategy": {
    "type": "minTextLength",
    "value": 1000,
    "timeout": 60000
  },
  "exclude": ["header", "nav", "footer"],
  "output": {
    "formats": ["markdown", "pdf"]
  }
}
```

## 🐛 Solución de Problemas

### Frames Desprendidos

El sistema maneja automáticamente frames desprendidos con:
- Detección automática
- Reintentos (hasta 3)
- Reset de navegación
- Verificación de validez

### SPAs con Hash Routing

El `RouteDiscoverer` detecta automáticamente rutas hash (#/) y las incluye en el descubrimiento.

### Timeouts

Si una página tarda mucho en cargar:
- Aumenta `timeout` en la configuración
- Usa estrategia `time` con más milisegundos
- Verifica que la URL sea accesible

## 🚀 Próximos Pasos

- [ ] App de escritorio (Electron/Tauri)
- [ ] Integración con IA offline
- [ ] Historial de scraping
- [ ] Programación (cron jobs)
- [ ] Soporte para más formatos

## 📄 Licencia

ISC

## ⚠️ Uso Legal

Esta herramienta es para uso **personal e interno** únicamente. Respeta los términos de servicio y derechos de autor de los sitios web que scrapees.
