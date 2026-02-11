# 🔍 Módulo OSINT (FOCA-style)

Módulo de inteligencia pasiva inspirado en FOCA para análisis OSINT.

## 🎯 Funcionalidades

### 1. Búsqueda de Documentos

**Módulo:** `backend/osint/documentFinder.js`

Descubre y descarga documentos automáticamente:
- PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX
- ODT, ODS, ODP
- SVG, XML, JSON
- TXT, CSV, RTF
- ZIP, RAR, 7Z

**Características:**
- Busca en enlaces `<a href>`
- Busca en atributos `data-*`
- Solo mismo dominio
- Descarga automática (límite configurable)

### 2. Extracción de Metadatos

**Módulo:** `backend/osint/metadataExtractor.js`

Extrae metadatos de documentos descargados:
- **PDF:** Título, autor, creador, productor, fechas, rutas internas
- **Word/Excel/PowerPoint:** Tipo de documento
- **SVG:** Creador, título, fecha, software (Inkscape)
- **XML:** Versión, encoding

**Metadatos extraídos:**
- Autor
- Software usado
- Fechas (creación, modificación)
- Rutas internas
- Versiones

### 3. Fingerprinting

**Módulo:** `backend/osint/fingerprint.js`

Genera huella digital de la organización:
- Tecnologías detectadas
- Software recurrente
- Patrones de publicación
- Correlaciones (autores ↔ documentos ↔ software)

**Exportación:**
- JSON completo
- CSV para análisis

## 🔧 Uso

### Activación

```javascript
const config = {
  name: 'mi-proyecto',
  startUrl: 'https://ejemplo.com',
  osint: {
    enabled: true  // Activar análisis OSINT
  }
};

const scraper = new UniversalScraper(config, onProgress);
await scraper.run();
```

### Resultados

Los resultados OSINT se guardan en:
```
output/
 └── proyecto/
     └── timestamp/
         └── osint/
             ├── osint-report.json      # Reporte completo
             ├── fingerprint.json       # Fingerprint
             ├── fingerprint.csv        # Fingerprint (CSV)
             ├── documents.json         # Lista de documentos
             ├── metadata.json          # Metadatos extraídos
             └── documents/             # Documentos descargados
                 ├── documento1.pdf
                 └── documento2.docx
```

## 📊 Estructura de Datos

### OSINT Report

```json
{
  "documents": [
    {
      "url": "https://ejemplo.com/doc.pdf",
      "filename": "doc.pdf",
      "extension": "pdf",
      "type": "PDF",
      "discoveredAt": "2026-01-09T..."
    }
  ],
  "metadata": [
    {
      "url": "https://ejemplo.com/doc.pdf",
      "filename": "doc.pdf",
      "metadata": {
        "title": "Documento",
        "author": "Juan Pérez",
        "creator": "Microsoft Word",
        "creationDate": "D:20250109120000Z"
      }
    }
  ],
  "fingerprint": {
    "technologies": {...},
    "software": {
      "creators": {
        "Microsoft Word": 5,
        "Adobe Acrobat": 3
      }
    },
    "authors": {
      "Juan Pérez": 3,
      "María García": 2
    },
    "correlations": [
      {
        "type": "author",
        "value": "Juan Pérez",
        "documents": 3,
        "details": [...]
      }
    ]
  }
}
```

## ⚠️ Uso Ético

- **Uso pasivo (OSINT):** Solo información públicamente disponible
- **Sin explotación:** No realiza ataques ni explotación activa
- **Uso legal:** Solo para auditorías autorizadas o uso personal
- **Responsabilidad:** El usuario es responsable del uso ético

## 🔒 Seguridad

- Límite de descargas (20 por defecto)
- Solo mismo dominio
- Timeouts en descargas
- Manejo de errores robusto

## 📝 Notas

- Los metadatos se extraen de forma básica (sin librerías externas pesadas)
- Para extracción avanzada, se pueden añadir librerías específicas
- El fingerprinting se genera automáticamente
- Compatible con modo normal e inteligente

