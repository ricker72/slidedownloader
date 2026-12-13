(() => {
  "use strict";

  const RELEASE_FILES = {
    chromium: "slidedownloader-chromium-0.1.0.zip",
    firefox: "slidedownloader-firefox-0.1.0.xpi"
  };
  const SHA256_PATTERN = /^[a-f0-9]{64}$/i;
  const VT_FILE_BASE = "https://www.virustotal.com/gui/file/";
  const VT_URL_REPORT = "https://www.virustotal.com/gui/url/98b2fce29a1642707d2b238e9f8c2882bf69fac13d834f18f863a464b7c2b4a8/gti-summary";

  function isAllowedReleaseUrl(value, fileName, tag) {
    if (typeof value !== "string" || typeof fileName !== "string" || typeof tag !== "string") return false;
    try {
      const url = new URL(value);
      const allowedFile = Object.values(RELEASE_FILES).includes(fileName);
      return allowedFile &&
        url.protocol === "https:" &&
        url.hostname === "github.com" &&
        url.pathname === "/ricker72/slidedownloader/releases/download/" + tag + "/" + fileName;
    } catch {
      return false;
    }
  }

  function detectBrowser() {
    const ua = navigator.userAgent || "";
    if (/Firefox\//i.test(ua)) return "firefox";
    if (/(Edg|OPR|Opera|Vivaldi|Brave)\//i.test(ua)) return "chromium";
    if (/(Chrome|Chromium)\//i.test(ua)) return "chromium";
    return "unknown";
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return "";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  function announce(message) {
    const toast = document.querySelector("[data-toast]");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.setTimeout(() => toast.classList.remove("is-visible"), 2600);
  }

  async function copyText(value) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return;
    }

    const field = document.createElement("textarea");
    field.value = value;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    const copied = document.execCommand("copy");
    field.remove();
    if (!copied) throw new Error("El navegador no permitió copiar el texto.");
  }

  function initCopyButtons() {
    document.querySelectorAll("[data-copy-hash]").forEach((button) => {
      button.addEventListener("click", async () => {
        const key = button.dataset.copyHash;
        const hashElement = document.querySelector('[data-hash="' + key + '"]');
        const value = hashElement ? hashElement.textContent.trim() : "";
        if (!SHA256_PATTERN.test(value)) {
          announce("No se encontró un hash válido para copiar.");
          return;
        }

        const originalLabel = button.textContent;
        button.disabled = true;
        try {
          await copyText(value);
          button.textContent = "Copiado";
          announce("SHA-256 copiado al portapapeles.");
        } catch {
          announce("No se pudo copiar. Selecciona el hash y cópialo manualmente.");
        } finally {
          window.setTimeout(() => {
            button.textContent = originalLabel;
            button.disabled = false;
          }, 1800);
        }
      });
    });
  }

  function applyReleaseConfig(config) {
    if (!config || config.schemaVersion !== 1 || !/^\d+\.\d+\.\d+$/.test(config.version || "")) return;

    document.querySelectorAll("[data-version]").forEach((element) => {
      element.textContent = config.version;
    });

    const tag = config.release && config.release.tag;
    const downloads = config.downloads || {};

    Object.entries(RELEASE_FILES).forEach(([key, expectedFile]) => {
      const item = downloads[key];
      const expectedPackage = key === "chromium" ? "ZIP" : "XPI";
      if (!item || item.fileName !== expectedFile || item.package !== expectedPackage) return;
      if (!isAllowedReleaseUrl(item.url, expectedFile, tag)) return;
      if (!SHA256_PATTERN.test(item.sha256 || "")) return;

      const browserCard = key === "chromium" ? "chrome" : "firefox";
      const download = document.querySelector('[data-download="' + key + '"]');
      const name = document.querySelector('[data-file-name="' + key + '"]');
      const size = document.querySelector('[data-file-size="' + key + '"]');
      const hash = document.querySelector('[data-hash="' + key + '"]');
      const report = document.querySelector('[data-browser-card="' + browserCard + '"] .hash-report-link');

      if (download) {
        download.href = item.url;
        download.dataset.releaseVerified = "true";
      }
      if (name) name.textContent = item.fileName;
      if (size && Number.isFinite(item.sizeBytes)) size.textContent = formatBytes(item.sizeBytes);
      if (hash) hash.textContent = item.sha256.toLowerCase();
      if (report) report.href = VT_FILE_BASE + item.sha256.toLowerCase() + "/detection";
    });

    const urlReport = config.virusTotal && config.virusTotal.urlReport;
    const urlReportLink = document.querySelector(".virustotal-panel .button-outline");
    if (urlReportLink && urlReport === VT_URL_REPORT) {
      urlReportLink.href = urlReport;
    }

    document.documentElement.dataset.releaseConfig = "loaded";
  }

  async function loadReleaseConfig() {
    try {
      const response = await fetch("/extension-links.json", {
        cache: "no-cache",
        headers: { Accept: "application/json" }
      });
      if (!response.ok) throw new Error("HTTP " + response.status);
      applyReleaseConfig(await response.json());
    } catch {
      // Los enlaces y hashes permanecen disponibles en el HTML si el JSON no carga.
      document.documentElement.dataset.releaseConfig = "fallback";
    }
  }

  function initBrowserRecommendation() {
    const browser = detectBrowser();
    if (browser === "unknown") return;
    const card = document.querySelector('[data-browser-card="' + (browser === "firefox" ? "firefox" : "chrome") + '"]');
    if (!card) return;
    card.classList.add("is-recommended");

    let note = card.querySelector("[data-browser-recommendation]");
    if (!note) {
      note = document.createElement("span");
      note.className = "browser-recommended";
      note.dataset.browserRecommendation = "true";
      note.textContent = "Coincide con tu navegador";
      const button = card.querySelector(".button-download");
      if (button) card.insertBefore(note, button);
    }
    note.hidden = false;
  }

  function initRevealAnimations() {
    const reduceMotion = window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion || !("IntersectionObserver" in window)) return;

    const targets = document.querySelectorAll(".section-heading, .download-card, .install-guide, .feature-card, .security-intro, .integrity-panel, .virustotal-panel, .faq-item");
    if (!targets.length) return;

    const observer = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        currentObserver.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -48px 0px", threshold: 0.08 });

    targets.forEach((element) => {
      element.classList.add("reveal");
      observer.observe(element);
    });
  }

  function initFooterYear() {
    const year = String(new Date().getFullYear());
    document.querySelectorAll("[data-current-year]").forEach((element) => {
      element.textContent = year;
    });
  }

  function init() {
    initBrowserRecommendation();
    initCopyButtons();
    initFooterYear();
    initRevealAnimations();
    loadReleaseConfig();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();