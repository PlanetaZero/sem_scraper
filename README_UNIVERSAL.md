# 🌐 Plataforma Universal de Captura Web

## Filosofía

**NO asumir NUNCA la tecnología de la web.**

La plataforma:
- **OBSERVA** la web
- **DETECTA** tecnologías y características
- **SE ADAPTA** automáticamente
- **CAMBIA DE ESTRATEGIA** sin romperse

## Motor de Estrategias

### Orden de Ejecución (por coste)

1. **FETCH SIMPLE** ⚡ (más rápido)
   - HTTP directo, sin navegador
   - Para HTML estático o SSR
   - Verifica contenido suficiente

2. **HEADLESS BROWSER** 🌐
   - Playwright con renderizado real
   - Para SPAs y contenido dinámico
   - Detecta tecnologías automáticamente

3. **INTERACCIÓN SIMULADA** 🖱️
   - Scroll para contenido lazy
   - Clicks en menús/acordeones
   - Expansión de elementos

4. **ESPERA EXTENDIDA** ⏳
   - Último recurso
   - Espera adicional para contenido lento

### Fallback Automático

Si una estrategia falla → pasa a la siguiente automáticamente.

## Detección Inteligente

### Tecnologías Detectadas

- **Frameworks**: React, Vue, Angular, Next.js, Nuxt
- **Modo de renderizado**: Static, SSR, SPA, Hybrid
- **Características**: Shadow DOM, iframes, infinite scroll

### Ejemplo de Detección

```json
{
  "spa": true,
  "framework": "React",
  "renderingMode": "spa",
  "hasShadowDOM": false,
  "hasIframes": true
}
```

## Uso

### Desde Frontend Web

1. Activa "Usar Scraper Universal" (por defecto activado)
2. Introduce URL(s)
3. El sistema detecta y adapta automáticamente

### Desde API

```json
POST /api/scrape/start
{
  "name": "proyecto",
  "startUrl": "https://ejemplo.com",
  "useUniversal": true,
  "tryFetch": true,
  "tryInteractive": true,
  "output": {
    "formats": ["html", "markdown", "pdf"]
  }
}
```

## Formatos de Salida

### HTML Limpio (siempre generado)

Fuente de verdad, HTML limpio con:
- Metadatos en `<head>`
- Contenido principal limpio
- Sin navegación/ruido

### Markdown

- Estructurado
- Preserva idioma original
- Headings y listas preservados

### PDF

- Renderizado desde navegador
- A4 con márgenes
- Solo si se necesita navegador

### index.json

```json
{
  "pages": [{
    "strategy": "browser",
    "technologies": {
      "framework": "React",
      "renderingMode": "spa"
    },
    "wordCount": 5000
  }]
}
```

## Ventajas

✅ **Universal**: Funciona con cualquier web
✅ **Adaptativo**: Se adapta automáticamente
✅ **Robusto**: No se rompe si una estrategia falla
✅ **Inteligente**: Detecta y se adapta
✅ **Completo**: Múltiples formatos

## Casos de Uso

- HTML estático → Estrategia FETCH
- SPA React → Estrategia BROWSER + detección React
- SSR Next.js → Estrategia FETCH o BROWSER según contenido
- Contenido lazy → Estrategia INTERACTIVE
- Web antigua → Estrategia FETCH

## Próximos Pasos

- [ ] Detección de WebComponents
- [ ] Soporte para WASM
- [ ] Captura de iframes cross-origin
- [ ] Scroll infinito automático
- [ ] Detección de autenticación

