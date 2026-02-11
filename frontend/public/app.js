// Estado de la aplicación
let currentSessionId = null;
let statusCheckInterval = null;
let currentImportList = null; // Lista de importación actual

// Elementos del DOM
const form = document.getElementById('scrapeForm');
const previewBtn = document.getElementById('previewBtn');
const previewPanel = document.getElementById('previewPanel');
const previewFrame = document.getElementById('previewFrame');
const progressPanel = document.getElementById('progressPanel');
const progressLog = document.getElementById('progressLog');
const startBtn = document.getElementById('startBtn');
const downloadBtn = document.getElementById('downloadBtn');
const viewFolderBtn = document.getElementById('viewFolderBtn');
const buildListBtn = document.getElementById('buildListBtn');
const listPanel = document.getElementById('listPanel');
const listTableBody = document.getElementById('listTableBody');
const listStats = document.getElementById('listStats');
const statsText = document.getElementById('statsText');
const selectAllBtn = document.getElementById('selectAllBtn');
const deselectAllBtn = document.getElementById('deselectAllBtn');
const addUrlBtn = document.getElementById('addUrlBtn');
const closeListBtn = document.getElementById('closeListBtn');
const startFromListBtn = document.getElementById('startFromListBtn');
const selectAllCheckbox = document.getElementById('selectAllCheckbox');

// Configuración de estrategia de espera
const waitStrategyInputs = document.querySelectorAll('input[name="waitStrategy"]');
const minTextLength = document.getElementById('minTextLength');
const selectorValue = document.getElementById('selectorValue');
const timeValue = document.getElementById('timeValue');

// Manejar cambio de estrategia de espera
waitStrategyInputs.forEach(input => {
  input.addEventListener('change', () => {
    minTextLength.style.display = input.value === 'minTextLength' ? 'block' : 'none';
    selectorValue.style.display = input.value === 'selector' ? 'block' : 'none';
    timeValue.style.display = input.value === 'time' ? 'block' : 'none';
  });
});

// Vista previa
previewBtn.addEventListener('click', () => {
  const url = document.getElementById('startUrl').value;
  if (!url) {
    alert('Por favor, introduce una URL');
    return;
  }

  try {
    new URL(url);
    previewFrame.src = url;
    previewPanel.style.display = 'block';
  } catch (e) {
    alert('URL inválida');
  }
});

// Envío del formulario
form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const formData = new FormData(form);
  const config = {
    name: formData.get('name'),
    startUrl: formData.get('startUrl'),
    type: formData.get('type'),
    maxPages: formData.get('maxPages') ? parseInt(formData.get('maxPages')) : null,
    autoDiscover: formData.has('autoDiscover'),
    headless: formData.has('headless'),
    
    useUniversal: formData.has('useUniversal'), // Scraper universal
    mode: formData.get('mode') || 'normal', // Modo: normal o intelligent
    osint: {
      enabled: formData.has('osint') // Análisis OSINT
    },
    
    waitStrategy: (() => {
      const strategy = formData.get('waitStrategy');
      if (strategy === 'minTextLength') {
        return {
          type: 'minTextLength',
          value: parseInt(minTextLength.value) || 1000,
          timeout: 60000
        };
      } else if (strategy === 'selector') {
        return {
          type: 'selector',
          value: selectorValue.value || '.main-content',
          timeout: 30000
        };
      } else if (strategy === 'time') {
        return {
          type: 'time',
          value: parseInt(timeValue.value) || 5000
        };
      }
      return null;
    })(),

    exclude: formData.getAll('exclude'),
    contentSelector: 'body',
    waitUntil: 'networkidle2',
    timeout: 60000,

    browser: {
      headless: formData.has('headless'),
      viewport: { width: 1920, height: 1080 }
    },

    output: {
      formats: formData.getAll('formats'),
      pdf: {
        format: 'A4',
        printBackground: true,
        margin: {
          top: '20mm',
          right: '20mm',
          bottom: '20mm',
          left: '20mm'
        }
      },
      markdown: {
        preserveHtml: false,
        includeMetadata: true
      }
    }
  };

  // Validación
  if (!config.name || !config.startUrl) {
    alert('Por favor, completa todos los campos requeridos');
    return;
  }

  if (config.output.formats.length === 0) {
    alert('Selecciona al menos un formato de salida');
    return;
  }

  // Iniciar scraping
  startBtn.disabled = true;
  progressPanel.style.display = 'block';
  progressLog.innerHTML = '';

  try {
    const response = await fetch('/api/scrape/start', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(config)
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Error al iniciar scraping');
    }

    currentSessionId = data.sessionId;
    addLog('info', 'Scraping iniciado. ID de sesión: ' + currentSessionId);

    // Iniciar polling de estado
    startStatusPolling();

  } catch (error) {
    addLog('error', 'Error: ' + error.message);
    startBtn.disabled = false;
  }
});

// Polling de estado
function startStatusPolling() {
  if (statusCheckInterval) {
    clearInterval(statusCheckInterval);
  }

  statusCheckInterval = setInterval(async () => {
    if (!currentSessionId) return;

    try {
      const response = await fetch(`/api/scrape/status/${currentSessionId}`);
      const session = await response.json();

      // Mostrar nuevos logs
      if (session.progressLog) {
        session.progressLog.forEach(log => {
          if (!log.displayed) {
            addLog(log.type, log.message);
            log.displayed = true;
          }
        });
      }

      // Si está completado
      if (session.status === 'completed') {
        clearInterval(statusCheckInterval);
        addLog('success', '✅ Scraping completado exitosamente!');
        downloadBtn.style.display = 'block';
        viewFolderBtn.style.display = 'block';
        startBtn.disabled = false;

        // Mostrar información del resultado
        if (session.result) {
          addLog('info', `Total de páginas: ${session.result.totalPages}`);
          addLog('info', `Directorio: ${session.result.outputDir}`);
          
          // Mostrar estrategias y tecnologías detectadas
          if (session.result.results && session.result.results.length > 0) {
            displayStrategyInfo(session.result.results);
            displayOSINTInfo(session.result.results);
          }
        }
      }

      // Si hay error
      if (session.status === 'error') {
        clearInterval(statusCheckInterval);
        addLog('error', '❌ Error: ' + (session.error || 'Error desconocido'));
        startBtn.disabled = false;
      }

    } catch (error) {
      addLog('error', 'Error al verificar estado: ' + error.message);
    }
  }, 2000); // Verificar cada 2 segundos
}

// Agregar log
function addLog(type, message) {
  const entry = document.createElement('div');
  entry.className = `log-entry ${type}`;
  entry.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
  progressLog.appendChild(entry);
  progressLog.scrollTop = progressLog.scrollHeight;
}

// Descargar resultados
downloadBtn.addEventListener('click', () => {
  if (!currentSessionId) return;

  const url = `/api/scrape/download/${currentSessionId}`;
  window.location.href = url;
});

// Ver carpeta (abrir en explorador de archivos)
viewFolderBtn.addEventListener('click', async () => {
  if (!currentSessionId) return;

  try {
    const response = await fetch(`/api/scrape/status/${currentSessionId}`);
    const session = await response.json();

    if (session.result && session.result.outputDir) {
      // Enviar comando para abrir carpeta (solo funciona en algunos sistemas)
      alert(`Carpeta de salida:\n${session.result.outputDir}\n\nPuedes abrirla manualmente desde tu explorador de archivos.`);
    }
  } catch (error) {
    alert('Error al obtener información de la carpeta');
  }
});

// Verificar estado de IA
async function checkAIStatus() {
  try {
    const response = await fetch('/api/ai/status');
    
    if (!response.ok) {
      // Si la ruta no existe (404), asumir que IA no está disponible
      if (response.status === 404) {
        const aiStatus = document.getElementById('aiStatus');
        const aiStatusText = document.getElementById('aiStatusText');
        const modeIntelligent = document.getElementById('modeIntelligent');
        
        if (aiStatus && aiStatusText) {
          aiStatus.style.display = 'block';
          aiStatus.style.background = '#fff3cd';
          aiStatusText.innerHTML = '⚠️  Módulo de IA no disponible';
          if (modeIntelligent) {
            modeIntelligent.disabled = true;
          }
        }
        return;
      }
      throw new Error(`HTTP ${response.status}`);
    }
    
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      throw new Error('Respuesta no es JSON');
    }
    
    const data = await response.json();
    
    const aiStatus = document.getElementById('aiStatus');
    const aiStatusText = document.getElementById('aiStatusText');
    const modeIntelligent = document.getElementById('modeIntelligent');
    
    if (aiStatus && aiStatusText) {
      if (data.available && data.enabled) {
        aiStatus.style.display = 'block';
        aiStatus.style.background = '#e8f5e9';
        aiStatusText.innerHTML = '✅ IA disponible y activa';
        if (modeIntelligent) {
          modeIntelligent.disabled = false;
        }
      } else {
        aiStatus.style.display = 'block';
        aiStatus.style.background = '#fff3cd';
        aiStatusText.innerHTML = '⚠️  IA no disponible. Configura OPENAI_API_KEY en .env para usar modo inteligente';
        if (modeIntelligent) {
          modeIntelligent.disabled = true;
        }
      }
    }
  } catch (error) {
    // Silenciar errores de verificación de IA (no crítico)
    const aiStatus = document.getElementById('aiStatus');
    const aiStatusText = document.getElementById('aiStatusText');
    const modeIntelligent = document.getElementById('modeIntelligent');
    
    if (aiStatus && aiStatusText) {
      aiStatus.style.display = 'block';
      aiStatus.style.background = '#fff3cd';
      aiStatusText.innerHTML = '⚠️  No se pudo verificar estado de IA';
      if (modeIntelligent) {
        modeIntelligent.disabled = false; // Permitir intentar de todas formas
      }
    }
  }
}

// Mostrar información OSINT
function displayOSINTInfo(results) {
  const osintPanel = document.getElementById('osintPanel');
  const osintDetails = document.getElementById('osintDetails');
  
  if (!osintPanel || !osintDetails) return;

  let hasOSINT = false;
  let html = '';

  results.forEach((result, idx) => {
    if (result.osint) {
      hasOSINT = true;
      const osint = result.osint;
      
      html += `<div style="margin-bottom: 15px; padding: 10px; background: white; border-radius: 4px; border: 1px solid #e0e0e0;">`;
      html += `<strong>Página ${idx + 1}:</strong><br>`;
      
      if (osint.summary) {
        html += `<small>📄 Documentos encontrados: <strong>${osint.summary.documentsFound || 0}</strong></small><br>`;
        html += `<small>⬇️  Documentos descargados: <strong>${osint.summary.documentsDownloaded || 0}</strong></small><br>`;
        html += `<small>📋 Metadatos extraídos: <strong>${osint.summary.metadataExtracted || 0}</strong></small><br>`;
      }

      if (osint.fingerprint) {
        html += `<br><strong>Fingerprint:</strong><br>`;
        if (osint.fingerprint.software && Object.keys(osint.fingerprint.software.creators || {}).length > 0) {
          const software = Object.entries(osint.fingerprint.software.creators)
            .map(([sw, count]) => `${sw} (${count})`)
            .join(', ');
          html += `<small>💻 Software: ${software}</small><br>`;
        }
        if (osint.fingerprint.authors && Object.keys(osint.fingerprint.authors).length > 0) {
          const authors = Object.entries(osint.fingerprint.authors)
            .map(([author, count]) => `${author} (${count})`)
            .join(', ');
          html += `<small>👤 Autores: ${authors}</small><br>`;
        }
        if (osint.fingerprint.correlations && osint.fingerprint.correlations.length > 0) {
          html += `<small>🔗 Correlaciones encontradas: <strong>${osint.fingerprint.correlations.length}</strong></small>`;
        }
      }

      html += `</div>`;
    }
  });

  if (hasOSINT) {
    osintDetails.innerHTML = html;
    osintPanel.style.display = 'block';
  } else {
    osintPanel.style.display = 'none';
  }
}

// Mostrar información de estrategias y tecnologías
function displayStrategyInfo(results) {
  const strategyInfo = document.getElementById('strategyInfo');
  const strategyDetails = document.getElementById('strategyDetails');
  
  if (!strategyInfo || !strategyDetails) return;
  
  let html = '';
  
  results.forEach((result, idx) => {
    html += `<div class="strategy-detail">`;
    html += `<strong>Página ${idx + 1}:</strong>`;
    html += `<span>Estrategia: <code>${result.strategy || 'unknown'}</code></span>`;
    
    // Mostrar modo usado
    if (result.mode) {
      const modeIcon = result.mode === 'intelligent' ? '🤖' : '🔧';
      html += `<br><strong>Modo:</strong> ${modeIcon} ${result.mode === 'intelligent' ? 'Inteligente' : 'Normal'}`;
    }
    
    // Mostrar si fue asistido por IA
    if (result.aiEnhanced) {
      html += `<br><span style="color: #667eea;">✨ Asistido por IA</span>`;
      if (result.recommendation) {
        html += `<br><small>Razón: ${result.recommendation.reason || 'N/A'}</small>`;
        if (result.recommendation.confidence) {
          html += `<br><small>Confianza: ${(result.recommendation.confidence * 100).toFixed(0)}%</small>`;
        }
      }
    }
    
    if (result.technologies && Object.keys(result.technologies).length > 0) {
      html += `<br><strong>Tecnologías:</strong>`;
      if (result.technologies.framework) {
        html += ` Framework: ${result.technologies.framework}`;
      }
      if (result.technologies.renderingMode) {
        html += ` | Modo: ${result.technologies.renderingMode}`;
      }
      if (result.technologies.spa) {
        html += ` | SPA: Sí`;
      }
    }
    
    html += `</div>`;
  });
  
  strategyDetails.innerHTML = html;
  strategyInfo.style.display = 'block';
}

// Inicialización al cargar la página
document.addEventListener('DOMContentLoaded', function() {
  // Verificar estado de IA al cargar
  checkAIStatus();
  
  // Actualizar estado cuando cambia el modo
  const modeRadios = document.querySelectorAll('input[name="mode"]');
  modeRadios.forEach(radio => {
    radio.addEventListener('change', () => {
      if (radio.value === 'intelligent') {
        checkAIStatus();
      }
    });
  });
  
  // Mostrar/ocultar webType según useUniversal
  document.querySelector('input[name="useUniversal"]')?.addEventListener('change', (e) => {
    const webTypeGroup = document.getElementById('webTypeGroup');
    if (webTypeGroup) {
      webTypeGroup.style.display = e.target.checked ? 'none' : 'block';
    }
  });

  // ==========================================
  // IMPORTACIÓN MASIVA - FUNCIONALIDAD
  // ==========================================
  
  initBatchScraping();
});

// ==========================================
// IMPORTACIÓN MASIVA - VARIABLES GLOBALES
// ==========================================
let batchSessionId = null;
let batchSources = []; // Array de { id, name, url, status, importList }
let batchStatusInterval = null;
let batchScraperActive = false;

// ==========================================
// IMPORTACIÓN MASIVA - INICIALIZACIÓN
// ==========================================
function initBatchScraping() {
  // Navegación de pestañas principales
  const tabButtons = document.querySelectorAll('.tab-btn');
  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      switchTab(tab);
    });
  });

  // Navegación de pestañas dentro de batch
  const batchTabButtons = document.querySelectorAll('.batch-tab-btn');
  batchTabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.batchTab;
      switchBatchTab(tab);
    });
  });

  // Añadir fuente individual
  document.getElementById('addSingleSourceBtn')?.addEventListener('click', addSingleSource);

  // Añadir fuentes desde lista pegada
  document.getElementById('addPasteListBtn')?.addEventListener('click', addPasteListSources);

  // Añadir fuentes desde archivo
  document.getElementById('batchFileUpload')?.addEventListener('change', handleFileUpload);
  document.getElementById('addFileSourcesBtn')?.addEventListener('click', addFileSources);

  // Construir listas para todas las fuentes
  document.getElementById('buildAllListsBtn')?.addEventListener('click', buildAllLists);

  // Iniciar scraping por lotes
  document.getElementById('startBatchBtn')?.addEventListener('click', startBatchScraping);

  // Limpiar todas las fuentes
  document.getElementById('clearAllSourcesBtn')?.addEventListener('click', clearAllSources);

  // Detener scraping
  document.getElementById('batchStopBtn')?.addEventListener('click', stopBatchScraping);

  // Descargar resultados
  document.getElementById('batchDownloadBtn')?.addEventListener('click', downloadBatchResults);
}

// Cambiar pestaña principal
function switchTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  document.querySelectorAll('.tab-content').forEach(content => {
    content.classList.toggle('active', content.id === `tab-${tab}`);
    if (content.id === `tab-${tab}`) {
      content.style.display = 'block';
    } else {
      content.style.display = 'none';
    }
  });
}

// Cambiar pestaña dentro de batch
function switchBatchTab(tab) {
  document.querySelectorAll('.batch-tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.batchTab === tab);
  });
  document.querySelectorAll('.batch-tab-content').forEach(content => {
    content.classList.toggle('active', content.id === `batch-tab-${tab}`);
    if (content.id === `batch-tab-${tab}`) {
      content.style.display = 'block';
    } else {
      content.style.display = 'none';
    }
  });
}

// Añadir fuente individual
async function addSingleSource() {
  let url = document.getElementById('batchSingleUrl').value.trim();
  const name = document.getElementById('batchSingleName').value.trim();

  if (!url) {
    alert('Por favor, introduce una URL');
    return;
  }

  // Normalizar URL: añadir protocolo si falta
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    url = 'https://' + url;
  }

  try {
    new URL(url); // Validar URL
  } catch (e) {
    alert(`URL inválida: ${url}`);
    return;
  }

  const sourceName = name || new URL(url).hostname;
  
  batchSources.push({
    id: `source-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    name: sourceName,
    url: url, // URL ya normalizada
    status: 'pending',
    importList: null,
    backendId: null
  });

  updateSourcesList();
  updateBatchActions();

  // Limpiar formulario
  document.getElementById('batchSingleUrl').value = '';
  document.getElementById('batchSingleName').value = '';
}

// Añadir fuentes desde lista pegada
async function addPasteListSources() {
  const listText = document.getElementById('batchPasteList').value.trim();

  if (!listText) {
    alert('Por favor, pega una lista de URLs (una por línea)');
    return;
  }

  const urls = listText.split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0 && line.startsWith('http'));

  if (urls.length === 0) {
    alert('No se encontraron URLs válidas. Asegúrate de que cada URL comience con http:// o https://');
    return;
  }

  for (let url of urls) {
    try {
      // Normalizar URL: añadir protocolo si falta
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
        url = 'https://' + url;
      }
      
      new URL(url); // Validar URL
      const sourceName = new URL(url).hostname;
      
      batchSources.push({
        id: `source-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        name: sourceName,
        url: url, // URL ya normalizada
        status: 'pending',
        importList: null,
        backendId: null
      });
    } catch (e) {
      console.warn(`URL inválida omitida: ${url}`, e);
    }
  }

  updateSourcesList();
  updateBatchActions();

  // Limpiar textarea
  document.getElementById('batchPasteList').value = '';
}

// Manejar subida de archivo
function handleFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    const content = e.target.result;
    const isCSV = file.name.endsWith('.csv');
    
    let urls = [];
    if (isCSV) {
      // Parsear CSV: primera columna = URL, segunda columna = Nombre (opcional)
      const lines = content.split('\n');
      lines.forEach(line => {
        const parts = line.split(',').map(p => p.trim().replace(/^"|"$/g, ''));
        if (parts[0] && parts[0].startsWith('http')) {
          urls.push({
            url: parts[0],
            name: parts[1] || new URL(parts[0]).hostname
          });
        }
      });
    } else {
      // Archivo TXT: una URL por línea
      const lines = content.split('\n');
      lines.forEach(line => {
        const url = line.trim();
        if (url && url.startsWith('http')) {
          urls.push({
            url: url,
            name: new URL(url).hostname
          });
        }
      });
    }

    if (urls.length === 0) {
      alert('No se encontraron URLs válidas en el archivo');
      return;
    }

    // Mostrar vista previa
    const preview = document.getElementById('batchFilePreview');
    const previewContent = document.getElementById('batchFilePreviewContent');
    preview.style.display = 'block';
    previewContent.innerHTML = `<strong>${urls.length} URLs encontradas:</strong><br>` +
      urls.slice(0, 10).map(u => `• ${u.url} (${u.name})`).join('<br>') +
      (urls.length > 10 ? `<br><em>... y ${urls.length - 10} más</em>` : '');

    // Guardar URLs en el atributo data del botón
    document.getElementById('addFileSourcesBtn').dataset.urls = JSON.stringify(urls);
    document.getElementById('addFileSourcesBtn').style.display = 'block';
  };

  reader.readAsText(file);
}

// Añadir fuentes desde archivo
async function addFileSources() {
  const urlsJson = document.getElementById('addFileSourcesBtn').dataset.urls;
  if (!urlsJson) return;

  const urls = JSON.parse(urlsJson);

  for (const item of urls) {
    try {
      let url = item.url.trim();
      
      // Normalizar URL: añadir protocolo si falta
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
        url = 'https://' + url;
      }
      
      new URL(url); // Validar URL
      batchSources.push({
        id: `source-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        name: item.name || (() => {
          try {
            return new URL(url).hostname;
          } catch {
            return 'Unknown';
          }
        })(),
        url: url, // URL ya normalizada
        status: 'pending',
        importList: null,
        backendId: null
      });
    } catch (e) {
      console.warn(`URL inválida omitida: ${item.url}`, e);
    }
  }

  updateSourcesList();
  updateBatchActions();

  // Limpiar archivo
  document.getElementById('batchFileUpload').value = '';
  document.getElementById('batchFilePreview').style.display = 'none';
  document.getElementById('addFileSourcesBtn').style.display = 'none';
  document.getElementById('addFileSourcesBtn').dataset.urls = '';
}

// Actualizar lista visual de fuentes
function updateSourcesList() {
  const container = document.getElementById('sourcesList');
  const count = document.getElementById('sourcesCount');

  count.textContent = `(${batchSources.length})`;

  if (batchSources.length === 0) {
    container.innerHTML = '<p style="text-align: center; color: #999; padding: 40px;">No hay fuentes añadidas. Añade al menos una fuente para continuar.</p>';
    return;
  }

  container.innerHTML = batchSources.map(source => `
    <div class="source-item" data-source-id="${source.id}">
      <div class="source-item-header">
        <div>
          <div class="source-item-name">${source.name}</div>
          <div class="source-item-url">${source.url}</div>
        </div>
        <span class="source-item-status source-status-${source.status}">
          ${getStatusText(source.status)}
        </span>
      </div>
      <div class="source-item-actions">
        <button class="btn-secondary" onclick="buildSourceList('${source.id}')" ${source.status === 'list_built' || source.status === 'scraping' || source.status === 'completed' ? 'disabled' : ''}>
          📋 Construir Lista
        </button>
        <button class="btn-secondary" onclick="editSourceList('${source.id}')" ${source.status !== 'list_built' ? 'disabled' : ''}>
          ✏️ Editar Lista
        </button>
        <button class="btn-secondary" onclick="removeSource('${source.id}')" ${source.status === 'scraping' ? 'disabled' : ''}>
          🗑️ Eliminar
        </button>
      </div>
    </div>
  `).join('');
}

function getStatusText(status) {
  const statusMap = {
    'pending': '⏳ Pendiente',
    'list_built': '📋 Lista Construida',
    'scraping': '🔄 Scrapeando',
    'completed': '✅ Completado',
    'error': '❌ Error'
  };
  return statusMap[status] || status;
}

// Actualizar botones de acción
function updateBatchActions() {
  const hasSources = batchSources.length > 0;
  const allListsBuilt = batchSources.length > 0 && batchSources.every(s => s.status === 'list_built');
  
  document.getElementById('buildAllListsBtn').disabled = !hasSources || batchScraperActive;
  document.getElementById('startBatchBtn').disabled = !allListsBuilt || batchScraperActive;
}

// Construir lista para una fuente específica
async function buildSourceList(sourceId) {
  const source = batchSources.find(s => s.id === sourceId);
  if (!source) return;

  source.status = 'building';
  updateSourcesList();

  try {
    if (!batchSessionId) {
      batchSessionId = `batch-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }

    const listMode = document.querySelector('input[name="batchListMode"]:checked').value;

    // Validar y normalizar URL
    let normalizedUrl = source.url.trim();
    if (!normalizedUrl.startsWith('http://') && !normalizedUrl.startsWith('https://')) {
      normalizedUrl = 'https://' + normalizedUrl;
    }

    // Verificar que la URL es válida
    try {
      new URL(normalizedUrl);
    } catch (e) {
      throw new Error(`URL inválida: ${source.url}`);
    }

    // Primero añadir la fuente al backend (o verificar si ya existe)
    let backendSourceId = source.backendId;
    
    if (!backendSourceId) {
      const addResponse = await fetch(`/api/scrape/batch/sources/${batchSessionId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sources: [{ url: normalizedUrl, name: source.name }],
          config: {}
        })
      });

      if (!addResponse.ok) {
        const errorData = await addResponse.json().catch(() => ({ error: 'Error desconocido' }));
        throw new Error(errorData.error || `Error al añadir fuente al backend: ${addResponse.status}`);
      }

      const addData = await addResponse.json();
      
      if (!addData.success || !addData.sourceIds || addData.sourceIds.length === 0) {
        throw new Error('No se recibieron IDs de fuentes del backend');
      }
      
      backendSourceId = addData.sourceIds[0];
      source.backendId = backendSourceId;
    }

    // Construir lista para esta fuente
    const buildResponse = await fetch(`/api/scrape/batch/build-lists/${batchSessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceId: backendSourceId,
        listMode: listMode
      })
    });

    if (!buildResponse.ok) {
      const errorData = await buildResponse.json().catch(() => ({ error: 'Error desconocido' }));
      throw new Error(errorData.error || `Error al construir lista: ${buildResponse.status}`);
    }

    const buildData = await buildResponse.json();
    
    if (!buildData.success) {
      throw new Error(buildData.error || 'Error al construir lista (respuesta no exitosa)');
    }
    
    const backendSource = buildData.sources.find(s => s.id === backendSourceId);
    
    if (!backendSource) {
      source.status = 'error';
      source.error = 'Fuente no encontrada en el backend después de construir lista';
      updateSourcesList();
      updateBatchActions();
      return;
    }
    
    // El backend devuelve status 'ready' cuando la lista está construida
    if ((backendSource.status === 'ready' || backendSource.status === 'list_built') && backendSource.importList) {
      source.importList = backendSource.importList;
      source.status = 'list_built';
      source.backendId = backendSourceId;
      source.error = null;
      // Actualizar también el nombre si viene del backend
      if (backendSource.name) {
        source.name = backendSource.name;
      }
    } else if (backendSource.status === 'error' || backendSource.error) {
      // La construcción falló
      source.status = 'error';
      source.error = backendSource.error || 'Error al construir lista';
    } else {
      // Estado inesperado
      source.status = 'error';
      source.error = `Estado inesperado: ${backendSource.status}. Lista: ${backendSource.importList ? 'existe' : 'no existe'}`;
    }

  } catch (error) {
    console.error('Error construyendo lista:', error);
    source.status = 'error';
    source.error = error.message;
    alert(`Error construyendo lista para ${source.name}: ${error.message}`);
  }

  updateSourcesList();
  updateBatchActions();
}

// Construir listas para todas las fuentes
async function buildAllLists() {
  const listMode = document.querySelector('input[name="batchListMode"]:checked').value;

  if (!batchSessionId) {
    batchSessionId = `batch-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  // Añadir todas las fuentes al backend
  const sourcesToAdd = batchSources.filter(s => s.status === 'pending');
  
  if (sourcesToAdd.length > 0) {
    try {
      const addResponse = await fetch(`/api/scrape/batch/sources/${batchSessionId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sources: sourcesToAdd.map(s => ({ url: s.url, name: s.name })),
          config: {}
        })
      });

      if (!addResponse.ok) {
        const errorData = await addResponse.json().catch(() => ({ error: 'Error desconocido' }));
        throw new Error(errorData.error || 'Error al añadir fuentes al backend');
      }

      const addData = await addResponse.json();
      
      if (!addData.success || !addData.sourceIds || addData.sourceIds.length === 0) {
        throw new Error('No se recibieron IDs de fuentes del backend');
      }
      
      // Asociar IDs del backend con nuestras fuentes
      sourcesToAdd.forEach((source, idx) => {
        if (addData.sourceIds[idx]) {
          source.backendId = addData.sourceIds[idx];
        }
      });
    } catch (error) {
      console.error('Error añadiendo fuentes:', error);
      alert(`Error añadiendo fuentes: ${error.message}`);
      return;
    }
  }

  // Construir listas para todas las fuentes
  for (const source of batchSources.filter(s => s.status === 'pending' || s.status === 'building')) {
    source.status = 'building';
    updateSourcesList();

    try {
      const buildResponse = await fetch(`/api/scrape/batch/build-lists/${batchSessionId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceId: source.backendId,
          listMode: listMode
        })
      });

      if (buildResponse.ok) {
        const buildData = await buildResponse.json();
        const backendSource = buildData.sources.find(s => s.id === source.backendId);
        
        if (backendSource && backendSource.importList) {
          source.importList = backendSource.importList;
          source.status = 'list_built';
        } else {
          source.status = 'error';
        }
      } else {
        source.status = 'error';
      }
    } catch (error) {
      console.error(`Error construyendo lista para ${source.name}:`, error);
      source.status = 'error';
    }

    updateSourcesList();
  }

  updateBatchActions();
}

// Editar lista de una fuente (abre panel similar al individual)
function editSourceList(sourceId) {
  const source = batchSources.find(s => s.id === sourceId);
  if (!source || !source.importList) return;

  // Por ahora, solo mostrar alerta. Se puede implementar un modal completo
  alert(`Edición de lista para ${source.name}\n\nPáginas: ${source.importList.pages?.length || 0}\n\nFuncionalidad completa de edición pendiente de implementar.`);
}

// Eliminar fuente
function removeSource(sourceId) {
  batchSources = batchSources.filter(s => s.id !== sourceId);
  updateSourcesList();
  updateBatchActions();
}

// Limpiar todas las fuentes
function clearAllSources() {
  if (batchScraperActive) {
    if (!confirm('¿Estás seguro? El scraping activo se detendrá.')) return;
    stopBatchScraping();
  }

  batchSources = [];
  batchSessionId = null;
  updateSourcesList();
  updateBatchActions();
  document.getElementById('batchProgressPanel').style.display = 'none';
}

// Iniciar scraping por lotes
async function startBatchScraping() {
  if (batchSources.length === 0) {
    alert('No hay fuentes añadidas');
    return;
  }

  const sourcesWithLists = batchSources.filter(s => s.status === 'list_built');
  if (sourcesWithLists.length === 0) {
    alert('Debes construir listas para al menos una fuente antes de iniciar el scraping');
    return;
  }

  if (!batchSessionId) {
    batchSessionId = `batch-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  const formats = Array.from(document.querySelectorAll('input[name="batchFormats"]:checked')).map(cb => cb.value);
  const concurrency = parseInt(document.getElementById('batchConcurrency').value) || 2;
  const headless = document.getElementById('batchHeadless').checked;

  const config = {
    output: {
      formats: formats
    },
    concurrencyLimit: concurrency,
    browser: {
      headless: headless,
      viewport: { width: 1920, height: 1080 }
    },
    autoDetectPatterns: true,
    autoDetectIndex: true
  };

  batchScraperActive = true;
  updateBatchActions();

  // Mostrar panel de progreso
  document.getElementById('batchProgressPanel').style.display = 'block';
  document.getElementById('batchProgressLog').innerHTML = '';
  document.getElementById('batchStopBtn').style.display = 'block';
  document.getElementById('batchDownloadBtn').style.display = 'none';

  // Cambiar estado de fuentes
  sourcesWithLists.forEach(s => s.status = 'scraping');
  updateSourcesList();
  updateBatchStats();

  try {
    const response = await fetch(`/api/scrape/batch/start/${batchSessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config)
    });

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || 'Error al iniciar scraping por lotes');
    }

    const data = await response.json();
    addBatchLog('info', 'Scraping por lotes iniciado. Session ID: ' + batchSessionId);

    // Iniciar polling de estado
    startBatchStatusPolling();

  } catch (error) {
    addBatchLog('error', 'Error: ' + error.message);
    batchScraperActive = false;
    sourcesWithLists.forEach(s => s.status = 'error');
    updateSourcesList();
    updateBatchActions();
  }
}

// Polling de estado del batch
function startBatchStatusPolling() {
  if (batchStatusInterval) {
    clearInterval(batchStatusInterval);
  }

  batchStatusInterval = setInterval(async () => {
    if (!batchSessionId || !batchScraperActive) {
      clearInterval(batchStatusInterval);
      return;
    }

    try {
      const response = await fetch(`/api/scrape/status/${batchSessionId}`);
      const session = await response.json();

      // Mostrar nuevos logs
      if (session.progressLog) {
        session.progressLog.forEach(log => {
          if (!log.displayed) {
            const sourceName = log.sourceName || 'BATCH';
            addBatchLog(log.type, `[${sourceName}] ${log.message}`, log.sourceId);
            log.displayed = true;
          }
        });
      }

      // Actualizar estadísticas
      updateBatchStats();

      // Si está completado
      if (session.status === 'completed') {
        clearInterval(batchStatusInterval);
        batchScraperActive = false;
        addBatchLog('success', '✅ Scraping por lotes completado exitosamente!');
        
        batchSources.forEach(s => {
          if (s.status === 'scraping') {
            s.status = 'completed';
          }
        });

        updateSourcesList();
        updateBatchActions();
        updateBatchStats();

        document.getElementById('batchStopBtn').style.display = 'none';
        document.getElementById('batchDownloadBtn').style.display = 'block';

        if (session.result) {
          addBatchLog('info', `Total de páginas procesadas: ${session.result.totalPages || 0}`);
          addBatchLog('info', `Directorio: ${session.result.outputDir || 'N/A'}`);
        }
      }

      // Si hay error
      if (session.status === 'error') {
        clearInterval(batchStatusInterval);
        batchScraperActive = false;
        addBatchLog('error', '❌ Error: ' + (session.error || 'Error desconocido'));
        
        batchSources.forEach(s => {
          if (s.status === 'scraping') {
            s.status = 'error';
          }
        });

        updateSourcesList();
        updateBatchActions();
        updateBatchStats();
      }

    } catch (error) {
      addBatchLog('error', 'Error al verificar estado: ' + error.message);
    }
  }, 2000); // Verificar cada 2 segundos
}

// Añadir log al panel de progreso batch
function addBatchLog(type, message, sourceId = null) {
  const logContainer = document.getElementById('batchProgressLog');
  const entry = document.createElement('div');
  entry.className = `batch-log-entry ${type}`;
  entry.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
  
  if (sourceId) {
    entry.dataset.source = sourceId;
    const source = batchSources.find(s => s.id === sourceId || s.backendId === sourceId);
    if (source) {
      entry.dataset.sourceStatus = source.status;
    }
  }

  logContainer.appendChild(entry);
  logContainer.scrollTop = logContainer.scrollHeight;
}

// Actualizar estadísticas del batch
function updateBatchStats() {
  const total = batchSources.length;
  const completed = batchSources.filter(s => s.status === 'completed').length;
  const active = batchSources.filter(s => s.status === 'scraping').length;
  const error = batchSources.filter(s => s.status === 'error').length;
  const pending = batchSources.filter(s => s.status === 'pending' || s.status === 'list_built').length;

  document.getElementById('batchStatsTotal').textContent = total;
  document.getElementById('batchStatsCompleted').textContent = completed;
  document.getElementById('batchStatsActive').textContent = active;
  document.getElementById('batchStatsError').textContent = error;
  document.getElementById('batchStatsPending').textContent = pending;
}

// Detener scraping por lotes
function stopBatchScraping() {
  if (batchStatusInterval) {
    clearInterval(batchStatusInterval);
  }

  batchScraperActive = false;
  addBatchLog('warning', 'Scraping por lotes detenido por el usuario');
  
  batchSources.forEach(s => {
    if (s.status === 'scraping') {
      s.status = 'pending';
    }
  });

  updateSourcesList();
  updateBatchActions();
  updateBatchStats();

  document.getElementById('batchStopBtn').style.display = 'none';
}

// Descargar resultados del batch
function downloadBatchResults() {
  if (!batchSessionId) return;

  const url = `/api/scrape/download/${batchSessionId}`;
  window.location.href = url;
}

