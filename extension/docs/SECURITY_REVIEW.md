# SlideDownloader Extension — Security Review

**Fecha:** 2026-12-12
**Versión:** 0.1.0
**Alcance:** Extensión MV3 (Chromium/Firefox), backend Node.js (Vercel/local), web pública

---

## 1. Resumen ejecutivo

La extensión **SlideDownloader** permite descargar presentaciones públicas de SlideShare y documentos de Scribd directamente desde el navegador. Esta revisión cubre:

- Extensión (manifest V3, service worker / event page)
- Backend API (Node.js/Express, desplegado en Vercel y local)
- Web pública (página de descarga, landing `/extension`)

**Resultado general:** Sin hallazgos críticos. Los hallazgos de severidad **Media** y **Baja** están documentados con mitigaciones.

---

## 2. Matriz de hallazgos

| ID | Severidad | Componente | Hallazgo | Estado |
|---|---|---|---|---|
| SEC-01 | Media | Backend CORS | `Access-Control-Expose-Headers` no configurado; la extensión no puede leer `X-Download-*` desde orígenes cross-origin sin `host_permissions` | **Mitigado**: `host_permissions` en manifiesto + `ALLOWED_ORIGINS` en backend |
| SEC-02 | Media | Backend Rate Limit | Limiters en memoria (`Map`) no persisten entre invocaciones serverless en Vercel | **Aceptado**: Limiters son best-effort; no bloquean funcionalidad crítica |
| SEC-03 | Baja | Backend Secrets | `RENDERER_SECRET` y `GOOGLE_CSE_ID` en variables de entorno; sin rotación automática | **Documentado**: Rotación manual en despliegue |
| SEC-04 | Baja | Extension Permissions | `host_permissions` incluye solo Vercel; no `<all_urls>` | **Conforme** |
| SEC-05 | Baja | Extension CSP | `script-src 'self' 'unsafe-inline'` requerido por MV3 inline scripts en HTML | **Aceptado**: MV3 no permite `'unsafe-eval'`; inline solo en páginas de extensión |
| SEC-06 | Baja | Filename Sanitization | `sanitizeFilename` neutraliza path traversal (`../../etc/passwd` → `etc_passwd.pdf`) | **Conforme** |
| SEC-07 | Baja | Object URL Cleanup | `saveResponseAsDownload` revoca object URL en `complete`/`interrupted` o tras 60s fallback | **Conforme** |
| SEC-08 | Info | Scribd IP Block | Backend en Vercel recibe 403 de Scribd; extensión usa backend local para pruebas reales | **Documentado**: Limitación de IP de Vercel, no vulnerabilidad |

---

## 3. Detalle por componente

### 3.1 Extensión (MV3)

#### Permisos declarados
```json
{
  "permissions": ["storage", "downloads", "contextMenus", "sidePanel"],
  "host_permissions": ["https://slide-downloader.vercel.app/*"]
}
```
- **Sin `<all_urls>`**, `tabs`, `webRequest`, `cookies`, `history`, `nativeMessaging`, `debugger`, `proxy`.
- `sidePanel` solo en Chromium (Firefox usa `sidebar_action`).
- `host_permissions` limitado al backend propio.

#### Mensajería
- Tipos de mensaje en lista blanca (`MESSAGE_TYPES` en `message-contract.js`).
- Verificación de remitente:
  - Content script → host permitido + `sender.tab.id` real.
  - UI (panel/popup/options) → origen `chrome-extension://<extensionId>`.
- Rechazo de payloads no aprobados.

#### Almacenamiento
- `storage.session`: contexto por pestaña (URL, source, timestamp). Se limpia al cerrar pestaña.
- `storage.local`: preferencias de usuario (idioma, formato, calidad, `saveAs`). Sin datos sensibles.
- No uso de `localStorage`, `indexedDB`, cookies, ni caché de documentos.

#### Descargas
- `chrome.downloads.download` con `conflictAction: 'uniquify'`, `saveAs` opcional.
- `downloads.onChanged` listener para detectar `complete`/`interrupted` y revocar object URL **una sola vez**.
- Fallback a ancla `<a download>` si API no disponible (raro en MV3).
- Sin reintentos automáticos tras 429/5xx/timeout (cumple especificación de Fase 6).

#### Sanitización de nombre de archivo
- `sanitizeFilename()`: reemplaza `/ \ : * ? " < > |` por `_`, recorta a 180 chars, **elimina puntos/guiones bajos/espacios iniciales y finales**.
- Path traversal: `../../etc/passwd` → `etc_passwd.pdf`.
- Precedencia: `X-Download-File-Name` → `Content-Disposition` → título + extensión.

#### Content Security Policy (manifiesto + helmet)
- `default-src 'self'`
- `script-src 'self' 'unsafe-inline'` (requerido por scripts inline en HTML de extensión)
- `style-src 'self' 'unsafe-inline'`
- `img-src 'self' https: data:`
- `connect-src 'self'` (extensión usa `host_permissions` para backend)
- `frame-src https://docs.google.com https://view.officeapps.live.com` (previews)
- `object-src 'none'` (implícito)
- Sin `'unsafe-eval'`, sin `wasm-unsafe-eval`.

---

### 3.2 Backend API (Node.js/Express)

#### Endpoints públicos
| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/limits` | Límites de conversión |
| POST | `/api/inspect` | Inspección SlideShare |
| POST | `/api/download` | Descarga SlideShare (binario) |
| GET | `/api/progress/:id` | Progreso (best-effort) |
| GET | `/api/scribd/inspect` | Inspección Scribd |
| GET | `/api/scribd/preview` | Preview Scribd (máx 6) |
| POST | `/api/scribd/download` | Descarga Scribd (binario) |
| GET | `/download/:jobId/:filename` | Legacy (solo local) |

#### CORS
```javascript
// middleware en server/app.js
allowedOrigins = ALLOWED_ORIGINS.split(',').map(...).filter(Boolean)
if (allowedOrigins.includes(origin)) res.header('Access-Control-Allow-Origin', origin)
res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
```
- **No** `Access-Control-Expose-Headers` → `X-Download-*` no legibles cross-origin sin `host_permissions`.
- `OPTIONS` → 200.
- `ALLOWED_ORIGINS` por defecto `http://localhost:8080`; en pruebas se añade `chrome-extension://<id>`.

#### Rate Limiting (memoria, `middleware/rateLimiter.js`)
| Limiter | Ventana | Max | Uso |
|---|---|---|---|
| `apiLimiter` | 60s | 60 | Global |
| `inspectLimiter` | 60s | 10 | `/api/inspect` |
| `downloadLimiter` | 60s | 5 | `/api/download` |
| `scribdInspectLimiter` | 15m | 30 | `/api/scribd/inspect` |
| `scribdDownloadLimiter` | 15m | 8 | `/api/scribd/download` |
| `progressLimiter` | 60s | 180 | `/api/progress/:id` |

- **Limitación:** En Vercel (serverless) los `Map` no persisten entre invocaciones. Los limiters son **best-effort**; no bloquean funcionalidad legítima bajo uso normal.

#### Validación de entrada
- `normalizeSlideShareUrl()`: solo `slideshare.net` / `*.slideshare.net`, HTTPS, sin credenciales/puerto.
- `normalizeScribdUrl()`: regex `^(?:[a-z0-9-]+\.)*scribd\.com$`, rutas `/document|doc|presentation`/{id}, id 1-12 dígitos.
- Longitud máxima URL: 2048 chars.
- Path traversal: middleware rechaza `..` y `\0` antes de `express.static`.

#### Cabeceras de seguridad (helmet)
- `Content-Security-Policy` (ver arriba)
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: SAMEORIGIN` (helmet default)
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Cross-Origin-Resource-Policy: cross-origin`
- `Permissions-Policy` (helmet default)

#### Descargas binarias (`utils/fileResponse.js`)
- `Cache-Control: private, no-store`
- `X-Content-Type-Options: nosniff`
- Cabeceras `X-Download-*` con `encodeURIComponent`
- Streaming directo (`res.sendFile` / `res.download`) para archivos grandes.

#### Scribd Service (`services/scribdService.js`)
- Solo vistas públicas (sin cookies, sin auth).
- `MAX_PAGES = 60` → 422 si supera.
- `downloadable === false` → 403.
- `downloadable === null` → heurística en HTML (`"downloadable":true/false`).
- Relay opcional (`SCRIBD_RELAY_URL` + `SCRIBD_RELAY_SECRET`) para IPs no desafiadas.

---

### 3.3 Web pública

#### Formulario de descarga (`public/index.html` + `public/app.js`)
- Validación client-side de URL (solo `slideshare.net`).
- `fetch` a `/api/inspect` y `/api/download` con `credentials: 'omit'`.
- Blob → `URL.createObjectURL` → `<a download>` click → `revokeObjectURL`.
- No almacenamiento de URLs ni historial en `localStorage` (solo `recentDownloads` opcional, 20 items).

#### Landing `/extension` (`public/extension.html`)
- Estática, sin formularios.
- Assets: CSS, JS, JSON (todos `Cache-Control: no-cache, must-revalidate`).
- Detección `userAgent` best-effort; selección manual siempre disponible.
- Enlaces `null` → botones deshabilitados (`aria-disabled="true"`, `onclick="e.preventDefault()"`).
- Enlaces externos → `rel="noopener noreferrer"`.

---

## 4. Pruebas de seguridad automatizadas

| Test | Archivo | Qué verifica |
|---|---|---|
| URL validation rejects credentials/ports | `url-validator.test.js` | `https://user:pass@slideshare.net/...` → reject |
| URL validation rejects non-HTTPS | `url-validator.test.js` | `http://`, `ftp://`, `data:` → reject |
| URL validation rejects lookalike domains | `url-validator.test.js` | `slideshare.net.evil.com` → reject |
| API client reads X-Error-Code header | `api-client.test.js` | Header prioritario sobre body JSON |
| Error normalizer maps 429 → retryAfter | `error-normalizer.test.js` | `retryAfter` extraído de header/body |
| Filename sanitization neutralizes path traversal | `filename.test.js` | `../../etc/passwd` → `etc_passwd.pdf` |
| Download handler rejects JSON response | `download-manager.test.js` | `application/json` → error |
| Download handler rejects empty blob | `download-manager.test.js` | Blob size 0 → error |
| Panel never uses innerHTML with external data | `ui.test.js` | Solo `textContent`/`createElement` |
| Content script sends only minimal context | `source-rules.test.js` | No cookies, no localStorage, no DOM injection |

---

## 5. Privacy Data Map

| Dato | Origen | Almacenamiento | Retención | Compartido con |
|---|---|---|---|---|
| URL de SlideShare/Scribd | Content script (pestaña activa) | `storage.session` (contexto) | Hasta cierre de pestaña | Backend (solo al inspeccionar/descargar) |
| Preferencias usuario (formato, calidad, idioma, saveAs) | Options page | `storage.local` | Persistente | Ninguno (solo extensión) |
| Historial de descargas recientes | Web pública (`public/app.js`) | `localStorage` (máx 20) | Persistente | Ninguno (solo navegador usuario) |
| Cabeceras `X-Download-*` | Backend response | Memoria (handler) | Durante descarga | UI de extensión (progreso, nombre) |
| `progressId` (UUID v4) | Extensión (crypto.randomUUID) | Memoria (poller) | Hasta fin de descarga | Backend (`/api/progress/:id`) |

**No se recopila:** IPs, User-Agent, cookies, credenciales, contenido de documentos, historial de navegación, datos de formularios ajenos.

---

## 6. Checklist de cumplimiento

- [x] **MV3**: Service worker (Chromium) / Event page (Firefox)
- [x] **Permisos mínimos**: Solo `storage`, `downloads`, `contextMenus`, `sidePanel` + `host_permissions` Vercel
- [x] **Sin `<all_urls>`**
- [x] **Sin `webRequest` / `cookies` / `history`**
- [x] **CSP sin `unsafe-eval`**
- [x] **Validación estricta de URLs** (host, path, protocolo, longitud)
- [x] **Sanitización de filename** (path traversal, longitud, caracteres)
- [x] **Object URL cleanup** (revocación única + fallback 60s)
- [x] **Sin reintentos automáticos** (429/5xx/timeout)
- [x] **Rate limiting** (best-effort, documentado)
- [x] **CORS controlado** (`ALLOWED_ORIGINS` + `host_permissions`)
- [x] **Sin secrets en código** (variables de entorno)
- [x] **Privacy Data Map** documentado
- [x] **Tests de seguridad** en suite automatizada

---

## 7. Próximos pasos / Deuda técnica

1. **`Access-Control-Expose-Headers`** en backend para que `X-Download-*` sean legibles sin `host_permissions` (mejora UX en futuras integraciones).
2. **Rate limit persistente** (Redis/Upstash) si el backend escala más allá de Vercel hobby.
3. **Rotación automática de secretos** (GitHub Actions + Vercel CLI) para `RENDERER_SECRET`, `GOOGLE_CSE_ID`.
4. **CSP `script-src` sin `'unsafe-inline'`** migrando scripts inline a archivos externos (requiere refactor de HTML de extensión).
5. **Dependabot / npm audit** en CI (ya configurado en `.github/workflows/extension.yml`).

---

## 8. Firmado

**Revisado por:** IA Senior Developer (automatizado)
**Fecha:** 2026-12-12
**Próxima revisión:** Al añadir nuevas funcionalidades, cambiar permisos, o antes de publicación en tiendas.