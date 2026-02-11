const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({
    headless: true
  });

  const page = await browser.newPage();

  await page.goto(
    'https://guiescliniques.sem.gencat.cat/#/INT',
    { waitUntil: 'networkidle2' }
  );

  // Esperar a que el contenido real esté cargado
  await page.waitForFunction(() => {
    return document.body.innerText.length > 1000;
  }, { timeout: 60000 });

  // Generar PDF
  await page.pdf({
    path: 'guies_sem_INT.pdf',
    format: 'A4',
    printBackground: true
  });

  await browser.close();
})();


