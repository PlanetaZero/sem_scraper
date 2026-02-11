/**
 * PRUEBAS REALES DEL SCRAPER
 * Prueba con webs HTML clásicas y SPAs complejas
 */

const UniversalScraper = require('./backend/engine/UniversalScraper');
const path = require('path');
const fs = require('fs').promises;

// Colores para logs
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function log(type, message) {
  const timestamp = new Date().toLocaleTimeString();
  const color = type === 'error' ? colors.red :
                type === 'success' ? colors.green :
                type === 'warning' ? colors.yellow :
                type === 'info' ? colors.blue : colors.cyan;
  
  console.log(`${color}[${timestamp}] ${message}${colors.reset}`);
}

async function testWebsite(name, url, config = {}) {
  console.log(`\n${colors.bright}${colors.cyan}════════════════════════════════════════${colors.reset}`);
  console.log(`${colors.bright}🧪 PRUEBA: ${name}${colors.reset}`);
  console.log(`${colors.cyan}URL: ${url}${colors.reset}`);
  console.log(`${colors.cyan}════════════════════════════════════════${colors.reset}\n`);

  const onProgress = (data) => {
    log(data.type || 'info', data.message || JSON.stringify(data));
  };

  const testConfig = {
    name: name.toLowerCase().replace(/\s+/g, '-'),
    startUrl: url,
    mode: 'normal', // Modo normal para pruebas
    waitUntil: 'networkidle',
    timeout: 90000,
    output: {
      formats: ['html', 'markdown', 'pdf']
    },
    ...config
  };

  const scraper = new UniversalScraper(testConfig, onProgress);

  try {
    const startTime = Date.now();
    const result = await scraper.run();
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);

    console.log(`\n${colors.bright}${colors.green}✅ PRUEBA EXITOSA${colors.reset}`);
    console.log(`${colors.green}   Páginas procesadas: ${result.totalPages}${colors.reset}`);
    console.log(`${colors.green}   Duración: ${duration}s${colors.reset}`);
    console.log(`${colors.green}   Directorio: ${result.outputDir}${colors.reset}`);

    // Verificar archivos generados (buscar en subdirectorios también)
    const htmlDir = path.join(result.outputDir, 'html');
    const mdDir = path.join(result.outputDir, 'md');
    const pdfDir = path.join(result.outputDir, 'pdfs');
    
    let htmlFiles = [];
    let mdFiles = [];
    let pdfFiles = [];
    
    try {
      if (await fs.access(htmlDir).then(() => true).catch(() => false)) {
        htmlFiles = (await fs.readdir(htmlDir)).filter(f => f.endsWith('.html'));
      }
    } catch (e) {}
    
    try {
      if (await fs.access(mdDir).then(() => true).catch(() => false)) {
        mdFiles = (await fs.readdir(mdDir)).filter(f => f.endsWith('.md'));
      }
    } catch (e) {}
    
    try {
      if (await fs.access(pdfDir).then(() => true).catch(() => false)) {
        pdfFiles = (await fs.readdir(pdfDir)).filter(f => f.endsWith('.pdf'));
      }
    } catch (e) {}
    
    // También buscar en el directorio raíz
    const rootFiles = await fs.readdir(result.outputDir);
    htmlFiles = [...htmlFiles, ...rootFiles.filter(f => f.endsWith('.html'))];
    mdFiles = [...mdFiles, ...rootFiles.filter(f => f.endsWith('.md'))];
    pdfFiles = [...pdfFiles, ...rootFiles.filter(f => f.endsWith('.pdf'))];

    console.log(`\n${colors.cyan}📁 Archivos generados:${colors.reset}`);
    console.log(`   HTML: ${htmlFiles.length} archivos`);
    console.log(`   Markdown: ${mdFiles.length} archivos`);
    console.log(`   PDF: ${pdfFiles.length} archivos`);

    // Verificar que hay contenido real
    if (result.totalPages === 0) {
      throw new Error('❌ No se procesó ninguna página');
    }

    if (htmlFiles.length === 0 && mdFiles.length === 0) {
      throw new Error('❌ No se generaron archivos de salida');
    }

    // Verificar tamaño de archivos (deben tener contenido)
    const allFiles = [
      ...htmlFiles.map(f => ({ file: f, dir: htmlDir, type: 'html' })),
      ...mdFiles.map(f => ({ file: f, dir: mdDir, type: 'md' }))
    ];
    
    for (const { file, dir, type } of allFiles.slice(0, 3)) {
      try {
        const filePath = path.join(dir, file);
        const stats = await fs.stat(filePath);
        if (stats.size < 100) {
          log('warning', `⚠️  Archivo ${file} es muy pequeño (${stats.size} bytes)`);
        } else {
          log('info', `✅ ${file}: ${stats.size} bytes`);
        }
      } catch (e) {
        // Intentar en directorio raíz
        try {
          const filePath = path.join(result.outputDir, file);
          const stats = await fs.stat(filePath);
          if (stats.size < 100) {
            log('warning', `⚠️  Archivo ${file} es muy pequeño (${stats.size} bytes)`);
          }
        } catch (e2) {
          // Ignorar
        }
      }
    }

    return { success: true, result, duration };

  } catch (error) {
    console.log(`\n${colors.bright}${colors.red}❌ PRUEBA FALLIDA${colors.reset}`);
    console.log(`${colors.red}   Error: ${error.message}${colors.reset}`);
    console.log(`${colors.red}   Stack: ${error.stack}${colors.reset}`);
    return { success: false, error: error.message };
  } finally {
    await scraper.cleanup();
  }
}

async function runTests() {
  console.log(`${colors.bright}${colors.cyan}
╔══════════════════════════════════════════════════════════╗
║     PRUEBAS REALES DEL SCRAPER UNIVERSAL                 ║
╚══════════════════════════════════════════════════════════╝
${colors.reset}`);

  const results = [];

  // PRUEBA 1: Web HTML clásica
  const test1 = await testWebsite(
    'HTML Clásica',
    'https://example.com',
    {
      waitUntil: 'load',
      timeout: 30000
    }
  );
  results.push({ name: 'HTML Clásica', ...test1 });

  // Esperar un poco entre pruebas
  await new Promise(resolve => setTimeout(resolve, 2000));

  // PRUEBA 2: SPA compleja (SEM)
  const test2 = await testWebsite(
    'SPA Compleja (SEM)',
    'https://guiescliniques.sem.gencat.cat/#/INT',
    {
      waitUntil: 'networkidle',
      timeout: 90000,
      tryInteractive: true
    }
  );
  results.push({ name: 'SPA Compleja', ...test2 });

  // RESUMEN FINAL
  console.log(`\n${colors.bright}${colors.cyan}════════════════════════════════════════${colors.reset}`);
  console.log(`${colors.bright}📊 RESUMEN DE PRUEBAS${colors.reset}`);
  console.log(`${colors.cyan}════════════════════════════════════════${colors.reset}\n`);

  let passed = 0;
  let failed = 0;

  results.forEach((test, idx) => {
    if (test.success) {
      passed++;
      console.log(`${colors.green}✅ ${test.name}: EXITOSA${colors.reset}`);
      if (test.result) {
        console.log(`   Páginas: ${test.result.totalPages} | Duración: ${test.duration}s`);
      }
    } else {
      failed++;
      console.log(`${colors.red}❌ ${test.name}: FALLIDA${colors.reset}`);
      console.log(`   Error: ${test.error}`);
    }
  });

  console.log(`\n${colors.bright}Total: ${results.length} pruebas${colors.reset}`);
  console.log(`${colors.green}Exitosas: ${passed}${colors.reset}`);
  console.log(`${colors.red}Fallidas: ${failed}${colors.reset}`);

  if (failed > 0) {
    console.log(`\n${colors.yellow}⚠️  Hay pruebas fallidas. Revisa los logs arriba.${colors.reset}`);
    process.exit(1);
  } else {
    console.log(`\n${colors.green}✅ Todas las pruebas pasaron correctamente${colors.reset}`);
    process.exit(0);
  }
}

// Ejecutar pruebas
runTests().catch(error => {
  console.error(`${colors.red}FATAL: ${error.message}${colors.reset}`);
  console.error(error.stack);
  process.exit(1);
});

