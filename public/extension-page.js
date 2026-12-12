/**
 * SlideDownloader — Extension Landing Page
 *
 * Detecta el navegador del usuario y muestra el estado de disponibilidad.
 * Los enlaces nulos se deshabilitan y muestran "Próximamente".
 * El usuario siempre confirma la acción; no hay auto-navegación a tiendas.
 */
(async function () {
  "use strict";

  const LINKS_URL = "extension-links.json";
  let linksData = null;

  // ============================================================
  // Helpers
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

  // ============================================================
  // Detección de navegador (best effort, no confiable al 100%)
  // ============================================================
  function detectBrowser() {
    const ua = navigator.userAgent;
    const uaLower = ua.toLowerCase();

    // Brave a menudo se identifica como Chrome; no hay detección fiable sin API específicas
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
  // Cargar configuración de enlaces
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
        stores: { chrome: null, firefox: null, edge: null, opera: null, safari: null },
        releases: { chromium: null, firefoxSigned: null, source: "https://github.com/ricker72/slidedownloader" },
        compatibility: { chrome: "planned", brave: "planned", edge: "planned", opera: "planned", vivaldi: "planned", firefox: "planned", safari: "planned" }
      };
    }
  }

  // ============================================================
  // Renderizado de tarjetas de navegadores
  // ============================================================
  const BROWSER_INFO = {
    chrome: { name: "Chrome", icon: "chrome", storeName: "Chrome Web Store", storeHint: "Instalación directa" },
    brave: { name: "Brave", icon: "brave", storeName: "Chrome Web Store", storeHint: "Compatible (usa Chrome Web Store)" },
    edge: { name: "Edge", icon: "edge", storeName: "Edge Add-ons", storeHint: "Preferir tienda oficial" },
    opera: { name: "Opera", icon: "opera", storeName: "Opera Add-ons", storeHint: "Preferir tienda oficial" },
    vivaldi: { name: "Vivaldi", icon: "vivaldi", storeName: "Chrome Web Store", storeHint: "Ruta Chromium compatible" },
    firefox: { name: "Firefox", icon: "firefox", storeName: "Mozilla Add-ons", storeHint: "XPI firmado por Mozilla" },
    safari: { name: "Safari", icon: "safari", storeName: "App Store", storeHint: "Safari Web Extension" }
  };

  const ICONS = {
    chrome: "chrome",
    brave: "brave",
    edge: "edge",
    opera: "opera",
    vivaldi: "vivaldi",
    firefox: "firefox",
    safari: "safari"
  };

  function getStatusClass(status) {
    switch (status) {
      case "available": return "browser-card__status--available";
      case "testing": return "browser-card__status--testing";
      case "planned": return "browser-card__status--planned";
      case "unavailable": return "browser-card__status--unavailable";
      default: return "browser-card__status--planned";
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

  function renderBrowserCard(key, isDetected) {
    const info = BROWSER_INFO[key];
    const compat = linksData?.compatibility?.[key] || "planned";
    const storeUrl = linksData?.stores?.[key];
    const hasStore = typeof storeUrl === "string" && storeUrl.length > 0;

    const card = createElement("article", { class: "browser-card" + (isDetected ? " browser-card--detected" : "") }, [
      createElement("div", { class: "browser-card__icon" }, [createElement("svg", { class: "icon", "aria-hidden": "true", width: "32", height: "32" }, [createElementNS("http://www.w3.org/2000/svg", "use", { "href": `#i-${ICONS[key] || "chrome"}` })])]),
      createElement("h3", { class: "browser-card__name" }, info.name),
      createElement("span", { class: "browser-card__status " + getStatusClass(compat) }, getStatusLabel(compat)),
      createElement("ul", { class: "browser-card__features" }, [
        createElement("li", {}, [svgIcon("check"), " Detección de SlideShare y Scribd"]),
        createElement("li", {}, [svgIcon("check"), " Vista previa de diapositivas"]),
        createElement("li", {}, [svgIcon("check"), " PDF, PPTX, DOCX, TXT, MD"]),
        createElement("li", {}, [svgIcon("check"), " Manejo de 429 y límites"])
      ]),
      createElement(
        "a",
        {
          class: "btn " + (hasStore ? "btn--primary" : "btn--disabled"),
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
  // Renderizado de pasos de instalación manual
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
  // Renderizado de FAQ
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
        createElement("summary", { class: "faq-question" }, [faq.q, svgIcon("chevron-down", 20)]),
        createElement("div", { class: "faq-answer" }, [createElement("p", {}, faq.a)])
      ])
    ));
  }

  // ============================================================
  // Inicialización
  // ============================================================
  async function init() {
    await loadLinks();

    const detected = detectBrowser();
    const grid = document.getElementById("browsers-grid");
    const manual = document.getElementById("manual-steps");
    const faq = document.getElementById("faq-list");

    if (grid) {
      const browsers = Object.keys(BROWSER_INFO);
      // Poner el detectado primero
      const ordered = [detected, ...browsers.filter((b) => b !== detected)];
      grid.append(...ordered.map((key, i) => renderBrowserCard(key, i === 0)));
    }

    if (manual) {
      manual.appendChild(renderManualSteps());
    }

    if (faq) {
      faq.appendChild(renderFAQ());
    }

    // Resaltar tarjeta detectada
    const detectedCard = document.querySelector(".browser-card--detected");
    if (detectedCard) {
      detectedCard.style.boxShadow = "0 0 0 2px var(--sd-brand), var(--sd-shadow-lg)";
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();