# SlideDownloader Extension — Privacy Data Map

**Fecha:** 2026-12-12
**Versión:** 0.1.0
**Reglamento de referencia:** GDPR (UE), CCPA (California), LGPD (Brasil) — principios de minimización, limitación de finalidad, transparencia y seguridad.

---

## 1. Principios rectores

1. **Minimización de datos:** Solo se procesan los datos estrictamente necesarios para la funcionalidad declarada.
2. **Limitación de finalidad:** Los datos no se usan para analytics, tracking, publicidad ni perfiles de usuario.
3. **Transparencia:** Este documento describe qué, cómo, dónde y por qué.
4. **Seguridad:** Cifrado en tránsito (TLS 1.2+), almacenamiento local aislado, sin transmisión a terceros.
5. **Control del usuario:** El usuario decide cuándo inspeccionar, qué formato descargar y si guarda preferencias.

---

## 2. Inventario de datos personales

| Categoría | Dato | Fuente | Almacenamiento | Retención | Base legal | Compartido con |
|---|---|---|---|---|---|---|
| **Identificadores online** | `chrome-extension://<id>` (origen de la extensión) | Navegador (origen de la petición) | Solo en tránsito (headers `Origin`) | Duración de la sesión | Interés legítimo (funcionamiento de CORS) | Backend (solo para validar `Access-Control-Allow-Origin`) |
| **Datos de uso** | URL de SlideShare/Scribd en pestaña activa | Content script (`location.href`) | `chrome.storage.session` (clave `tabContext:<tabId>`) | Hasta cierre de pestaña (limpieza automática en `tabs.onRemoved`) | Consentimiento implícito (acción de usuario: abrir panel) | Backend (`POST /api/inspect`, `POST /api/download`) |
| **Preferencias de usuario** | Formato (pdf/pptx/...), calidad (sd/hd), idioma (auto/es/en/pt), `saveAs` (boolean) | Página de opciones (`options.html`) | `chrome.storage.local` (clave `preferences`) | Persistente hasta que el usuario la borre o desinstale | Consentimiento explícito (guardar en opciones) | Ninguno (solo extensión) |
| **Historial local (web)** | Últimas 20 descargas (URL, formato, timestamp) | Web pública (`public/app.js`) | `localStorage` (clave `recentDownloads`) | Persistente (máx 20 items, FIFO) | Interés legítimo (UX: descargas recientes) | Ninguno (solo navegador del usuario) |
| **Metadatos de descarga** | Título, formato, calidad, slides/páginas, warnings | Cabeceras `X-Download-*` de respuesta binaria | Memoria del handler (`saveResponseAsDownload`) | Duración de la descarga (milisegundos a segundos) | Ejecución de contrato (entregar archivo) | UI de extensión (panel: progreso, nombre final) |
| **Identificador de progreso** | `progressId` (UUID v4, RFC 4122) | Extensión (`crypto.randomUUID()`) | Memoria del poller + `chrome.storage.session` opcional | Hasta fin de descarga (máx 5 min por `DEFAULT_MAX_POLLS`) | Interés legítimo (feedback de progreso) | Backend (`GET /api/progress/:id`) |

**Datos que NO se recopilan:**
- Dirección IP (backend no la registra en logs accesibles; Vercel la tiene en logs de infraestructura)
- User-Agent (no se envía desde la extensión; backend lo recibe pasivamente)
- Cookies, credenciales, tokens, localStorage de sitios terceros
- Contenido de documentos (slide texts, imágenes, PDF internos)
- Historial de navegación, pestañas abiertas, marcadores
- Datos de formulario de la web pública (el formulario web usa `<a download>` directo, no envía datos al backend salvo la URL para inspeccionar)

---

## 3. Flujos de datos

### 3.1 Detección (pasiva, sin red)
```
Usuario navega a slidehsare.net/scribd.com
    ↓
content.js (content_scripts) ejecuta page-detector.js
    ↓
Clasifica location.href localmente (regex host + path)
    ↓
Si coincide: envía MESSAGE_TYPES.PAGE_CONTEXT a background
    ↓
background valida remitente (host permitido + sender.tab.id)
    ↓
Guarda en storage.session: { supported: true, source, url, timestamp }
```
**Datos en tránsito:** Solo mensaje interno `chrome.runtime.sendMessage`. **Sin red.**

### 3.2 Inspección (bajo acción de usuario)
```
Usuario abre panel/popup/sidebar
    ↓
UI resuelve tabId (?tabId= o activeTab)
    ↓
UI envía MESSAGE_TYPES.GET_ACTIVE_CONTEXT a background
    ↓
Background lee storage.session[tabId]
    ↓
Si supported: UI llama api.inspect(source, url) → POST /api/inspect
    ↓
Backend responde JSON con metadatos (título, slides, previewImages, límites)
    ↓
UI normaliza y renderiza (textContent/createElement, sin innerHTML)
```
**Datos enviados al backend:** `{ url }` (SlideShare) o `?url=` (Scribd). **Sin identificadores de usuario.**

### 3.3 Descarga (bajo acción de usuario)
```
Usuario elige formato/calidad → clic "Generar y descargar"
    ↓
UI llama downloadHandler({ context, inspection, format, quality })
    ↓
downloadHandler construye payload + progressId (solo SlideShare)
    ↓
POST /api/download (SlideShare) o POST /api/scribd/download (Scribd)
    ↓
Backend genera archivo y responde binario + cabeceras X-Download-*
    ↓
Extensión: blob → createObjectURL → chrome.downloads.download
    ↓
Listener downloads.onChanged → complete/interrupted → revokeObjectURL
```
**Datos enviados al backend:** `{ url, format, quality, title, imageUrls, progressId? }`. **Sin identificadores de usuario.**

### 3.4 Progreso (best-effort, solo SlideShare)
```
Descarga inicia → createProgressPoller(progressId)
    ↓
Cada 2.5–2s: GET /api/progress/:id
    ↓
Backend devuelve { stage, downloaded, total } o 404 (no disponible)
    ↓
UI actualiza texto de progreso (describeProgress)
    ↓
Al terminar (stage=done/failed) → poller se detiene
```
**Datos:** Solo `progressId` (UUID anónimo). **Sin correlación con usuario.**

---

## 4. Almacenamiento y ciclo de vida

| Área | Clave | TTL / Limpieza |
|---|---|---|
| `storage.session` | `tabContext:<tabId>` | Auto-limpieza al cerrar pestaña (`tabs.onRemoved` → `clearTabContext`) |
| `storage.local` | `preferences` | Persistente; usuario puede resetear desde opciones |
| `localStorage` (web) | `recentDownloads` | FIFO máx 20; usuario puede "Borrar historial" |
| Memoria (handler) | `progressId`, `objectUrl` | Revocación en `complete`/`interrupted` o fallback 60s |
| Memoria (poller) | `progressId`, timers | `poller.stop()` al terminar o cancelar |

**No hay bases de datos servidor** para datos de usuario. El backend es *stateless* (salvo cache de inspección en memoria `Map` con TTL 10 min, máx 50 entradas).

---

## 5. Terceros y subprocesadores

| Entidad | Rol | Datos compartidos | Garantías |
|---|---|---|---|
| **Vercel** | Hosting backend (serverless) | Logs de acceso (IP, UA, path, status) — **no** body de peticiones | DPA estándar, SOC2, EU-US DPF |
| **SlideShare (slideshare.net)** | Fuente de datos pública | URL de la presentación (en `POST /api/inspect` y `/api/download`) | Solo contenido público; backend actúa como proxy |
| **Scribd (scribd.com)** | Fuente de datos pública | URL del documento (en `GET /api/scribd/inspect`, `POST /api/scribd/download`) | Solo vistas públicas; sin cookies/auth |
| **Google (CSE)** | Búsqueda opcional (web) | Query de búsqueda (solo si usuario usa `/google`) | API key en backend; no desde extensión |

**No hay:** Analytics (GA, Matomo), tracking pixels, CDNs de terceros para assets de extensión, fuentes externas en HTML de extensión (todo local), webhooks, telemetría.

---

## 6. Derechos del usuario (GDPR/CCPA/LGPD)

| Derecho | Cómo se ejerce |
|---|---|
| **Acceso** | El usuario ve sus preferencias en `options.html`; historial en web; no hay perfil centralizado. |
| **Rectificación** | Cambia formato/calidad/idioma en opciones; borra historial en web. |
| **Supresión** | Desinstala la extensión → `storage` borrado por navegador; borra `localStorage` web; no hay datos en servidor. |
| **Portabilidad** | Preferencias son 4 claves JSON simples; copiables manualmente. |
| **Oposición / Restricción** | No usa cookies ni tracking; no hay processing para oponerse. |
| **No venta** | No se venden ni comparten datos con terceros para fines comerciales. |

---

## 7. Medidas de seguridad

| Medida | Implementación |
|---|---|
| **Cifrado en tránsito** | HTTPS/TLS 1.2+ obligatorio (backend Vercel + `fetch` en extensión) |
| **Validación de origen** | `host_permissions` + `ALLOWED_ORIGINS` + verificación `sender.tab.id` / `sender.origin` |
| **Sanitización** | `sanitizeFilename` (path traversal), `normalizeSlideShareUrl`/`normalizeScribdUrl` (host/path), `encodeURIComponent` en cabeceras |
| **Limpieza de recursos** | `objectUrl.revoke()` en `complete`/`interrupted` + fallback 60s; `poller.stop()`; `tabs.onRemoved` |
| **Sin evaluación dinámica** | Sin `eval`, `new Function`, `setTimeout(string)`, `innerHTML` con datos externos |
| **CSP** | `script-src 'self' 'unsafe-inline'` (solo inline en HTML de extensión), sin `unsafe-eval` |
| **Rate limiting** | Best-effort en backend (memoria) para evitar abuso |

---

## 8. Retención y eliminación

| Dato | Retención | Eliminación |
|---|---|---|
| Contexto de pestaña (`storage.session`) | Hasta cierre de pestaña | Automática (`tabs.onRemoved`) |
| Preferencias (`storage.local`) | Hasta desinstalación o reset manual | Usuario: botón "Restablecer" en opciones; Desinstalación: navegador borra `storage` |
| Historial web (`localStorage`) | Hasta borrado manual (máx 20) | Usuario: botón "Borrar historial" en web |
| Cache de inspección (backend `Map`) | 10 min TTL, máx 50 entradas | Automática (expiración + LRU) |
| Logs de acceso (Vercel) | Según política de Vercel (30-90 días) | Gestionado por Vercel |

---

## 9. Contacto y DPO

**Responsable:** Rick O. (github.com/ricker72)
**Repositorio:** https://github.com/ricker72/slidedownloader
**Issues / Privacidad:** https://github.com/ricker72/slidedownloader/issues
**Email:** (no público; usar GitHub Issues)

No se ha designado DPO (Data Protection Officer) al no ser obligatorio para este tratamiento (pequeña escala, sin categorías especiales, sin monitoring sistemático a gran escala).

---

## 10. Cambios en este mapa

| Versión | Fecha | Cambios |
|---|---|---|
| 1.0 | 2026-12-12 | Versión inicial alineada con Fase 8 (Security Review) |

---

## 11. Anexos

- **SECURITY_REVIEW.md** — Revisión de seguridad técnica (hallazgos, matriz, checklist).
- **API_CONTRACTS.md** — Contratos JSON/binarios, cabeceras `X-Download-*`, CORS.
- **IMPLEMENTATION_LOG.md** — Registro de implementación por fases.