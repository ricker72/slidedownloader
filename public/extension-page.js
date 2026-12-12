/**
 * SlideDownloader — Extension Landing Page (Modern Redesign)
 *
 * Features:
 * - Dynamic browser cards with install status
 * - VirusTotal integration for security verification
 * - Scroll animations with IntersectionObserver
 * - Hero preview with slide navigation
 * - Auto-detection of user's browser
 * - Smooth scroll for anchor links
 * - Parallax background effects
 */

(async function () {
  "use strict";

  // ============================================================
  // Configuration
  // ============================================================
  const LINKS_URL = "extension-links.json";
  const VT_API_BASE = "/api/virustotal"; // Backend endpoint for VirusTotal
  let linksData = null;

  // ============================================================
  // Utility Functions
  // ============================================================
  function createElement(tag, attributes = {}, children = []) {
    const el = document.createElement(tag);
    Object.entries(attributes).forEach(([key, value]) => {
      if (key === "dataset") {
        Object.entries(value).forEach(([k, v]) => (el.dataset[k] = v));
      } else if (key === "style" && typeof value === "object") {
        Object.assign(el.style, value);
      } else if (key.startsWith("on") && typeof value === "function") {
        el.addEventListener(key.slice(2), value);
      } else {
        el.setAttribute(key, value);
      }
    });
    children.forEach((child) => {
      if (typeof child === "string") {
        el.appendChild(document.createTextNode(child));
      } else if (child instanceof Node) {
        el.appendChild(child);
      }
    });
    return el;
  }

  function svgIcon(name, size = 24) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("class", "icon");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("width", size);
    svg.setAttribute("height", size);
    const use = document.createElementNS(ns, "use");
    use.setAttributeNS("http://www.w3.org/1999/xlink", "href", `#i-${name}`);
    svg.appendChild(use);
    return svg;
  }

  function createElementNS(ns, tag, attributes = {}) {
    const el = document.createElementNS(ns, tag);
    Object.entries(attributes).forEach(([key, value]) => {
      if (key === "href") {
        el.setAttributeNS("http://www.w3.org/1999/xlink", key, value);
      } else {
        el.setAttribute(key, value);
      }
    });
    return el;
  }

  // ============================================================
  // Browser Detection
  // ============================================================
  function detectBrowser() {
    const ua = navigator.userAgent;
    const uaLower = ua.toLowerCase();

    // Brave often identifies as Chrome; no reliable detection without specific APIs
    if (uaLower.includes("edg/") || uaLower.includes("edge/")) return "edge";
    if (uaLower.includes("opr/") || uaLower.includes("opera")) return "opera";
    if (uaLower.includes("vivaldi")) return "vivaldi";
    if (uaLower.includes("firefox")) return "firefox";
    if (uaLower.includes("safari") && !uaLower.includes("chrome") && !uaLower.includes("chromium")) return "safari";
    if (uaLower.includes("chrome") || uaLower.includes("chromium")) return "chrome";
    if (uaLower.includes("brave")) return "brave";

    return "unknown";
  }

  // ============================================================
  // Load Links Configuration
  // ============================================================
  async function loadLinks() {
    try {
      const response = await fetch(LINKS_URL, { cache: "no-cache" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      linksData = await response.json();
    } catch (error) {
      console.warn("[Extension page] No se pudo cargar extension-links.json:", error);
      // Fallback por defecto
      linksData = {
        version: 1,
        status: "prelaunch",
        stores: { chrome: null, firefox: null, edge: null, opera: null, safari: null, vivaldi: null },
        releases: { chromium: null, firefoxSigned: null, source: "https://github.com/ricker72/slidedownloader" },
        compatibility: { chrome: "planned", brave: "planned", edge: "planned", opera: "planned", vivaldi: "planned", firefox: "planned", safari: "planned" }
      };
    }
  }

  // ============================================================
  // VirusTotal Integration
  // ============================================================
  async function loadVirusTotalStats() {
    try {
      const response = await fetch(`${VT_API_BASE}/stats`, { cache: "no-cache" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      updateVirusTotalUI(data);
    } catch (error) {
      console.warn("[Extension page] No se pudieron cargar stats de VirusTotal:", error);
      // Set fallback values
      setVTFallback();
    }
  }

  function updateVirusTotalUI(data) {
    const detectionsEl = document.getElementById("vt-detections");
    const enginesEl = document.getElementById("vt-engines");
    const lastScanEl = document.getElementById("vt-last-scan");

    if (detectionsEl) detectionsEl.textContent = `${data.malicious || 0}/${data.total || 0}`;
    if (enginesEl) enginesEl.textContent = data.total || "—";
    if (lastScanEl && data.lastScan) {
      const date = new Date(data.lastScan);
      lastScanEl.textContent = date.toLocaleDateString("es-ES", {
        year: "numeric", month: "short", day: "numeric"
      });
    }
  }

  function setVTFallback() {
    const detectionsEl = document.getElementById("vt-detections");
    const enginesEl = document.getElementById("vt-engines");
    const lastScanEl = document.getElementById("vt-last-scan");

    if (detectionsEl) detectionsEl.textContent = "0/0";
    if (enginesEl) enginesEl.textContent = "—";
    if (lastScanEl) lastScanEl.textContent = "—";
  }

  // ============================================================
  // Render Install Cards
  // ============================================================
  const BROWSER_INFO = {
    chrome: { name: "Chrome", icon: "chrome", storeName: "Chrome Web Store", storeHint: "Instalación directa", color: "#4285F4" },
    brave: { name: "Brave", icon: "brave", storeName: "Chrome Web Store", storeHint: "Compatible (usa Chrome Web Store)", color: "#FB542B" },
    edge: { name: "Edge", icon: "edge", storeName: "Edge Add-ons", storeHint: "Preferir tienda oficial", color: "#0078D7" },
    opera: { name: "Opera", icon: "opera", storeName: "Opera Add-ons", storeHint: "Preferir tienda oficial", color: "#FF1B2D" },
    vivaldi: { name: "Vivaldi", icon: "vivaldi", storeName: "Chrome Web Store", storeHint: "Ruta Chromium compatible", color: "#EF3939" },
    firefox: { name: "Firefox", icon: "firefox", storeName: "Mozilla Add-ons", storeHint: "XPI firmado por Mozilla", color: "#FF7139" },
    safari: { name: "Safari", icon: "safari", storeName: "App Store", storeHint: "Safari Web Extension", color: "#00A1E4" }
  };

  const ICONS = {
    chrome: "chrome", brave: "brave", edge: "edge",
    opera: "opera", vivaldi: "vivaldi", firefox: "firefox", safari: "safari"
  };

  function getStatusClass(status) {
    switch (status) {
      case "available": return "status-available";
      case "testing": return "status-testing";
      case "planned": return "status-planned";
      case "unavailable": return "status-unavailable";
      default: return "status-planned";
    }
  }

  function getStatusLabel(status) {
    switch (status) {
      case "available": return "Disponible";
      case "testing": return "En pruebas";
      case "planned": return "Próximamente";
      case "unavailable": return "No disponible";
      default: return "Próximamente";
    }
  }

  function renderInstallCard(key, isDetected) {
    const info = BROWSER_INFO[key];
    const compat = linksData?.compatibility?.[key] || "planned";
    const storeUrl = linksData?.stores?.[key];
    const hasStore = typeof storeUrl === "string" && storeUrl.length > 0;

    const card = createElement("article", {
      class: "install-card" + (isDetected ? " install-card--detected" : ""),
      style: isDetected ? "--card-accent: " + info.color + ";" : ""
    }, [
      createElement("div", { class: "install-card__icon" }, [
        createElement("svg", { class: "icon", "aria-hidden": "true", width: "32", height: "32" }, [
          createElementNS("http://www.w3.org/2000/svg", "use", { "href": `#i-${ICONS[key] || "chrome"}` })
        ])
      ]),
      createElement("h3", { class: "install-card__name" }, info.name),
      createElement("span", { class: "install-card__status " + getStatusClass(compat) }, getStatusLabel(compat)),
      createElement("ul", { class: "install-card__features" }, [
        createElement("li", {}, [svgIcon("check"), " Detección de SlideShare y Scribd"]),
        createElement("li", {}, [svgIcon("check"), " Vista previa de diapositivas"]),
        createElement("li", {}, [svgIcon("check"), " PDF, PPTX, DOCX, TXT, MD"]),
        createElement("li", {}, [svgIcon("check"), " Manejo de 429 y límites"])
      ]),
      createElement(
        "a",
        {
          class: "btn btn-primary install-card__action" + (hasStore ? "" : " btn--disabled"),
          href: hasStore ? storeUrl : "#",
          target: hasStore ? "_blank" : "",
          rel: hasStore ? "noopener noreferrer" : "",
          "aria-disabled": hasStore ? "false" : "true",
          onclick: hasStore ? null : (e) => e.preventDefault()
        },
        [hasStore ? `Instalar desde ${info.storeName}` : "Próximamente", hasStore ? svgIcon("external-link", 18) : ""]
      )
    ]);

    return card;
  }

  // ============================================================
  // Render Manual Steps
  // ============================================================
  function renderManualSteps() {
    const steps = [
      { title: "Descarga el archivo", desc: "Obtén el ZIP (Chromium) o XPI (Firefox) desde GitHub Releases." },
      { title: "Abre la página de extensiones", desc: "Chrome: chrome://extensions · Firefox: about:addons · Edge: edge://extensions" },
      { title: "Activa el modo desarrollador", desc: "Interruptor en la esquina superior derecha (Chromium) o engranaje > Depuración (Firefox)." },
      { title: "Arrastra y suelta", desc: "Arrastra el archivo .zip/.xpi a la página de extensiones. Confirma la instalación." },
      { title: "Fija la extensión", desc: "Haz clic en el icono de puzzle > SlideDownloader > Fijar para acceso rápido." }
    ];

    return createElement("div", { class: "manual-steps" }, steps.map((step, i) =>
      createElement("div", { class: "manual-step" }, [
        createElement("span", { class: "manual-step__number" }, String(i + 1)),
        createElement("div", { class: "manual-step__content" }, [
          createElement("h3", {}, step.title),
          createElement("p", {}, step.desc)
        ])
      ])
    ));
  }

  // ============================================================
  // Render FAQ
  // ============================================================
  function renderFAQ() {
    const faqs = [
      {
        q: "¿Cuándo estará disponible en la Chrome Web Store?",
        a: "Actualmente en fase de revisión interna. El estado cambiará a “Disponible” cuando tengamos la URL confirmada. Puedes instalarla manualmente desde GitHub Releases (ver instrucciones arriba)."
      },
      {
        q: "¿Funciona en Brave, Edge, Opera o Vivaldi?",
        a: "Sí, todos son navegadores basados en Chromium y son compatibles técnicamente. Brave y Vivaldi usan la Chrome Web Store; Edge y Opera tienen sus propias tiendas (preferibles para distribución oficial)."
      },
      {
        q: "¿Y en Firefox?",
        a: "La extensión tiene un manifiesto MV3 específico para Firefox (event page + sidebar_action). El XPI se firma mediante Mozilla Add-ons (AMO) antes de distribución pública."
      },
      {
        q: "¿Habrá versión para Safari?",
        a: "Está planificada como Safari Web Extension (empaquetada con Xcode). Requiere macOS para desarrollo y firma. El estado se actualizará cuando pase las pruebas de instalación y descarga en Safari."
      },
      {
        q: "¿La extensión lee mis datos personales o el contenido de las páginas?",
        a: "No. Solo detecta URLs públicas de SlideShare/Scribd en la pestaña activa cuando abres el panel. No accede a cookies, historial, contraseñas ni contenido privado. Ver <a href='/privacy'>Política de privacidad</a>."
      },
      {
        q: "¿Qué formatos soporta exactamente?",
        a: "SlideShare: PDF, PPTX, PPSX, POTX, DOCX, TXT, MD. Scribd: PDF, PPTX, PPSX, POTX, DOCX (máx. 60 páginas, solo si el autor permite la descarga)."
      },
      {
        q: "¿Cómo se gestiona el límite de rate (429)?",
        a: "La extensión muestra un mensaje con los segundos de espera (retryAfter) y no reintenta automáticamente. Tú decides cuándo volver a intentar la descarga."
      }
    ];

    return createElement("div", { class: "faq-list" }, faqs.map((faq) =>
      createElement("details", { class: "faq-item" }, [
        createElement("summary", { class: "faq-question" }, [faq.q, svgIcon("chevron-down", 24)]),
        createElement("div", { class: "faq-answer" }, [createElement("p", {}, faq.a)])
      ])
    ));
  }

  // ============================================================
  // Initialization
  // ============================================================
  async function init() {
    await loadLinks();
    await loadVirusTotalStats();

    const detected = detectBrowser();
    const grid = document.getElementById("install-grid");
    const manual = document.getElementById("manual-steps");
    const faq = document.getElementById("faq-list");

    if (grid) {
      const browsers = Object.keys(BROWSER_INFO);
      // Put detected browser first
      const ordered = [detected, ...browsers.filter((b) => b !== detected)];
      grid.append(...ordered.map((key, i) => renderInstallCard(key, i === 0)));
    }

    if (manual) {
      manual.appendChild(renderManualSteps());
    }

    if (faq) {
      faq.appendChild(renderFAQ());
    }

    // Highlight detected browser card
    const detectedCard = document.querySelector(".install-card--detected");
    if (detectedCard) {
      detectedCard.style.boxShadow = "0 0 0 3px var(--sd-brand), var(--sd-shadow-lg)";
    }
  }

  // ============================================================
  // Scroll Animations (IntersectionObserver)
  // ============================================================
  function initScrollAnimations() {
    const observerOptions = {
      root: null,
      rootMargin: "0px 0px -50px 0px",
      threshold: 0.1
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("animate-in");
          observer.unobserve(entry.target);
        }
      });
    }, observerOptions);

    // Observe all elements with data-animate
    document.querySelectorAll('[data-animate]').forEach(el => {
      observer.observe(el);
    });
  }

  // ============================================================
  // Hero Preview Slide Navigation
  // ============================================================
  function initHeroPreview() {
    const previewSlides = document.querySelectorAll('.preview-slide');
    const prevBtn = document.querySelector('.nav-btn[aria-label="Anterior"]');
    const nextBtn = document.querySelector('.nav-btn[aria-label="Siguiente"]');
    const slideIndicator = document.querySelector('.slide-indicator .current');
    let currentSlide = 0;

    function updateSlide() {
      previewSlides.forEach((slide, i) => {
        slide.classList.toggle('active', i === currentSlide);
      });
      if (slideIndicator) slideIndicator.textContent = currentSlide + 1;
      if (prevBtn) prevBtn.disabled = currentSlide === 0;
      if (nextBtn) nextBtn.disabled = currentSlide === previewSlides.length - 1;
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (currentSlide > 0) {
          currentSlide--;
          updateSlide();
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if (currentSlide < previewSlides.length - 1) {
          currentSlide++;
          updateSlide();
        }
      });
    }

    // Auto-rotate slides
    setInterval(() => {
      currentSlide = (currentSlide + 1) % previewSlides.length;
      updateSlide();
    }, 5000);

    // Keyboard navigation
    document.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' && currentSlide > 0) {
        currentSlide--;
        updateSlide();
      } else if (e.key === 'ArrowRight' && currentSlide < previewSlides.length - 1) {
        currentSlide++;
        updateSlide();
      }
    });
  }

  // ============================================================
  // VirusTotal Rescan Button
  // ============================================================
  function initVirusTotalRescan() {
    const rescanBtn = document.getElementById('vt-rescan');
    if (!rescanBtn) return;

    rescanBtn.addEventListener('click', async () => {
      const originalText = rescanBtn.innerHTML;
      rescanBtn.innerHTML = '<svg class="icon spin" aria-hidden="true"><use href="#i-spark"/></svg> Escaneando...';
      rescanBtn.disabled = true;

      try {
        // This would call your backend to trigger a rescan
        await fetch(`${VT_API_BASE}/rescan`, { method: 'POST' });
        setTimeout(() => location.reload(), 2000);
      } catch (e) {
        rescanBtn.innerHTML = originalText;
        rescanBtn.disabled = false;
      }
    });
  }

  // ============================================================
  // Smooth Scroll for Anchor Links
  // ============================================================
  function initSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
      anchor.addEventListener('click', function(e) {
        const targetId = this.getAttribute('href');
        if (targetId === '#') return;
        const target = document.querySelector(targetId);
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });
  }

  // ============================================================
   // Parallax Effect for Hero Orbs
   // ============================================================
  function initParallax() {
    let ticking = false;

    function updateParallax() {
      const scrollY = window.scrollY;
      const orbs = document.querySelectorAll('.orb');
      orbs.forEach((orb, i) => {
        const speed = 0.15 + (i * 0.05);
        orb.style.transform = `translate3d(0, ${scrollY * speed}px, 0) scale(1)`;
      });
      ticking = false;
    }

    window.addEventListener('scroll', () => {
      if (!ticking) {
        requestAnimationFrame(updateParallax);
        ticking = true;
      }
    }, { passive: true });
  }

  // ============================================================
  // Hero Preview Auto-rotate
  // ============================================================
  function initHeroPreviewAutoRotate() {
    const previewSlides = document.querySelectorAll('.preview-slide');
    if (previewSlides.length === 0) return;

    let currentSlide = 0;
    const prevBtn = document.querySelector('.nav-btn[aria-label="Anterior"]');
    const nextBtn = document.querySelector('.nav-btn[aria-label="Siguiente"]');
    const slideIndicator = document.querySelector('.slide-indicator .current');

    function updateSlide() {
      previewSlides.forEach((slide, i) => {
        slide.classList.toggle('active', i === currentSlide);
      });
      if (slideIndicator) slideIndicator.textContent = currentSlide + 1;
      if (prevBtn) prevBtn.disabled = currentSlide === 0;
      if (nextBtn) nextBtn.disabled = currentSlide === previewSlides.length - 1;
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (currentSlide > 0) {
          currentSlide--;
          updateSlide();
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if (currentSlide < previewSlides.length - 1) {
          currentSlide++;
          updateSlide();
        }
      });
    }

    // Auto-rotate slides
    setInterval(() => {
      currentSlide = (currentSlide + 1) % previewSlides.length;
      updateSlide();
    }, 5000);

    // Keyboard navigation
    document.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' && currentSlide > 0) {
        currentSlide--;
        updateSlide();
      } else if (e.key === 'ArrowRight' && currentSlide < previewSlides.length - 1) {
        currentSlide++;
        updateSlide();
      }
    });
  }

  // ============================================================
  // Boot
  // ============================================================
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", async () => {
      await init();
      initScrollAnimations();
      initHeroPreview();
      initHeroPreviewAutoRotate();
      initVirusTotalRescan();
      initSmoothScroll();
      initParallax();
    });
  } else {
    (async () => {
      await init();
      initScrollAnimations();
      initHeroPreview();
      initHeroPreviewAutoRotate();
      initVirusTotalRescan();
      initSmoothScroll();
      initParallax();
    })();
  }
})();