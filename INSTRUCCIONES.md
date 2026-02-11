# 📋 Instrucciones de Instalación y Uso

## 🚀 Instalación Rápida

```bash
# 1. Instalar dependencias
npm install

# 2. Iniciar el servidor
npm start
```

El servidor se iniciará en **http://localhost:3001**

## 🌐 Uso desde el Navegador

1. Abre tu navegador y ve a: **http://localhost:3001**

2. **Configura el scraping:**
   - **Nombre del Proyecto**: Un nombre descriptivo (ej: "guies-cliniques")
   - **URL Inicial**: La URL que quieres scrapear
   - **Tipo de Web**: Selecciona SPA o HTML tradicional
   - **Estrategia de Espera**: 
     - Texto mínimo: Espera hasta que haya X caracteres en el body
     - Selector CSS: Espera a que aparezca un elemento específico
     - Tiempo fijo: Espera un tiempo determinado
   - **Formato de Salida**: Marca PDF, Markdown o ambos
   - **Excluir Elementos**: Selecciona qué elementos quitar (header, nav, footer, etc.)

3. **Vista Previa (opcional):**
   - Haz clic en "Vista Previa" para ver la web antes de scrapear
   - Esto abre un iframe con la página

4. **Iniciar Scraping:**
   - Haz clic en "🚀 Iniciar Scraping"
   - Observa el progreso en tiempo real en el panel de logs

5. **Descargar Resultados:**
   - Cuando termine, aparecerán botones para:
     - **Descargar ZIP**: Descarga todos los archivos en un ZIP
     - **Ver Carpeta**: Muestra la ruta de la carpeta de salida

## 📁 Estructura de Salida

Los resultados se guardan en:

```
output/
 └── nombre-proyecto/
     └── timestamp/
         ├── pagina-1.md          # Markdown
         ├── pagina-1.pdf         # PDF (si se seleccionó)
         ├── pagina-2.md
         ├── pagina-2.pdf
         ├── INDICE.md             # Índice en Markdown
         └── index.json            # Metadatos completos
```

## 🔧 Configuración Avanzada

### Ejemplo: Scraping de SEM

1. **Nombre**: `sem-guies-cliniques`
2. **URL**: `https://guiescliniques.sem.gencat.cat/#/INT`
3. **Tipo**: SPA
4. **Estrategia**: Texto mínimo (1000 caracteres)
5. **Formatos**: Markdown + PDF
6. **Excluir**: Header, Nav, Footer, Cookie Banner

### Modo Headless

- **Activado**: El navegador corre en segundo plano (más rápido)
- **Desactivado**: Se abre una ventana del navegador (útil para debug)

## 🐛 Solución de Problemas

### El servidor no inicia

```bash
# Verificar que el puerto esté libre
lsof -i :3001

# O cambiar el puerto
PORT=3002 npm start
```

### Error: "Chromium not found"

```bash
# Reinstalar Puppeteer
npm install puppeteer --force
```

### El scraping no captura contenido

- Aumenta el tiempo de espera
- Cambia la estrategia de espera (selector específico)
- Desactiva modo headless para ver qué pasa
- Verifica que la URL sea accesible

### Error de CORS en preview

El preview usa iframe, algunas webs bloquean esto. Es normal, no afecta el scraping.

## 📝 Uso desde CLI (Alternativa)

Si prefieres usar el modo CLI:

```bash
# Crear configuración
node scraper.js --example config/mi-web.json

# Editar config/mi-web.json

# Ejecutar
node scraper.js config/mi-web.json
```

## 🔒 Seguridad y Uso Legal

⚠️ **IMPORTANTE**:
- Esta herramienta es para uso **personal e interno** únicamente
- Respeta los términos de servicio de los sitios web
- No uses para scrapear contenido protegido por derechos de autor
- Verifica que tengas permiso antes de scrapear sitios web

## 🎯 Próximos Pasos

Una vez que tengas los resultados:

1. **Revisa los archivos Markdown** para ver el contenido extraído
2. **Revisa index.json** para ver metadatos y estadísticas
3. **Usa los PDFs** para consulta offline
4. **Integra con IA** usando los archivos Markdown como contexto

## 💡 Tips

- Para SPAs complejas, aumenta el tiempo de espera
- Usa selectores CSS específicos para contenido principal
- Excluye elementos de navegación para contenido más limpio
- El modo headless es más rápido pero headless=false ayuda a debuggear

