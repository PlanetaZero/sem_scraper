# 🔧 Modos de Funcionamiento

La plataforma soporta **DOS MODOS** de funcionamiento:

## 🔧 Modo Normal (Manual)

### Características
- **Control total** del usuario
- **Sin IA**: No se llama a ningún servicio de IA
- **Configuración manual**: Tú defines todo

### Qué defines:
- ✅ URL(s) a scrapear
- ✅ Tipo de web (HTML / SPA / auto)
- ✅ Estrategia de carga (fetch / browser / interactive)
- ✅ Estrategia de espera (texto mínimo / selector / tiempo)
- ✅ Formatos de salida (HTML / Markdown / PDF)
- ✅ Elementos a excluir

### Cuándo usar:
- Cuando **sabes** qué tipo de web es
- Cuando quieres **control total**
- Cuando **no quieres** usar IA
- Para **webs conocidas** con configuración probada

### Ejemplo:
```json
{
  "mode": "normal",
  "startUrl": "https://ejemplo.com",
  "waitStrategy": {
    "type": "minTextLength",
    "value": 1000
  },
  "output": {
    "formats": ["html", "markdown"]
  }
}
```

## 🤖 Modo Inteligente (Asistido por IA)

### Características
- **Solo introduces la URL**
- **IA analiza** la web automáticamente
- **IA recomienda** la mejor estrategia
- **Aplicación automática** de la recomendación

### Qué hace la IA:
1. **Analiza** el HTML inicial (si está disponible)
2. **Detecta** tecnologías (React, Vue, Angular, etc.)
3. **Identifica** modo de renderizado (Static, SSR, SPA)
4. **Recomienda** estrategia óptima
5. **Aplica** automáticamente la recomendación

### Cuándo usar:
- Para **webs desconocidas**
- Cuando **no sabes** qué estrategia usar
- Para **probar rápidamente** una web nueva
- Cuando quieres **optimización automática**

### Requisitos:
- Token de OpenAI configurado en `.env`:
  ```bash
  OPENAI_API_KEY=sk-...
  ```

### Ejemplo:
```json
{
  "mode": "intelligent",
  "startUrl": "https://ejemplo.com"
}
```

La IA analizará y aplicará automáticamente la mejor estrategia.

## 🔄 Cambio de Modo

### Desde Frontend:
1. Selecciona **Modo Normal** o **Modo Inteligente**
2. Configura según el modo elegido
3. Inicia el scraping

### Desde API:
```json
POST /api/scrape/start
{
  "mode": "intelligent",  // o "normal"
  "startUrl": "https://ejemplo.com"
}
```

## 📊 Información Mostrada

### En Modo Normal:
- Estrategia usada (fetch / browser / interactive)
- Tecnologías detectadas
- Modo: Normal 🔧

### En Modo Inteligente:
- Estrategia recomendada por IA
- Confianza de la recomendación
- Razón de la recomendación
- Modo: Inteligente 🤖
- ✨ Indicador "Asistido por IA"

## ⚙️ Configuración de IA

### Variables de Entorno:

```bash
# Token de OpenAI (requerido para modo inteligente)
OPENAI_API_KEY=sk-...

# O usar alias
AI_API_KEY=sk-...

# Proveedor de IA (opcional)
AI_PROVIDER=openai  # 'openai' o 'anthropic'

# Activar/desactivar IA globalmente
AI_ENABLED=true
```

### Verificar Estado de IA:

```bash
GET /api/ai/status
```

Respuesta:
```json
{
  "available": true,
  "provider": "openai",
  "enabled": true
}
```

## 🎯 Recomendaciones de Uso

### Usa Modo Normal cuando:
- ✅ Ya conoces la web
- ✅ Tienes configuración probada
- ✅ Quieres control total
- ✅ No quieres usar tokens de IA

### Usa Modo Inteligente cuando:
- ✅ Es una web nueva/desconocida
- ✅ No sabes qué estrategia usar
- ✅ Quieres optimización automática
- ✅ Tienes token de IA configurado

## 🔒 Seguridad

- **Token solo en backend**: Nunca se expone al frontend
- **IA desactivable**: Variable `AI_ENABLED=false`
- **Logs anonimizados**: URLs no se envían completas a IA
- **Fallback automático**: Si IA falla, usa modo normal

## 💡 Tips

1. **Primera vez con una web**: Usa Modo Inteligente
2. **Web conocida**: Usa Modo Normal con configuración guardada
3. **Sin token IA**: El modo inteligente usa análisis básico
4. **Optimización**: Modo Inteligente puede encontrar estrategias mejores

