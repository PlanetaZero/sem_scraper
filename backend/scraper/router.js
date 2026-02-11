/**
 * FASE 1 - CORE ROBUSTO
 * Descubridor de rutas internas para SPAs
 * Maneja rutas hash (#/) y history API
 */

const RegexValidator = require('../utils/regexValidator');

class RouteDiscoverer {
  constructor(page, onProgress = null) {
    this.page = page;
    this.onProgress = onProgress || (() => {});
  }

  /**
   * Descubre rutas internas desde la página actual
   * Solo rutas del mismo dominio
   */
  async discoverInternalRoutes(baseUrl, options = {}) {
    const {
      sameDomainOnly = true,
      includeHashRoutes = true,
      maxRoutes = 100
    } = options;

    this.onProgress({
      type: 'info',
      message: 'Descubriendo rutas internas...'
    });

    try {
      const urlObj = new URL(baseUrl);
      const baseOrigin = urlObj.origin;
      const basePathname = urlObj.pathname;

      // Extraer enlaces desde el DOM
      const links = await this.extractLinks(baseOrigin, includeHashRoutes);

      // Filtrar según criterios
      let filtered = links;

      if (sameDomainOnly) {
        filtered = filtered.filter(link => {
          try {
            const linkUrl = new URL(link);
            return linkUrl.origin === baseOrigin;
          } catch (e) {
            return false;
          }
        });
      }

      // Limitar número de rutas
      if (maxRoutes && filtered.length > maxRoutes) {
        filtered = filtered.slice(0, maxRoutes);
        this.onProgress({
          type: 'warning',
          message: `Límite de rutas alcanzado: ${maxRoutes}`
        });
      }

      // Eliminar duplicados
      const unique = [...new Set(filtered)];

      this.onProgress({
        type: 'success',
        message: `Encontradas ${unique.length} rutas internas`
      });

      return unique;

    } catch (error) {
      this.onProgress({
        type: 'error',
        message: `Error descubriendo rutas: ${error.message}`
      });
      return [];
    }
  }

  /**
   * Extrae enlaces del DOM de forma segura
   * Maneja frames desprendidos
   * Mejorado para SPAs: detecta enlaces hash, botones con rutas, etc.
   */
  async extractLinks(baseOrigin, includeHashRoutes = true) {
    try {
      // Esperar a que la SPA cargue completamente
      await safeWaitForTimeout(this.page, 3000);
      
      // Intentar expandir menús y elementos colapsables
      try {
        await this.page.evaluate(() => {
          // Hacer clic en elementos que puedan expandir menús
          const expandButtons = document.querySelectorAll('[aria-expanded="false"], .menu-toggle, .nav-toggle, [class*="expand"], [class*="menu"]');
          expandButtons.forEach(btn => {
            try {
              if (btn.offsetParent !== null) { // Solo si es visible
                btn.click();
              }
            } catch (e) {}
          });
        });
        await safeWaitForTimeout(this.page, 2000);
      } catch (e) {
        // Ignorar errores al expandir menús
      }
      
      // Hacer scroll para cargar contenido lazy
      await this.page.evaluate(() => {
        window.scrollTo(0, document.body.scrollHeight);
      });
      await safeWaitForTimeout(this.page, 2000);
      await this.page.evaluate(() => {
        window.scrollTo(0, 0);
      });
      await safeWaitForTimeout(this.page, 1000);

      const links = await this.page.evaluate(({ origin, includeHash }) => {
        if (!document || !document.body) {
          return [];
        }

        const routes = new Set();
        const currentUrl = window.location.href;
        const currentHash = window.location.hash;

        // 1. Extraer enlaces <a href> (incluyendo los que están ocultos o en menús)
        const anchors = Array.from(document.querySelectorAll('a[href], [role="link"][href]'));
        anchors.forEach(a => {
          try {
            const href = a.getAttribute('href');
            if (!href || href === '#' || href === 'javascript:void(0)' || href.trim() === '') return;

            // Resolver URL
            let url;
            try {
              // Si empieza con #, construir URL completa
              if (href.startsWith('#')) {
                url = new URL(currentUrl.split('#')[0] + href);
              } else {
                url = new URL(href, currentUrl);
              }
            } catch (e) {
              return;
            }

            // Filtrar por origen
            if (url.origin !== origin) return;

            // Normalizar URL
            let normalizedUrl;
            if (url.hash && url.hash.length > 1) {
              // Ruta hash: mantener hash completo
              normalizedUrl = url.origin + url.pathname + url.hash;
            } else {
              normalizedUrl = url.origin + url.pathname + (url.search || '');
            }

            // Incluir o excluir rutas hash según configuración
            if (!includeHash && normalizedUrl.includes('#')) {
              return;
            }

            routes.add(normalizedUrl);
          } catch (e) {
            // Ignorar enlaces inválidos
          }
        });

        // 2. Extraer rutas de elementos con data-route, ng-href, router-link, etc.
        const routeElements = Array.from(document.querySelectorAll(
          '[data-route], [ng-href], [router-link], [href*="#/"], [ng-click*="route"], [onclick*="route"], [data-href]'
        ));
        routeElements.forEach(el => {
          try {
            const route = el.getAttribute('data-route') || 
                         el.getAttribute('ng-href') || 
                         el.getAttribute('router-link') ||
                         el.getAttribute('data-href') ||
                         el.getAttribute('href') ||
                         (el.getAttribute('ng-click') && el.getAttribute('ng-click').match(/['"]([^'"]+)['"]/)?.[1]) ||
                         (el.getAttribute('onclick') && el.getAttribute('onclick').match(/['"]([^'"]+)['"]/)?.[1]);
            
            if (!route || !route.includes('#')) return;

            // Construir URL completa con hash
            let normalizedUrl;
            if (route.startsWith('#')) {
              normalizedUrl = origin + route;
            } else if (route.startsWith('http')) {
              const url = new URL(route);
              if (url.origin === origin) {
                normalizedUrl = url.href;
              } else {
                return;
              }
            } else {
              normalizedUrl = origin + '/' + route.replace(/^\/+/, '');
            }

            if (normalizedUrl.includes('#')) {
              routes.add(normalizedUrl);
            }
          } catch (e) {
            // Ignorar
          }
        });

        // 3. Extraer rutas del router de Angular/Vue/React si están disponibles
        try {
          // Angular: window.ng
          if (window.ng && window.ng.probe) {
            const rootComponent = document.querySelector('[ng-version]');
            if (rootComponent) {
              // Intentar obtener rutas del router
              const router = window.ng.probe(rootComponent).injector.get(window.ng.router?.Router);
              if (router && router.config) {
                router.config.forEach(route => {
                  if (route.path) {
                    const routeUrl = origin + '/#' + route.path;
                    routes.add(routeUrl);
                  }
                });
              }
            }
          }

          // Vue Router
          if (window.__VUE__ || window.Vue) {
            // Las rutas de Vue suelen estar en el DOM como router-link
            // Ya las capturamos arriba
          }

          // React Router
          if (window.__REACT_DEVTOOLS_GLOBAL_HOOK__) {
            // Las rutas de React suelen estar en el DOM
            // Ya las capturamos arriba
          }
        } catch (e) {
          // Ignorar errores al acceder a routers
        }

        return Array.from(routes);

      }, { origin: baseOrigin, includeHash: includeHashRoutes });

      this.onProgress({
        type: 'info',
        message: `Extraídos ${links.length} enlaces del DOM`
      });

      return links;

    } catch (error) {
      // Si el frame se desprendió, retornar array vacío
      if (error.message.includes('detached') || error.message.includes('desprendido')) {
        this.onProgress({
          type: 'warning',
          message: 'Frame desprendido al extraer enlaces, reintentando...'
        });
        return [];
      }
      throw error;
    }
  }

  /**
   * Filtra rutas según patrones
   */
  filterRoutes(routes, includePatterns = [], excludePatterns = []) {
    let filtered = [...routes];

    // Aplicar patrones de exclusión
    if (excludePatterns.length > 0) {
      filtered = filtered.filter(route => {
        return !excludePatterns.some(pattern => {
          // ✅ SEGURO: Validar regex antes de usar (previene ReDoS)
          const validation = RegexValidator.validate(pattern);
          if (!validation.valid) {
            this.onProgress({
              type: 'warning',
              message: `Patrón regex peligroso rechazado: ${pattern} - ${validation.error}`
            });
            return false;
          }
          try {
            return validation.pattern.test(route);
          } catch (e) {
            return false;
          }
        });
      });
    }

    // Aplicar patrones de inclusión (si se especifican)
    if (includePatterns.length > 0) {
      filtered = filtered.filter(route => {
        return includePatterns.some(pattern => {
          // ✅ SEGURO: Validar regex antes de usar (previene ReDoS)
          const validation = RegexValidator.validate(pattern);
          if (!validation.valid) {
            this.onProgress({
              type: 'warning',
              message: `Patrón regex peligroso rechazado: ${pattern} - ${validation.error}`
            });
            return false;
          }
          try {
            return validation.pattern.test(route);
          } catch (e) {
            return false;
          }
        });
      });
    }

    return filtered;
  }
}

module.exports = RouteDiscoverer;

