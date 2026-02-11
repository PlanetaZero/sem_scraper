# 🌐 Plataforma Universal de Captura Web

## Arquitectura Implementada

### Motor de Estrategias con Fallback Automático

La plataforma prueba múltiples estrategias en orden de coste hasta tener éxito:

1. **FETCH SIMPLE** (más rápido)
   - Para HTML estático o SSR
   - Sin navegador, carga directa
   - Verifica si tiene contenido suficiente

2. **HEADLESS BROWSER** (Playwright)
   - Para SPAs, contenido dinámico
   - Renderizado real de JavaScript
   - Detección automática de tecnologías

3. **INTERACCIÓN SIMULADA**
   - Scroll para contenido lazy
   - Expansión de menús/acordeones
   - Clicks en "load more"

4. **ESPERA EXTENDIDA**
   - Último recurso
   - Espera adicional para contenido lento

### Detección Inteligente

- **Tecnologías**: React, Vue, Angular, Next.js, Nuxt
- **Modo de renderizado**: Static, SSR, SPA, Hybrid
- **Características**: Shadow DOM, iframes, infinite scroll
- **Estabilidad de contenido**: Verifica que el contenido ya no cambia

### Extracción Universal

- Maneja Shadow DOM
- Extrae desde iframes (mismo origen)
- Identifica contenido principal automáticamente
- Limpia ruido (navegación, banners, cookies)

### Formatos de Salida

- **HTML limpio**: Fuente de verdad, siempre generado
- **Markdown**: Estructurado, preserva idioma original
- **PDF**: Renderizado (si se necesita navegador)
- **index.json**: Metadatos completos con estrategia usada

## Uso

### Desde API

```json
POST /api/scrape/start
{
  "name": "mi-proyecto",
  "startUrl": "https://ejemplo.com",
  "useUniversal": true,  // Activar scraper universal
  "output": {
    "formats": ["html", "markdown", "pdf"]
  }
}
```

### Configuración

```json
{
  "name": "proyecto",
  "startUrl": "https://ejemplo.com",
  "useUniversal": true,
  "tryFetch": true,        // Intentar fetch primero
  "tryInteractive": true,  // Intentar interacciones
  "timeout": 90000,
  "output": {
    "formats": ["html", "markdown"],
    "alwaysExportHTML": true
  }
}
```

## Estructura de Salida

```
output/proyecto/timestamp/
 ├── html/          # HTML limpio (fuente de verdad)
 │   └── page.html
 ├── md/            # Markdown
 │   ├── page.md
 │   └── INDICE.md
 ├── pdfs/          # PDFs (si se generan)
 └── index.json     # Metadatos con estrategias
```

## Metadatos en index.json

```json
{
  "pages": [{
    "strategy": "browser",  // Estrategia usada
    "technologies": {
      "spa": true,
      "framework": "React",
      "renderingMode": "spa"
    }
  }]
}
```

## Ventajas

✅ **Universal**: Funciona con cualquier tipo de web
✅ **Adaptativo**: Cambia de estrategia automáticamente
✅ **Robusto**: No se rompe si una estrategia falla
✅ **Inteligente**: Detecta tecnologías y se adapta
✅ **Completo**: Múltiples formatos de salida

