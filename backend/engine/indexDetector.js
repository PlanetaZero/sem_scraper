/**
 * DETECTOR DE PÁGINAS ÍNDICE
 * Detecta automáticamente si una página es un índice (lista de enlaces)
 * o contenido real, usando heurísticas universales
 */

const { safeEvaluate, safeWaitForTimeout } = require('../utils/pageHelpers');

class IndexDetector {
  constructor(page, onProgress = null) {
    this.page = page;
    this.onProgress = onProgress || (() => {});
  }

  /**
   * Detecta si una página es un índice basándose en heurísticas
   * @returns {Promise<{isIndex: boolean, confidence: number, reasons: string[]}>}
   */
  async detect() {
    if (!this.page) {
      throw new Error('Page no válido para detección');
    }

    try {
      const metrics = await this.analyzePage();
      const result = this.evaluateMetrics(metrics);
      
      this.onProgress({
        type: 'info',
        message: `[INDEX-DETECTOR] ${result.isIndex ? 'ÍNDICE' : 'CONTENIDO'} detectado (confianza: ${(result.confidence * 100).toFixed(0)}%)`
      });

      return result;
    } catch (error) {
      this.onProgress({
        type: 'error',
        message: `[INDEX-DETECTOR] Error: ${error.message}`
      });
      // Por defecto, asumir que es contenido si falla la detección
      return {
        isIndex: false,
        confidence: 0.5,
        reasons: ['Error en detección, asumiendo contenido']
      };
    }
  }

  /**
   * Analiza la página y extrae métricas
   */
  async analyzePage() {
    return await safeEvaluate(this.page, () => {
      // Contar elementos clave
      const links = document.querySelectorAll('a[href]');
      const internalLinks = Array.from(links).filter(a => {
        const href = a.getAttribute('href') || '';
        return href.startsWith('/') || 
               href.startsWith('#') || 
               href.startsWith('./') ||
               (href.startsWith('http') && new URL(href, window.location.href).hostname === window.location.hostname);
      });

      const lists = document.querySelectorAll('ul, ol');
      const paragraphs = document.querySelectorAll('p');
      const headings = document.querySelectorAll('h1, h2, h3, h4, h5, h6');

      // Calcular longitudes de texto
      const bodyText = document.body.innerText || '';
      const mainText = bodyText.replace(/\s+/g, ' ').trim();
      const textLength = mainText.length;

      // Contar enlaces en listas
      const linksInLists = Array.from(lists).reduce((count, list) => {
        return count + list.querySelectorAll('a').length;
      }, 0);

      // Contar párrafos largos (> 200 caracteres)
      const longParagraphs = Array.from(paragraphs).filter(p => {
        const text = (p.innerText || '').trim();
        return text.length > 200;
      }).length;

      // Calcular ratio enlaces/texto
      const linkTextRatio = textLength > 0 ? internalLinks.length / textLength : 0;

      // Contar enlaces repetitivos (mismo patrón de URL)
      const linkPatterns = {};
      internalLinks.forEach(link => {
        const href = link.getAttribute('href') || '';
        const pattern = href.split('/').slice(0, 3).join('/'); // Primeros niveles
        linkPatterns[pattern] = (linkPatterns[pattern] || 0) + 1;
      });
      const repetitivePatterns = Object.values(linkPatterns).filter(count => count > 3).length;

      // Verificar si hay estructura de tabla de contenidos
      const tocIndicators = [
        'table of contents',
        'índice',
        'contenido',
        'navegación',
        'menú',
        'enlaces',
        'páginas'
      ];
      const hasTocText = tocIndicators.some(indicator => 
        bodyText.toLowerCase().includes(indicator.toLowerCase())
      );

      // Verificar si hay muchos enlaces agrupados
      const linkDensity = internalLinks.length / Math.max(1, textLength / 100); // Enlaces por cada 100 caracteres

      return {
        totalLinks: links.length,
        internalLinks: internalLinks.length,
        linksInLists: linksInLists.length,
        lists: lists.length,
        paragraphs: paragraphs.length,
        longParagraphs: longParagraphs,
        headings: headings.length,
        textLength: textLength,
        linkTextRatio: linkTextRatio,
        linkDensity: linkDensity,
        repetitivePatterns: repetitivePatterns,
        hasTocText: hasTocText,
        linksInListsRatio: linksInLists.length / Math.max(1, internalLinks.length)
      };
    });
  }

  /**
   * Evalúa las métricas y determina si es índice
   */
  evaluateMetrics(metrics) {
    const reasons = [];
    let indexScore = 0;
    let contentScore = 0;

    // Heurística 1: Ratio enlaces/texto alto
    if (metrics.linkTextRatio > 0.01) { // Más de 1 enlace por cada 100 caracteres
      indexScore += 0.3;
      reasons.push(`Ratio enlaces/texto alto (${metrics.linkTextRatio.toFixed(4)})`);
    } else {
      contentScore += 0.2;
    }

    // Heurística 2: Muchos enlaces en listas
    if (metrics.linksInListsRatio > 0.6) { // Más del 60% de enlaces están en listas
      indexScore += 0.25;
      reasons.push(`Enlaces agrupados en listas (${(metrics.linksInListsRatio * 100).toFixed(0)}%)`);
    } else {
      contentScore += 0.15;
    }

    // Heurística 3: Pocos párrafos largos
    if (metrics.longParagraphs < 2 && metrics.paragraphs > 0) {
      indexScore += 0.2;
      reasons.push(`Pocos párrafos largos (${metrics.longParagraphs})`);
    } else if (metrics.longParagraphs >= 3) {
      contentScore += 0.25;
      reasons.push(`Múltiples párrafos largos (${metrics.longParagraphs})`);
    }

    // Heurística 4: Muchas listas
    if (metrics.lists > 2 && metrics.lists > metrics.paragraphs * 0.5) {
      indexScore += 0.15;
      reasons.push(`Predominio de listas (${metrics.lists} listas vs ${metrics.paragraphs} párrafos)`);
    } else {
      contentScore += 0.15;
    }

    // Heurística 5: Patrones repetitivos en URLs
    if (metrics.repetitivePatterns > 0) {
      indexScore += 0.1;
      reasons.push(`Patrones repetitivos en URLs detectados`);
    }

    // Heurística 6: Texto indicador de TOC
    if (metrics.hasTocText) {
      indexScore += 0.1;
      reasons.push(`Texto indicador de índice encontrado`);
    }

    // Heurística 7: Densidad de enlaces
    if (metrics.linkDensity > 0.5) { // Más de 0.5 enlaces por cada 100 caracteres
      indexScore += 0.15;
      reasons.push(`Alta densidad de enlaces (${metrics.linkDensity.toFixed(2)})`);
    } else {
      contentScore += 0.1;
    }

    // Normalizar scores
    const totalScore = indexScore + contentScore;
    const indexConfidence = totalScore > 0 ? indexScore / totalScore : 0.5;

    const isIndex = indexConfidence > 0.6; // Umbral de 60%

    return {
      isIndex: isIndex,
      confidence: indexConfidence,
      reasons: reasons.length > 0 ? reasons : ['Sin indicadores claros'],
      metrics: metrics
    };
  }

  /**
   * Extrae enlaces internos relevantes de una página índice
   * Mejorado para SPAs: espera contenido dinámico, hace scroll, detecta hash routes
   * @returns {Promise<Array<{url: string, title: string, text: string}>>}
   */
  async extractIndexLinks(baseUrl) {
    if (!this.page) {
      throw new Error('Page no válido');
    }

    try {
      const baseUrlObj = new URL(baseUrl);
      
      // Esperar a que el contenido dinámico se cargue (especialmente para SPAs)
      this.onProgress({
        type: 'info',
        message: '[INDEX-DETECTOR] Esperando carga completa de contenido dinámico...'
      });

      // Esperar networkidle + timeout adicional para contenido lazy
      try {
        await this.page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
        await safeWaitForTimeout(this.page, 2000); // Espera adicional para SPAs
      } catch (e) {
        // Continuar aunque no esté completamente idle
      }

      // Hacer scroll para cargar contenido lazy-loaded
      this.onProgress({
        type: 'info',
        message: '[INDEX-DETECTOR] Haciendo scroll para cargar contenido lazy...'
      });
      
      await this.scrollPageForLazyContent();

      // Expandir menús/collapsibles si existen
      await this.expandCollapsibleElements();

      // Extraer enlaces después de la carga completa
      const links = await safeEvaluate(this.page, (baseHostname, baseOrigin) => {
        const extracted = [];

        // 1. Buscar enlaces tradicionales <a href>
        const allLinks = document.querySelectorAll('a[href]');
        allLinks.forEach(link => {
          const href = link.getAttribute('href');
          if (!href) return;

          const text = (link.innerText || link.textContent || '').trim();
          
          // Resolver URL relativa
          let fullUrl;
          try {
            fullUrl = new URL(href, window.location.href);
          } catch (e) {
            return; // URL inválida
          }

          // Solo enlaces internos (incluyendo hash routes para SPAs)
          if (fullUrl.hostname === baseHostname || 
              fullUrl.hostname === window.location.hostname ||
              (href.startsWith('#') && window.location.hostname === baseHostname)) {
            extracted.push({
              url: fullUrl.href,
              title: text || href,
              text: text,
              type: 'link'
            });
          }
        });

        // 2. Buscar enlaces de SPA frameworks (router-link, [data-route], etc.)
        const spaLinks = document.querySelectorAll('[router-link], [data-route], [ng-href], [href*="#/"]');
        spaLinks.forEach(link => {
          let href = link.getAttribute('href') || 
                     link.getAttribute('router-link') || 
                     link.getAttribute('data-route') ||
                     link.getAttribute('ng-href');
          
          if (!href) return;

          // Si es ruta relativa de SPA, construir URL completa con hash
          if (href.startsWith('/') || href.startsWith('#/')) {
            if (!href.startsWith('#')) {
              href = '#' + href;
            }
            href = baseOrigin + href;
          }

          const text = (link.innerText || link.textContent || link.getAttribute('title') || '').trim();
          
          try {
            const fullUrl = new URL(href, window.location.href);
            if (fullUrl.hostname === baseHostname || fullUrl.hostname === window.location.hostname) {
              extracted.push({
                url: fullUrl.href,
                title: text || href,
                text: text,
                type: 'spa-route'
              });
            }
          } catch (e) {
            // URL inválida, continuar
          }
        });

        // 3. Buscar enlaces en atributos data-* (común en SPAs modernas)
        const dataLinkElements = document.querySelectorAll('[data-href], [data-url], [data-link]');
        dataLinkElements.forEach(element => {
          const href = element.getAttribute('data-href') || 
                       element.getAttribute('data-url') || 
                       element.getAttribute('data-link');
          
          if (!href) return;

          const text = (element.innerText || element.textContent || element.getAttribute('title') || '').trim();
          
          try {
            let fullUrl;
            if (href.startsWith('#') || href.startsWith('/')) {
              // Es una ruta de SPA, construir URL completa
              const spaHref = href.startsWith('#') ? href : '#' + href;
              fullUrl = new URL(baseOrigin + spaHref);
            } else {
              fullUrl = new URL(href, window.location.href);
            }

            if (fullUrl.hostname === baseHostname || fullUrl.hostname === window.location.hostname) {
              extracted.push({
                url: fullUrl.href,
                title: text || href,
                text: text,
                type: 'data-link'
              });
            }
          } catch (e) {
            // URL inválida, continuar
          }
        });

        // 4. Buscar elementos clickables que puedan ser rutas (SPAs con event listeners)
        // Solo si hay pocos enlaces tradicionales (indicador de SPA)
        if (allLinks.length < 5) {
          const clickableElements = document.querySelectorAll('[onclick*="route"], [onclick*="navigate"], [ng-click], [@click]');
          clickableElements.forEach(element => {
            const onclick = element.getAttribute('onclick') || '';
            const text = (element.innerText || element.textContent || '').trim();
            
            // Intentar extraer URL de onclick
            const urlMatch = onclick.match(/(['"])(#?\/[^'"]+)\1/) || onclick.match(/(['"])([^'"]+\/[^'"]+)\1/);
            if (urlMatch && urlMatch[2]) {
              let href = urlMatch[2];
              if (href.startsWith('/') && !href.startsWith('#/')) {
                href = '#' + href;
              }
              
              try {
                const fullUrl = new URL(baseOrigin + (href.startsWith('#') ? href : '#' + href));
                extracted.push({
                  url: fullUrl.href,
                  title: text || href,
                  text: text,
                  type: 'clickable'
                });
              } catch (e) {
                // URL inválida, continuar
              }
            }
          });
        }

        return extracted;
      }, baseUrlObj.hostname, baseUrlObj.origin);

      // Filtrar y normalizar
      const normalized = this.normalizeLinks(links, baseUrl);
      
      this.onProgress({
        type: 'info',
        message: `[INDEX-DETECTOR] Extraídos ${normalized.length} enlaces internos (${links.length} antes de normalizar)`
      });

      return normalized;
    } catch (error) {
      this.onProgress({
        type: 'error',
        message: `[INDEX-DETECTOR] Error extrayendo enlaces: ${error.message}`
      });
      return [];
    }
  }

  /**
   * Hace scroll en la página para cargar contenido lazy-loaded
   */
  async scrollPageForLazyContent() {
    try {
      await safeEvaluate(this.page, async () => {
        const scrollHeight = document.documentElement.scrollHeight;
        const viewportHeight = window.innerHeight;
        const maxScrolls = Math.ceil(scrollHeight / viewportHeight) || 5;
        
        for (let i = 0; i < Math.min(maxScrolls, 10); i++) {
          window.scrollTo(0, i * viewportHeight);
          await new Promise(resolve => setTimeout(resolve, 500)); // Esperar entre scrolls
        }
        
        // Volver arriba
        window.scrollTo(0, 0);
        await new Promise(resolve => setTimeout(resolve, 500));
      });

      // Esperar después del scroll
      await safeWaitForTimeout(this.page, 1000);
    } catch (e) {
      // Ignorar errores de scroll
      this.onProgress({
        type: 'warning',
        message: `[INDEX-DETECTOR] Error en scroll (continuando): ${e.message}`
      });
    }
  }

  /**
   * Expande elementos colapsables (menús, accordions, etc.)
   */
  async expandCollapsibleElements() {
    try {
      await safeEvaluate(this.page, () => {
        // Buscar y expandir elementos colapsables comunes
        const selectors = [
          '[aria-expanded="false"]',
          '.collapse:not(.show)',
          '.collapsed',
          '[data-toggle="collapse"]',
          'details:not([open])'
        ];

        selectors.forEach(selector => {
          const elements = document.querySelectorAll(selector);
          elements.forEach(el => {
            try {
              if (el.tagName === 'DETAILS') {
                el.open = true;
              } else if (el.hasAttribute('aria-expanded')) {
                el.setAttribute('aria-expanded', 'true');
                el.click();
              } else if (el.classList.contains('collapse')) {
                el.classList.add('show');
              } else if (el.hasAttribute('data-toggle')) {
                el.click();
              }
            } catch (e) {
              // Ignorar errores individuales
            }
          });
        });
      });

      // Esperar a que se expandan
      await safeWaitForTimeout(this.page, 1000);
    } catch (e) {
      // Ignorar errores
      this.onProgress({
        type: 'warning',
        message: `[INDEX-DETECTOR] Error expandiendo elementos (continuando): ${e.message}`
      });
    }
  }

  /**
   * Normaliza y filtra enlaces
   * Mejorado para manejar hash routes de SPAs
   */
  normalizeLinks(links, baseUrl) {
    const seen = new Set();
    const normalized = [];
    const baseUrlObj = new URL(baseUrl);

    for (const link of links) {
      try {
        let url = new URL(link.url);
        
        // Para SPAs con hash routes, mantener el hash pero normalizar el resto
        const isHashRoute = url.hash && url.hash.startsWith('#/');
        const isSameOrigin = url.hostname === baseUrlObj.hostname;
        
        // Normalizar URL pero mantener hash routes de SPAs
        if (!isHashRoute) {
          url.hash = ''; // Eliminar fragmentos no-route
        }
        
        // Eliminar parámetros de tracking comunes
        const trackingParams = ['utm_source', 'utm_medium', 'utm_campaign', 'fbclid', 'gclid', '_ga', 'ref'];
        trackingParams.forEach(param => {
          url.searchParams.delete(param);
        });

        const cleanUrl = url.toString();
        
        // Para hash routes, también crear versión sin query params para comparación
        const comparisonUrl = isHashRoute 
          ? `${url.origin}${url.pathname}${url.hash}`
          : cleanUrl;

        // Evitar duplicados (comparar también versiones con/sin query params)
        if (seen.has(cleanUrl) || seen.has(comparisonUrl)) {
          continue;
        }
        seen.add(cleanUrl);
        if (isHashRoute) {
          seen.add(comparisonUrl);
        }

        // Filtrar enlaces no relevantes
        if (this.isRelevantLink(link, baseUrl, isHashRoute)) {
          normalized.push({
            url: cleanUrl,
            title: link.title || link.text || cleanUrl,
            text: link.text || ''
          });
        }
      } catch (e) {
        // URL inválida, saltar
        continue;
      }
    }

    return normalized;
  }

  /**
   * Determina si un enlace es relevante para scraping
   * Mejorado para aceptar hash routes de SPAs
   */
  isRelevantLink(link, baseUrl, isHashRoute = false) {
    const url = link.url.toLowerCase();
    const title = (link.title || '').toLowerCase();
    const text = (link.text || '').toLowerCase();

    // Para hash routes de SPAs, ser más permisivo
    if (isHashRoute) {
      // Aceptar hash routes incluso sin texto si tienen patrón de ruta válido
      const hashRoutePattern = /#\/[a-z0-9\-_\/]+/i;
      if (hashRoutePattern.test(url) && !url.match(/#(top|bottom|main|skip)/i)) {
        return true;
      }
    }

    // Excluir tipos de archivo comunes
    const excludedExtensions = ['.pdf', '.jpg', '.jpeg', '.png', '.gif', '.zip', '.exe', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx'];
    if (excludedExtensions.some(ext => url.endsWith(ext))) {
      return false;
    }

    // Excluir enlaces muy cortos o vacíos (pero permitir hash routes)
    if (!isHashRoute && title.length < 2 && text.length < 2) {
      return false;
    }

    // Excluir enlaces comunes no relevantes
    const excludedPatterns = [
      'javascript:',
      'mailto:',
      'tel:',
      '#top',
      '#bottom',
      '#main',
      '#skip',
      'login',
      'logout',
      'register',
      'signup',
      'sign-in',
      'sign-out'
    ];

    if (excludedPatterns.some(pattern => url.includes(pattern) || title.includes(pattern))) {
      return false;
    }

    // Excluir anchors simples (sin ruta)
    if (url.match(/#[^/]+$/) && !isHashRoute) {
      return false;
    }

    return true;
  }
}

module.exports = IndexDetector;

