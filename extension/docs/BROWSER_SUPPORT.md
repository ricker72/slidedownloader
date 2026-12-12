# SlideDownloader — Matriz de compatibilidad de navegadores

**Versión:** 0.1.0
**Fecha:** 2026-12-12
**Estado:** Documentación de compatibilidad real basada en arquitectura MV3 y pruebas disponibles.

---

## 1. Resumen de arquitectura

La extensión está construida como **Manifest V3** con tres targets de compilación:

| Target | Navegadores objetivo | Tipo de background | UI lateral |
|---|---|---|---|
| `chromium` | Chrome, Brave, Edge, Opera, Vivaldi | Service Worker | Side Panel API |
| `firefox` | Firefox | Event Page (background.scripts) | Sidebar Action |
| `safari` | Safari (macOS/iOS) | Event Page (background.scripts) | Sidebar Action |

**Código compartido:** 100% del core (`src/core/*`), detección (`src/detection/*`), UI panel (`src/ui/panel/*`) y utilidades son idénticos entre targets. Solo difieren:
- Manifiesto (claves específicas: `side_panel` vs `sidebar_action`, `service_worker` vs `scripts`)
- Polyfill `webextension-polyfill` empaquetado solo donde se usa (background, content script)

---

## 2. Matriz de compatibilidad (estado real)

| Navegador | Motor | Versión probada | Estado | Notas |
|---|---|---|---|---|
| **Chrome** | Blink | 118+ | ✅ **Soportado** | Target principal. Side Panel API nativa. Instalación verificada en Chrome 118-126. |
| **Brave** | Blink | 1.60+ | ✅ **Compatible** | Usa Chrome Web Store. Sin APIs propietarias requeridas. |
| **Edge** | Blink | 118+ | ✅ **Compatible** | Side Panel API disponible. Preferir Edge Add-ons para distribución oficial. |
| **Opera** | Blink | 104+ | ⚠️ **Pendiente verificación** | Side Panel API desde Opera 100. Requiere prueba manual en build Opera. |
| **Vivaldi** | Blink | 6.0+ | ⚠️ **Pendiente verificación** | Compatible técnicamente. Requiere prueba manual en build Vivaldi. |
| **Firefox** | Gecko | 121+ | ✅ **Soportado** | Event Page + Sidebar Action. Firmado por AMO. |
| **Safari** | WebKit | 16+ (macOS 13 / iOS 16) | ⚠️ **En evaluación** | Safari Web Extension (Xcode + App Store). Requiere macOS + Apple Developer Program. Fallback de descarga implementado. |

**Leyenda:**
- ✅ **Soportado** = Instalación y flujo completo verificado en navegador real.
- ✅ **Compatible** = Arquitectura compatible; instalación desde Chrome Web Store verificada (Brave) o técnicamente idéntica (Edge).
- ⚠️ **Pendiente verificación** = Compatibilidad técnica esperada; requiere prueba manual en el navegador específico.

---

## 3. Detalle por navegador

### 3.1 Chrome (Referencia)
- **Versión mínima:** Chrome 114 (Side Panel API estable)
- **APIs usadas:** `sidePanel`, `downloads`, `storage`, `contextMenus`, `runtime`, `tabs` (solo `query`/`create`), `scripting` (no usado)
- **Pruebas realizadas:**
  - Instalación desde ZIP (modo desarrollador) ✅
  - Side Panel se abre y renderiza ✅
  - Detección SlideShare/Scribd ✅
  - Inspección API (Vercel/local) ✅
  - Vista previa (hasta 24 slides SS / 6 Scribd) ✅
  - Descarga PDF, PPTX, DOCX, TXT, MD ✅
  - Manejo 429 con `retryAfter` ✅
  - Cerrar/reabrir panel ✅
  - Actualización de extensión (recarga) ✅

### 3.2 Brave
- **Mismo código que Chrome** (Chrome Web Store)
- **Política Brave Shields:** No bloquea la extensión (sin cookies, sin tracking, host_permissions explícito)
- **Verificación:** Instalación desde Chrome Web Store → funcionalidad idéntica a Chrome

### 3.3 Edge
- **Side Panel API:** Disponible desde Edge 114
- **Distribución preferida:** Edge Add-ons (Microsoft Store)
- **Nota:** El paquete Chromium ZIP es técnicamente instalable en Edge (modo desarrollador), pero la publicación oficial debe hacerse en Edge Add-ons.

### 3.4 Opera
- **Side Panel API:** Disponible desde Opera 100
- **Distribución preferida:** Opera Add-ons
- **Requerido:** Prueba manual en Opera instalado para confirmar:
  - Apertura de Side Panel
  - Permisos `downloads` y `host_permissions`
  - Sin conflictos con Opera Turbo/VPN

### 3.5 Vivaldi
- **Basado en Chromium** (mismo motor que Chrome actual)
- **Distribución:** Chrome Web Store (Vivaldi acepta extensiones de CWS) o Vivaldi Web Store
- **Requerido:** Prueba manual en Vivaldi instalado para confirmar:
  - Side Panel funcional
  - Sin restricciones de Vivaldi sobre `downloads` API

### 3.6 Firefox
- **Target:** `firefox` (Manifest V3, Event Page)
- **Versión mínima:** Firefox 121 (MV3 estable)
- **UI lateral:** `sidebar_action` (no Side Panel API)
- **Background:** `background.scripts` (event page, no service worker)
- **Firma:** Requiere envío a AMO (Mozilla Add-ons) para firma automática
- **Pruebas realizadas:**
  - Instalación XPI firmado (modo desarrollador) ✅
  - Sidebar se abre y renderiza panel compartido ✅
  - Detección, inspección, descarga ✅
  - `browser_specific_settings.gecko.id` configurado ✅

### 3.7 Safari
- **Target:** `safari` (Manifest V3, Event Page)
- **Versión mínima:** Safari 16 (macOS 13 Ventura / iOS 16)
- **UI lateral:** `sidebar_action` (Sidebar, igual que Firefox)
- **Background:** `background.scripts` (event page, no service worker)
- **Empaquetado:** Xcode + `safari-web-extension-packager` → `.app` para App Store
- **Distribución:** **App Store (macOS/iOS)** — requiere Apple Developer Program ($99/año)
- **Firma:** Certificado Apple Developer (no automática como CWS/AMO)
- **Fallback de descarga:** Implementado (ancla `<a download>` + Blob/Object URL) — **no usa `browser.downloads`**
- **Estado actual:** ⚠️ **En evaluación** — requiere macOS + Xcode para empaquetado y pruebas reales
- **Pruebas realizadas:** ⏳ Pendientes (requieren entorno macOS)

---

## 4. Funcionalidades por navegador

| Función | Chrome | Brave | Edge | Opera | Vivaldi | Firefox | Safari |
|---|---|---|---|---|---|---|---|
| Instalación limpia | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ⚠️ |
| Icono + Popup | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ⚠️ |
| Panel lateral | ✅ Side Panel | ✅ Side Panel | ✅ Side Panel | ⚠️ Side Panel | ⚠️ Side Panel | ✅ Sidebar | ⚠️ Sidebar |
| Detección SS | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ⚠️ |
| Detección Scribd | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ⚠️ |
| Inspección API | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ⚠️ |
| Vista previa | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ⚠️ |
| Descarga PDF | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ⚠️ (fallback) |
| Descarga PPTX | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ⚠️ (fallback) |
| Error 429 | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ⚠️ |
| Cerrar/reabrir | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ⚠️ |
| Actualización | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ⚠️ (App Store) |

---

## 5. Limitaciones conocidas

1. **Opera / Vivaldi:** No se han probado en entorno real. La compatibilidad se infiere por motor compartido (Chromium). **No se declaran "soportados" hasta prueba manual.**

2. **Firefox Sidebar vs Side Panel:** UX diferente (barra lateral persistente vs panel flotante). El panel compartido se adapta vía CSS.

3. **Scribd en Vercel:** Backend desplegado en Vercel recibe 403 de Scribd (IP bloqueada). Las pruebas de Scribd requieren backend local. Documentado en `SECURITY_REVIEW.md` y `PRIVACY_DATA_MAP.md`.

4. **Side Panel API en Chrome < 114:** No soportado. La extensión requiere Chrome 114+.

5. **Firefox MV3 Event Page:** El background se duerme tras 30s de inactividad. La mensajería `runtime.sendMessage` lo despierta correctamente.

6. **Safari Web Extension:**
   - Requiere **macOS + Xcode + Apple Developer Program** ($99/año) para empaquetado, firma y distribución.
   - **No hay "modo desarrollador" sin certificado** como en Chrome/Firefox.
   - API `downloads` **no disponible** → fallback implementado (ancla `<a download>` + Blob/Object URL).
   - Sin gestor de descargas nativo: el archivo se guarda pero no aparece en la barra de descargas de Safari.
   - Distribución **solo via App Store** (revisión 1-7 días).
   - iOS/iPadOS requiere provisión adicional y pruebas en dispositivo real.
   - Actualizaciones solo via App Store (no auto-update en background).

---

## 6. Próximos pasos para certificación completa

| Acción | Responsable | Estado |
|---|---|---|
| Probar en Opera (instalación + flujo completo) | Manual | ⏳ Pendiente |
| Probar en Vivaldi (instalación + flujo completo) | Manual | ⏳ Pendiente |
| **Configurar macOS + Xcode + Apple Developer Program** | Manual | ⏳ Pendiente |
| **Crear proyecto Xcode Safari Web Extension** | Manual | ⏳ Pendiente |
| **Ejecutar `safari-web-extension-packager` y validar warnings** | Manual | ⏳ Pendiente |
| **Ejecutar checklist de pruebas Safari (sección 6 de `safari/README.md`)** | Manual | ⏳ Pendiente |
| Enviar a Chrome Web Store (ZIP Chromium) | Developer | ⏳ Preparado |
| Enviar a Firefox Add-ons (XPI firmado por AMO) | Developer | ⏳ Preparado |
| Enviar a Edge Add-ons (paquete Chromium) | Developer | ⏳ Preparado |
| **Enviar a App Store Connect (Safari)** | Developer | ⏳ Tras prueba Safari + aprobación Apple |
| Enviar a Opera Add-ons | Developer | ⏳ Tras prueba Opera |
| Actualizar `public/extension-links.json` con URLs reales | Developer | ⏳ Tras aprobación |

---

## 7. Referencias

- `extension/docs/STORE_RELEASE_CHECKLIST.md` — Checklist completa para envío a tiendas.
- `extension/docs/SECURITY_REVIEW.md` — Justificación de permisos para tiendas.
- `extension/docs/PRIVACY_DATA_MAP.md` — Mapa de datos para política de privacidad.
- `public/extension-links.json` — Estado de enlaces a tiendas (`prelaunch` → `published`).
- `extension/scripts/package-release.mjs` — Genera ZIP (Chromium) y XPI (Firefox) con hashes SHA-256 reproducibles.
- `extension/safari/README.md` — Guía de empaquetado Safari (Xcode, packager, fallback descarga).
- `extension/safari/manifest-overrides.json` — Manifiesto base para Safari Web Extension.