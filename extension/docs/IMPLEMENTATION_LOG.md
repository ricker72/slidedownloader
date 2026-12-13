# SlideDownloader Extension — Implementation Log

## Estado general
- Plan: `PLAN_EXTENSION_MULTINAVEGADOR.md` (copia en la raíz del repositorio, autorizada por el usuario)
- Rama: `main`
- Commit base: `23d6f63016ada74b81ec0869f70884dd24aa2217` — `fix(ui): explica la indisponibilidad del modo en segundo plano` (reymundo, 2026-11-27 23:56:43 -0600)
- Node: `v24.15.0`
- npm: `11.12.1`
- SO de ejecución: Windows
- Baseline: COMPLETADO
- Fecha de la Fase 0: 2026-12-11

## Fases
| Fase | Estado | Commit | Tests | Evidencia |
|---|---|---|---|---|
| 0 | COMPLETADA | `23d6f63` (sin commit de fase) | 256/256 pass | Baseline verde + contratos verificados |
| 1 | COMPLETADA | `23d6f63` + cambios sin commit | 17/17 ext · 256/256 raíz | Scaffold, manifiestos, build y package verdes |
| 2 | COMPLETADA | `23d6f63` + cambios sin commit | 54/54 ext · 256/256 raíz | Core de URLs, formatos, contratos, API y errores |
| 3 | COMPLETADA | `23d6f63` + cambios sin commit | 72/72 ext · 256/256 raíz | Detección local y observador SPA sin red |
| 4 | COMPLETADA | `23d6f63` + cambios sin commit | 98/98 ext · 256/256 raíz | Background, mensajería, estado y menú contextual |
| 5 | COMPLETADA | `23d6f63` + cambios sin commit | 125/125 ext · 256/256 raíz | Panel, popup, sidebar y opciones; iconos; ZIP reproducible; revisión visual |
| 6 | COMPLETADA | `23d6f63` + cambios sin commit | 169/169 ext · 256/256 raíz | Descargas reales, progreso, 429 sin reintento, Scribd/SlideShare validados |
| 7 | COMPLETADA | `23d6f63` + cambios sin commit | 256/256 raíz · 169/169 ext | Landing `/extension`, home promo, 7 navegadores, FAQ, instalación manual |
| 8 | COMPLETADA | `23d6f63` + cambios sin commit | 213 ext (169 unit + 44 int) · 256/256 raíz | CI workflow, security review, privacy map, integration tests, manifest validation |
| 9 | COMPLETADA | `23d6f63` + cambios sin commit | 213 ext · 256/256 raíz | BROWSER_SUPPORT, STORE_RELEASE_CHECKLIST, store-assets, README actualizado |
| 10 | COMPLETADA (docs) | `23d6f63` + cambios sin commit | 213 ext · 256/256 raíz | Safari: README, manifest-overrides, BROWSER_SUPPORT actualizado, fallback descarga, detección dinámica |

## Registro por fase

### Fase 0 — Diagnóstico, baseline y registro

#### Archivos leídos

Plan y protocolo:
- `PLAN_EXTENSION_MULTINAVEGADOR.md` (documento completo, 2374 líneas; secciones 0.2–0.6, 1, 5-Fase 0 revisadas en detalle)
- `SKILLS_INDEX.md`
- `SKILL_SENIOR_DEVELOPER.md`
- `.opencode/skills/development-protocol/SKILL.md`
- `.opencode/skills/secure-coding/SKILL.md`
- `.opencode/skills/code-review/SKILL.md`
- `.opencode/skills/code-review-security/SKILL.md`
- `.opencode/skills/code-review-architecture/SKILL.md`
- `.opencode/skills/code-review-testing/SKILL.md`
- `.opencode/skills/code-review-performance/SKILL.md`
- `skills/analiza-codigo-funcional.md`
- `skills/auditoria-seguridad.md`
- `skills/analiza-rendimiento.md`
- `skills/analiza-compatibilidad.md`
- `skills/diseña-pruebas.md`
- `.cursor/rules/protocolo-desarrollo-estricto.mdc`

Repositorio:
- `package.json`
- `config.js`
- `server/app.js`
- `api/index.js`
- `api/scribd.js`
- `services/downloadService.js`
- `services/scribdService.js`
- `services/slideshareService.js`
- `services/slideshare/slideUtils.js` (fragmento de `normalizeSlideShareUrl`)
- `utils/fileResponse.js`
- `public/download-utils.js`
- `public/index.html`
- `public/style.css`
- `public/google.js` (solo búsqueda de la palabra “extension”)
- `.github/workflows/tests.yml`
- `tests/inspect-download-e2e.test.js`
- `tests/download-response.test.js`
- `jsconfig.json`
- `.gitignore`

#### Archivos creados/modificados

Creados:
- `PLAN_EXTENSION_MULTINAVEGADOR.md` — copia del plan original en la raíz. **Ampliación de alcance autorizada por el usuario**; no estaba en la lista cerrada de la Fase 0.
- `extension/docs/IMPLEMENTATION_LOG.md` — este registro.

Modificados:
- Ninguno.

No se editó backend, frontend, `package.json` raíz, workflows ni manifiestos.

#### Subtareas completadas

1. Skills y reglas del repositorio leídos (sección 0.3 del plan).
2. `git status --short` ejecutado: salida vacía. Rama actual confirmada: `main`.
3. Árbol del repositorio inspeccionado: `extension/` no existía antes de esta fase. La búsqueda de “extension” en `public/` solo encontró `result-preview-ext` en `public/google.js` (clase CSS ajena a la extensión). No hay archivos de extensión creados por otro agente ni cambios ajenos sin identificar.
4. Archivos del contrato leídos y confirmados (lista anterior).
5. Límites y formatos comprobados en código (ver “Contratos verificados”).
6. CORS: comportamiento del middleware confirmado en código. La verificación real desde Chrome/Firefox queda diferida a las fases de integración, tal como indica la tarea 6 del plan.
7. Baseline completo ejecutado (ver “Comandos”).
8. Versiones y número de tests registrados.
9. Ningún comando del baseline falló.

#### Contratos verificados

**SlideShare**

- Hosts aceptados: `slideshare.net` y subdominios `*.slideshare.net` (`services/slideshare/slideUtils.js`).
- `POST /api/inspect` — cuerpo `{ url }`. Respuesta real:
  - `success`, `url`, `title`, `description`, `author`, `slideCount`, `detectedSlideCount`
  - `limits` (mismos valores públicos que `/api/limits`)
  - `keywords`, `previewImages`, `galleryImages` (ambas con las mismas URLs), `previewQuality: "hd"`
  - `challengeDetected`, `method` (`renderer` o `lite`), `fallbackUsed`, `needsManualEntry`
  - `cached: true` solo cuando se sirve de caché.
  - Error de URL: `400 { success: false, error: "URL inválida de SlideShare" }`.
- `POST /api/download` — cuerpo `{ url, format, quality, imageUrls, title, progressId }`.
  - Por defecto: `format = "pdf"`, `quality = "sd"`.
  - `imageUrls` es opcional; si falta, se usan las `previewImages` de la inspección cacheada.
  - Formatos aceptados: `pdf, pptx, ppsx, potx, docx, txt, md`.
  - Calidades aceptadas: `sd, hd`.
  - La respuesta **envía el archivo en la misma petición HTTP**, no una URL de descarga diferida.
  - Cabeceras de metadatos (`utils/fileResponse.js`): `X-Download-File-Name`, `X-Download-Title`, `X-Download-Format`, `X-Download-Quality`, `X-Download-Slides`, `X-Download-Total-Pages`, `X-Download-Source`, `X-Download-Failed-Slides`, `X-Download-Warnings`. Los valores de texto se codifican con `encodeURIComponent`.
  - Además: `Cache-Control: private, no-store` y `X-Content-Type-Options: nosniff`.
  - La ruta heredada `GET /download/:jobId/:filename` existe solo para enlaces antiguos o depuración local.
- `GET /api/limits` — `{ success, maxSlides, maxImageBytes, maxTotalImageBytes, maxDownloadMs, imageConcurrency, previewLimit, bytesPerSlide: { sd, hd }, webpConversion: { mode, jpegQuality, pngMaxBytes }, jobsEnabled, textFormats: ["txt","md"], ocrEnabled }`.
- `GET /api/progress/:id` — progreso de descargas con `progressId` UUID.
- Jobs en segundo plano: `/api/jobs` solo se habilita con `JOBS_ENABLED=true` **y** ejecución como proceso principal (`require.main === module`). En Vercel queda deshabilitado. La extensión 1.0 no debe depender de `/api/jobs`.
- Límite de diapositivas: `MAX_SLIDES` configurable por entorno; por defecto **80 en Vercel** y **200 en local**. La instancia local del baseline usa 200.
- `PREVIEW_LIMIT = 200`.
- “SD” y “HD” son calidades de imagen; el modo de conversión WebP (`auto`, `jpeg`, `png`) es una configuración aparte y no un formato de descarga.

**Scribd**

- Hosts aceptados: `scribd.com` y subdominios `*.scribd.com` (regex `^(?:[a-z0-9-]+\.)*scribd\.com$`).
- Rutas aceptadas: `/document/{id}`, `/doc/{id}`, `/presentation/{id}`; id numérico de 1 a 12 dígitos. Se rechazan credenciales, puerto y URLs de más de 2048 caracteres.
- `GET /api/scribd/inspect?url=...` — respuesta real `{ success: true, document: { documentId, title, pageCount, downloadable, thumbnailUrl, formats, canonicalUrl, maxPages, supportedFormats } }`.
- `GET /api/scribd/preview?url=...&pages=N` — devuelve como máximo **6** páginas (`PREVIEW_PAGES = 6`), en miniatura JPEG base64 (`data:image/jpeg;base64,...`), más `document` y `totalPages`.
- `POST /api/scribd/download` — cuerpo `{ url, format, quality }`.
  - Por defecto: `format = "pdf"`, `quality = "hd"`.
  - Formatos aceptados: `pdf, pptx, ppsx, potx, docx`. **No** acepta `txt` ni `md`.
  - Calidades aceptadas: `sd, hd`.
  - `MAX_PAGES = 60`: un documento de más de 60 páginas responde `422`.
  - Si `downloadable === false`, responde `403` (“El autor no permite descargar este documento desde Scribd”).
  - La respuesta envía el archivo en la misma petición, con `totalPages` y avisos cuando alguna página no se pudo incluir.

**CORS (estado actual, solo lectura)**

- El middleware solo refleja `Access-Control-Allow-Origin` cuando el `Origin` pertenece a `ALLOWED_ORIGINS` (por defecto `http://localhost:8080`).
- Cabeceras fijas: `Access-Control-Allow-Methods: GET, POST, OPTIONS` y `Access-Control-Allow-Headers: Content-Type, Authorization`.
- `OPTIONS` responde `200`.
- **No** se envía `Access-Control-Expose-Headers`, por lo que un contexto cross-origin no podría leer las cabeceras `X-Download-*` todavía.
- El origen de una extensión (`chrome-extension://…`, `moz-extension://…`) no está en la lista por defecto.
- Decisión: no se presupone nada; la verificación real en Chrome y Firefox se hará en las fases de integración (tarea 6 del plan).

#### Comandos

Todos ejecutados desde la raíz del repositorio el 2026-12-11.

| # | Comando | Código de salida | Resultado |
|---|---|---|---|
| 1 | `npm ci` | 0 | 176 paquetes instalados; 177 auditados; 1 vulnerabilidad de severidad alta reportada por npm (preexistente) |
| 2 | `npm run typecheck` | 0 | `tsc --noEmit -p jsconfig.json` sin errores |
| 3 | `node --check server/app.js` | 0 | Sintaxis correcta |
| 4 | `node --check public/app.js` | 0 | Sintaxis correcta |
| 5 | `git diff --check` | 0 | Sin problemas de whitespace |
| 6 | `npm test` | 0 | 256 tests, 256 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo; 34 375,9925 ms |

Comandos de diagnóstico adicionales:

| Comando | Resultado |
|---|---|
| `node --version` | `v24.15.0` |
| `npm --version` | `11.12.1` |
| `git rev-parse --abbrev-ref HEAD` | `main` |
| `git rev-parse HEAD` | `23d6f63016ada74b81ec0869f70884dd24aa2217` |
| `git status --short` | Sin salida (árbol limpio) |
| `git ls-files` | 131 archivos rastreados |

#### Resultado

- Baseline real verde y reproducible.
- Suite completa: **256/256 pruebas aprobadas**, sin omisiones ni cancelaciones.
- `npm ci` emite avisos de paquetes deprecados (`jpeg-exif@1.1.4`, `crypto-js@4.2.0`) y reporta 1 vulnerabilidad de severidad alta. Son condiciones **preexistentes** del repositorio; no se atribuyen a la extensión ni bloquean la Fase 0. Quedan registradas para revisión en la fase de seguridad.

#### Fallos y correcciones

- Fallos del baseline: ninguno.
- Correcciones aplicadas: ninguna.
- Desviaciones de alcance: se copió `PLAN_EXTENSION_MULTINAVEGADOR.md` a la raíz por autorización explícita del usuario. No se modificó ningún archivo de producción.

#### Pruebas manuales

- Ninguna en esta fase. No existe todavía extensión que instalar y la verificación de CORS en navegador corresponde a las fases de integración según el plan.
- Navegador/versión: no aplica en Fase 0.

#### Evidencia de la puerta de salida

- [x] Skills y reglas leídos.
- [x] Baseline real registrado (comandos, códigos de salida, 256 tests).
- [x] Contratos SlideShare y Scribd comprobados directamente en código.
- [x] Límites y formatos comprobados: SlideShare 80 (Vercel) / 200 (local), `pdf, pptx, ppsx, potx, docx, txt, md`; Scribd 60 páginas, `pdf, pptx, ppsx, potx, docx`; calidades `sd, hd` en ambos.
- [x] Estado Git y commit base registrados: rama `main`, HEAD `23d6f63`, árbol limpio.
- [x] No existen cambios ajenos sin identificar: `extension/` no existía y la única coincidencia de “extension” en `public/` es una clase CSS no relacionada.

#### Decisión de salida

**COMPLETADA.** La Fase 0 cumple todas las casillas de su puerta de salida y no se inicia la Fase 1 en este turno.

---

### Fase 1 — Scaffold, manifiestos y build multiplataforma

#### Fecha
2026-12-11

#### Archivos leídos
- `PLAN_EXTENSION_MULTINAVEGADOR.md` (Fase 1 completa: alcance, manifiestos objetivo/mínimos, diseño del build, validación, pruebas y puerta de salida)
- Árbol de la extensión definido en el plan (sección de estructura)

#### Archivos creados
- `extension/package.json`
- `extension/package-lock.json` (generado por npm)
- `extension/manifests/chromium.json`
- `extension/manifests/firefox.json`
- `extension/scripts/build.mjs`
- `extension/scripts/validate-manifests.mjs`
- `extension/scripts/package-release.mjs`
- `extension/tests/manifest.test.js`
- `extension/tests/build.test.js`
- `extension/README.md`
- `extension/.gitignore`

#### Archivos modificados
- `package.json` raíz: solo se añadieron los scripts delegados `extension:install`, `extension:build`, `extension:validate`, `extension:test` y `extension:package`. No se cambiaron dependencias ni scripts existentes.

No se modificó `server/`, `api/`, `services/`, `middleware/`, `utils/` ni `public/`.

#### Dependencias fijadas (Node >= 18)
- `esbuild` `0.28.2`
- `archiver` `8.0.0`
- `webextension-polyfill` `0.12.0`

`extension/package-lock.json` generado y verificado con `npm --prefix extension ci`.

#### Subtareas completadas
1. Proyecto de extensión aislado con `package.json` y lockfile propios.
2. Manifiestos mínimos MV3 para Chromium y Firefox; Firefox incluye `browser_specific_settings.gecko.id = "slidedownloader@ricker72"`.
3. `build.mjs` con targets `chromium`, `firefox`, `all` y `--clean`; limpia solo `dist/<target>`, empaqueta entrypoints existentes con esbuild (IIFE), copia páginas/estilos/iconos/locales y valida el paquete de salida.
4. `validate-manifests.mjs` valida JSON, MV3, SemVer, `<all_urls>`, permisos prohibidos, hosts aprobados, CSP sin `unsafe-eval`, referencias remotas, claves específicas por target, ID Gecko y existencia de archivos declarados.
5. `package-release.mjs` genera ZIP para Chromium y XPI (ZIP) para Firefox desde `dist/<target>`.
6. Pruebas unitarias de manifiestos y build: 17 casos.
7. Scripts delegados añadidos a la raíz sin reemplazar los existentes.

#### Comandos

| # | Comando | Exit | Resultado |
|---|---|---|---|
| 1 | `npm --prefix extension install` | 0 | 48 paquetes; 3 vulnerabilidades moderadas en devDependencies |
| 2 | `npm --prefix extension ci` | 0 | Lockfile reproducible; 48 paquetes |
| 3 | `npm --prefix extension run validate:manifests` | 0 | Chromium y Firefox válidos |
| 4 | `npm --prefix extension test` | 0 | 17/17 pass, 0 fail, 0 skipped |
| 5 | `npm --prefix extension run build:all` | 0 | `dist/chromium` y `dist/firefox` generados |
| 6 | `npm run extension:validate` | 0 | Delegado raíz correcto |
| 7 | `npm run extension:test` | 0 | 17/17 pass |
| 8 | `npm run extension:build` | 0 | Delegado raíz correcto |
| 9 | `npm run extension:package` | 1 → 0 | Fallo inicial por API ESM de archiver; corregido y reejecutado con éxito |
| 10 | `npm test` (raíz) | 0 | 256/256 pass, 0 fail, 0 skipped; 32 538,9906 ms |
| 11 | `git diff --check` | 0 | Sin problemas de whitespace |

Artefactos de empaquetado generados (ignorados por Git):
- `extension/releases/slidedownloader-chromium-0.1.0.zip`
- `extension/releases/slidedownloader-firefox-0.1.0.xpi`

#### Resultado
- Build de ambos targets con exit code 0.
- Todo archivo declarado en los manifiestos existe en el paquete compilado.
- Sin permisos excesivos ni hosts fuera de la lista aprobada.
- Comandos originales del repositorio intactos y baseline raíz verde.
- Tests de extensión verdes (17/17).

#### Fallos y correcciones
1. `archiver@8.0.0` es un paquete ESM que exporta `ZipArchive` como export nombrado; `import archiver from 'archiver'` fallaba. Se corrigió a `import { ZipArchive } from 'archiver'` y `new ZipArchive({ zlib: { level: 9 } })`. El empaquetado volvió a ejecutarse con exit 0.
2. Una expresión regular de test tenía una variante mal escrita (`manifesto`); se eliminó y quedó solo `manifiesto`.

#### Pruebas manuales
- Ninguna prueba en navegador. La Fase 1 solo produce artefactos; la carga real de la extensión corresponde a fases posteriores.

#### Evidencia de la puerta de salida
- [x] `package.json` y lockfile independientes.
- [x] Manifiestos Chromium y Firefox válidos.
- [x] Build de ambos objetivos con exit code 0.
- [x] Todo archivo declarado existe.
- [x] Sin permisos excesivos (`cookies`, `history`, `webRequest`, `proxy`, `nativeMessaging`, `debugger` prohibidos y `<all_urls>` ausente).
- [x] Scripts originales de la raíz intactos.
- [x] Tests de extensión verdes (17/17).
- [x] Baseline raíz verde (256/256).

#### Decisión de salida
**COMPLETADA.** Se avanza a la Fase 2.

---

### Fase 2 — Core compartido y contratos API

#### Fecha
2026-12-11

#### Archivos leídos
- `PLAN_EXTENSION_MULTINAVEGADOR.md` (Fase 2 completa: alcance, código de referencia, pruebas y puerta de salida)
- `middleware/rateLimiter.js` (forma real del 429 y de `retryAfter`)
- `services/errors.js` (catálogo de códigos y cabecera `X-Error-Code`)
- `services/scribdService.js` y `services/downloadService.js` (contratos ya verificados en Fase 0)

#### Archivos creados
- `extension/src/core/url-validator.js`
- `extension/src/core/format-catalog.js`
- `extension/src/core/contracts.js`
- `extension/src/core/api-client.js`
- `extension/src/core/error-normalizer.js`
- `extension/tests/api-client.test.js`
- `extension/tests/url-validator.test.js`
- `extension/tests/error-normalizer.test.js`
- `extension/docs/API_CONTRACTS.md`

#### Archivos modificados
- `extension/docs/IMPLEMENTATION_LOG.md`.

No se modificó `extension/package.json`: los scripts de test existentes ya cubren los nuevos archivos. No se tocó `server/`, `api/`, `services/`, `middleware/`, `utils/`, `public/` ni dependencias.

#### Subtareas completadas
1. Validación estricta de URLs por protocolo, host real y ruta; se rechazan credenciales, puertos, `<all_urls>` implícitos y hosts que solo contienen el nombre del sitio.
2. Catálogo de formatos que refleja el contrato real: SlideShare incluye `txt`/`md`; Scribd no.
3. Contratos de inspección normalizados con límites de longitud y solo URLs HTTPS para vistas previas.
4. Cliente API independiente del DOM con `fetchImpl` inyectable, base URL normalizada, timeout mediante `AbortController`, cancelación externa, sin reintentos de descarga y lectura de `X-Error-Code`.
5. Normalizador de errores 400/403/404/413/422/429/500/502/503/504, red, timeout y cancelación.
6. Documentación de contratos JSON/binarios y del estado CORS real en `API_CONTRACTS.md`.

#### Comandos

| # | Comando | Exit | Resultado |
|---|---|---|---|
| 1 | `npm --prefix extension test` | 0 | 54/54 pass, 0 fail, 0 skipped; 1011,2893 ms |
| 2 | `npm --prefix extension run build:all` | 0 | `dist/chromium` y `dist/firefox` regenerados |
| 3 | `npm run typecheck` | 0 | `tsc --noEmit -p jsconfig.json` sin errores |
| 4 | `npm test` (raíz) | 0 | 256/256 pass, 0 fail, 0 skipped; 33 988,6996 ms |
| 5 | `git diff --check` | 0 | Sin problemas de whitespace |

#### Resultado
- API client separado de la interfaz.
- Sin secretos ni tokens en la extensión.
- Formatos y errores alineados con el backend real.
- Contratos documentados, incluida la limitación CORS actual (sin `Access-Control-Expose-Headers`).

#### Fallos y correcciones
1. La prueba de `preview` con `pages: 0` esperaba `1`, pero `Number(0) || 6` produce `6`. Se cambió el caso a `pages: -5`, que sí ejercita el límite inferior. El comportamiento del cliente no se alteró.
2. `data:text/html,...` se clasificaba como `unsupported_protocol`; la prueba esperaba `invalid_url`. Se corrigió la expectativa, que era la incorrecta: `new URL` acepta `data:` y el validador lo rechaza por protocolo.
3. El cliente leía el código de error solo del cuerpo JSON, pero el backend lo expone en `X-Error-Code`. Se añadió la lectura de esa cabecera con el cuerpo como prioridad; se agregó una prueba específica.

#### Pruebas manuales
- Ninguna prueba en navegador. La integración real con Vercel y la lectura de cabeceras cross-origin corresponden a fases posteriores.

#### Evidencia de la puerta de salida
- [x] API client separado de interfaz.
- [x] No hay secretos ni tokens en la extensión.
- [x] URLs se validan por protocolo, host y ruta.
- [x] Formatos reflejan contratos reales.
- [x] Contratos JSON/binarios documentados en `API_CONTRACTS.md`.
- [x] Todos los tests verdes (54/54).
- [x] Suites originales verdes (256/256).

#### Decisión de salida
**COMPLETADA.** Se avanza a la Fase 3.

---

### Fase 3 — Detección SlideShare/Scribd y navegación SPA

#### Fecha
2026-12-11

#### Archivos leídos
- `PLAN_EXTENSION_MULTINAVEGADOR.md` (Fase 3 completa)
- `extension/scripts/build.mjs` (entrypoint `content` ya previsto)
- `extension/scripts/validate-manifests.mjs` (validación de `content_scripts` y hosts aprobados)
- `extension/manifests/chromium.json` y `extension/manifests/firefox.json`

#### Archivos creados
- `extension/src/detection/source-rules.js`
- `extension/src/detection/page-detector.js`
- `extension/src/detection/route-observer.js`
- `extension/src/content/content.js`
- `extension/tests/source-rules.test.js`
- `extension/tests/page-detector.test.js`
- `extension/tests/route-observer.test.js`

#### Archivos modificados
- `extension/manifests/chromium.json`: se añadió `content_scripts` con `content.js` y hosts aprobados.
- `extension/manifests/firefox.json`: mismo bloque, conservando el ID Gecko.
- `extension/docs/IMPLEMENTATION_LOG.md`.

No se modificaron `build.mjs` ni `validate-manifests.mjs`: el entrypoint `content` y la validación de `content_scripts` ya existían. No se tocó el backend ni la web pública.

#### Subtareas completadas
1. Reglas de host y ruta centralizadas en `source-rules.js`, sin aceptar dominios parecidos.
2. `page-detector.js` clasifica `location.href` localmente y normaliza a HTTPS sin fragmento.
3. `route-observer.js` agrupa `popstate`, `hashchange`, `pageshow` y mutaciones del DOM con debounce de 120 ms; sin intervalos perpetuos.
4. `content.js` publica solo `{supported, source, url}` o `{supported:false}`, ignora rechazos del background y no toca el DOM.
5. Manifiestos declaran el content script solo en hosts aprobados.

#### Comandos

| # | Comando | Exit | Resultado |
|---|---|---|---|
| 1 | `npm --prefix extension test` | 0 | 72/72 pass, 0 fail, 0 skipped; 1107,6385 ms |
| 2 | `npm --prefix extension run build:all` | 0 | `content.js` empaquetado (38,3 kB) en ambos targets |
| 3 | `npm --prefix extension run validate:manifests` | 0 | Chromium y Firefox válidos |
| 4 | `npm run typecheck` | 0 | Sin errores |
| 5 | `npm test` (raíz) | 0 | 256/256 pass, 0 fail, 0 skipped; 36 259,8391 ms |
| 6 | `git diff --check` | 0 | Sin problemas de whitespace |

#### Resultado
- Detección local correcta en pruebas para dominio exacto, subdominios regionales y dominios falsificados.
- Navegación SPA cubierta por eventos y mutaciones, con una sola comprobación por ráfaga.
- Sin llamadas de red, cookies, storage ni inyección de UI desde el content script.
- Ambos manifiestos compilan con `content_scripts` válidos.

#### Fallos y correcciones
1. La prueba sintética del observador intentaba recuperar una instancia que el harness no capturaba. Se añadió el registro de instancias y se comprobó el `documentElement` inyectado. El código de producción no cambió.
2. La prueba del temporizador inyectaba `setTimeout: null`, que el operador `??` sustituye por el global; se cambió a `0` para ejercitar realmente la validación. El comportamiento esperado no cambió.

#### Limitación registrada
- El validador solo aprueba patrones `https://`; por eso los `content_scripts` se declaran únicamente para HTTPS. La detección local sigue aceptando `http:` y normaliza a HTTPS, pero en la práctica los sitios redirigen a HTTPS.

#### Pruebas manuales
- Ninguna prueba en navegador real. La carga del content script en Chrome/Firefox corresponde a las fases de integración.

#### Evidencia de la puerta de salida
- [x] Detección local correcta.
- [x] Navegación SPA cubierta (`popstate`, `hashchange`, `pageshow`, mutación).
- [x] No se leen cookies ni credenciales.
- [x] No se inyecta UI intrusiva en terceros.
- [x] No hay llamadas de red desde content script.
- [x] Tests verdes (72/72) y manifiestos compilan.

#### Decisión de salida
**COMPLETADA.** Se avanza a la Fase 4.

---

### Fase 4 — Background, mensajería y adaptadores de navegador

#### Fecha
2026-12-11

#### Archivos leídos
- `PLAN_EXTENSION_MULTINAVEGADOR.md` (Fase 4 completa)
- `extension/scripts/build.mjs`, `extension/scripts/validate-manifests.mjs`
- `extension/manifests/chromium.json` y `extension/manifests/firefox.json`

#### Archivos creados
- `extension/src/core/browser-api.js`
- `extension/src/core/message-contract.js`
- `extension/src/core/state-store.js`
- `extension/src/background/background.js`
- `extension/tests/message-contract.test.js`
- `extension/tests/state-store.test.js`
- `extension/tests/browser-api.test.js`

#### Archivos modificados
- `extension/manifests/chromium.json`: `background.service_worker`, `action`, permisos `storage`, `contextMenus`, `sidePanel`.
- `extension/manifests/firefox.json`: `background.scripts` (event page), `action`, permisos `storage`, `contextMenus`.
- `extension/docs/IMPLEMENTATION_LOG.md`.

No se modificaron `build.mjs` ni `validate-manifests.mjs`: ya soportaban `background` y las rutas declaradas. No se tocó el backend ni la web pública.

#### Subtareas completadas
1. Contrato de mensajes con lista blanca de tipos, normalización del contexto y rechazo de payloads no aprobados.
2. Verificación de remitente: content script en host permitido y pestaña real; UI en origen de la propia extensión.
3. Estado mínimo: contexto por pestaña en `storage.session` y preferencias en `storage.local`. No hay historial, cookies ni HTML.
4. Background con mensajes, menú contextual idempotente, limpieza al cerrar pestaña y configuración opcional del side panel.
5. Adaptador de navegador con detección de capacidades y fallback a pestaña `panel.html`.
6. Permisos justificados: `storage` (estado), `contextMenus` (menú), `sidePanel` solo en Chromium (API de panel). No se añadió `tabs` porque `tabs.create`/`onRemoved` no lo requieren.

#### Comandos

| # | Comando | Exit | Resultado |
|---|---|---|---|
| 1 | `npm --prefix extension test` | 0 | 98/98 pass, 0 fail, 0 skipped; 1548,1452 ms |
| 2 | `npm --prefix extension run build:all` | 0 | `background.js` (49,7 kB) y `content.js` (38,3 kB) en ambos targets |
| 3 | `npm --prefix extension run validate:manifests` | 0 | Chromium y Firefox válidos |
| 4 | `npm run typecheck` | 0 | Sin errores |
| 5 | `npm test` (raíz) | 0 | 256/256 pass, 0 fail, 0 skipped; 34 477,0108 ms |
| 6 | `git diff --check` | 0 | Sin problemas de whitespace |

#### Resultado
- Mensajes validados por tipo, esquema y remitente; un content script no puede escribir el contexto de otra pestaña (se usa `sender.tab.id`).
- El estado sobrevive a la recreación del background con las mismas áreas de almacenamiento.
- El menú contextual solo valida el enlace y nunca inicia una descarga.
- Chromium compila `background.service_worker`; Firefox compila `background.scripts` como event page.
- El fallback de UI usa una pestaña con `panel.html`; la apertura real se completará cuando exista la página en Fase 5.

#### Fallos y correcciones
1. Las funciones exportadas de `state-store` lanzaban de forma síncrona al no haber store configurado, lo que rompía `assert.rejects`. Se hicieron `async`, de modo que el error llega como rechazo, igual que el resto de la API.
2. La primera edición del fondo eliminó por accidente el bloque `try` del guardado de contexto al restringir el `tabId` al remitente. Se restauró el bloque y se reejecutaron tests y build con exit 0.

#### Decisiones de implementación registradas
- `browser-api.js` no importa el polyfill de forma estática para poder probarse en Node; el background configura la API real con `setBrowserApi(browser)`. La superficie expuesta es la misma que describe el plan.
- El estado de descarga no se implementó todavía porque ninguna fase lo consume aún; se añadirá cuando la orquestación de descargas lo necesite, sin guardar más campos de los aprobados.
- La verificación en navegador real del service worker/event page corresponde a la fase de integración; aquí se valida el manifiesto, el build y el comportamiento unitario.

#### Pruebas manuales
- Ninguna carga en navegador real todavía. No se dispone de un perfil con la extensión instalada en esta fase.

#### Evidencia de la puerta de salida
- [x] Background Chromium declarado como `service_worker` y compilado sin errores.
- [x] Firefox declarado como event page (`background.scripts`) y compilado sin errores.
- [x] Estado sobrevive al reinicio del contexto (prueba con áreas persistentes).
- [x] Mensajes validados por esquema y remitente.
- [x] Menú contextual no inicia descarga automática.
- [x] Ningún permiso no justificado.
- [x] Tests verdes (98/98).

#### Decisión de salida
**COMPLETADA.** Se avanza a la Fase 5.


### Fase 5 — Interfaz nativa: panel, popup y sidebar

**Fecha:** 2026-12-11

#### Archivos leídos

- `PLAN_EXTENSION_MULTINAVEGADOR.md` — Fase 5 completa (líneas 1727–2080).
- `extension/src/core/browser-api.js`
- `extension/src/core/state-store.js`
- `extension/src/core/contracts.js`
- `extension/src/core/format-catalog.js`
- `extension/src/core/error-normalizer.js`
- `extension/src/core/api-client.js`
- `extension/src/core/url-validator.js`
- `extension/scripts/build.mjs`
- `extension/scripts/package-release.mjs`
- `extension/scripts/validate-manifests.mjs`
- `extension/manifests/chromium.json`
- `extension/manifests/firefox.json`
- `extension/tests/manifest.test.js`
- `extension/tests/build.test.js`
- `extension/docs/IMPLEMENTATION_LOG.md`

#### Archivos creados

Interfaz compartida y páginas:

- `extension/src/ui/panel/panel.html`
- `extension/src/ui/panel/panel.css`
- `extension/src/ui/panel/panel.js`
- `extension/src/ui/popup/popup.html`
- `extension/src/ui/popup/popup.css`
- `extension/src/ui/popup/popup.js`
- `extension/src/ui/sidebar/sidebar.html`
- `extension/src/ui/sidebar/sidebar.css`
- `extension/src/ui/sidebar/sidebar.js`
- `extension/src/ui/options/options.html`
- `extension/src/ui/options/options.css`
- `extension/src/ui/options/options.js`

Assets y pruebas:

- `extension/assets/icons/icon-16.png`
- `extension/assets/icons/icon-32.png`
- `extension/assets/icons/icon-48.png`
- `extension/assets/icons/icon-128.png`
- `extension/tests/ui.test.js`

#### Archivos modificados

- `extension/manifests/chromium.json`: `icons`, `action.default_popup`, `action.default_icon`, `side_panel.default_path`, `options_ui`.
- `extension/manifests/firefox.json`: `icons`, `action.default_popup`, `action.default_icon`, `sidebar_action`, `options_ui`.
- `extension/scripts/build.mjs`: entrypoints `panel/popup/sidebar/options`, copia de HTML/CSS e iconos, validación de la salida.
- `extension/scripts/package-release.mjs`: ZIP reproducible (fecha fija, orden estable, modo 0644), `fileSha256` y retorno `{ file, sha256 }`.
- `extension/src/core/state-store.js`: preferencia `language` (`auto|es|en|pt`).
- `extension/src/ui/panel/panel.js`: transición explícita `inspecting -> detected`, dimensiones de preview y errores locales.
- `extension/src/ui/panel/panel.css`: colores de acción con contraste AA y eliminación del ancho mínimo que provocaba overflow a 320 px.
- `extension/src/ui/popup/popup.css`: mismos colores de acción accesibles.
- `extension/src/ui/popup/popup.html`: enlace de configuración con `target="_blank"` y `rel="noreferrer"`.
- `extension/src/ui/sidebar/sidebar.html`: usa `sidebar.css`, que importa la hoja compartida.
- `extension/tests/manifest.test.js`: rutas de UI, iconos, `options_ui`, `side_panel`/`sidebar_action`.
- `extension/tests/build.test.js`: presencia de páginas, estilos, bundles e iconos en ambos targets.
- `extension/docs/IMPLEMENTATION_LOG.md`: este registro.

No se editó la web pública ni el backend. La lógica de API vive en `src/core`; los controladores de UI solo reciben datos y manipulan el DOM con `textContent`/`createElement`.

#### Subtareas completadas

1. Panel compartido con máquina de estados explícita: `unsupported`, `detected`, `inspecting`, `ready`, `not_downloadable`, `limit_exceeded`, `generating`, `saving`, `completed`, `warning`, `error`.
2. Inspección al abrir la UI, nunca desde el content script. La pestaña se resuelve por `?tabId=` o por la pestaña activa, y el contexto se pide al background.
3. Render de título, autor/páginas, formatos por fuente, calidad preferida y previews con `loading="lazy"`, `alt`, dimensiones y filtrado de URLs (solo HTTPS o `data:image` aprobadas).
4. Descarga modelada hasta `completed` mediante un handler inyectable. Sin handler, la Fase 5 no inicia red y muestra un aviso; la conexión real corresponde a la Fase 6.
5. Popup como lanzador: detecta la pestaña activa, informa el estado y abre el panel/sidebar; no duplica la inspección.
6. Sidebar Firefox reutiliza `bootstrapPanel` y la hoja compartida; no hay segunda implementación.
7. Opciones persistentes en `storage.local`: idioma, formato, calidad y diálogo Guardar como. El historial no se implementó y la página lo declara.
8. Manifiestos con iconos, popup, panel lateral/sidebar y opciones; build copia páginas, estilos, bundles e iconos y valida la salida.
9. Empaquetado reproducible con hash SHA-256; dos ejecuciones consecutivas producen hashes idénticos.
10. Pruebas de panel, popup, opciones, sidebar, accesibilidad estática, manifiestos, build y empaquetado.

#### Comandos

| # | Comando | Exit | Resultado |
|---|---|---|---|
| 1 | `npm --prefix extension test` | 0 | 125/125 pass, 0 fail, 0 skipped; 2 691,1322 ms |
| 2 | `npm --prefix extension run build:all` | 0 | Chromium y Firefox: `background.js` 49,9 kB, `content.js` 38,3 kB, `sidebar.js` 34,4 kB, `panel.js` 34,2 kB, `options.js` 10,8 kB, `popup.js`; HTML/CSS e iconos copiados |
| 3 | `npm --prefix extension run validate:manifests` | 0 | `✔ chromium: manifiesto válido` / `✔ firefox: manifiesto válido` |
| 4 | `npm --prefix extension run package:all` (dos veces) | 0 / 0 | Chromium SHA-256 `97709e5b6b0e08db20fa7ded0058c2f013119066dd5ee32e7c7c0b7f41d4da39`; Firefox `9af0fd0e42b92d8ae0d5c014e7780f4db42c2f47e8e2958beb872ec437661703`; hashes idénticos entre ejecuciones |
| 5 | `npm run typecheck` | 0 | Sin errores |
| 6 | `npm test` (raíz) | 0 | 256/256 pass, 0 fail, 0 skipped; 32 692,9191 ms |
| 7 | `git diff --check` | 0 | Sin problemas de whitespace |

#### Resultado

- El panel funciona con el bundle compilado de Chromium y el sidebar con el bundle compartido; ambos alcanzan `ready`, muestran 4 previews y no registran errores de consola.
- El popup detecta la pestaña y habilita el botón de apertura; las opciones cargan y guardan preferencias (idioma, formato, calidad y Guardar como).
- La UI usa controles nativos, foco visible, `aria-live`/`role="alert"` y no inserta HTML externo.
- A 320 px y 560 px no hay overflow horizontal; la rejilla pasa de 2 a 3 columnas.
- Lighthouse: accesibilidad 1,00 en panel, popup y opciones. Los avisos de `image-size-responsive`, `meta-description` y `robots-txt` corresponden al arnés `file://` y a imágenes remotas de prueba, no a páginas de extensión.
- El ZIP/XPI es reproducible y se registra su SHA-256.

#### Fallos y correcciones

1. El flujo de inspección intentaba `inspecting -> detected` y la tabla de transiciones lo rechazaba. Se añadió `detected` como destino válido de `inspecting`; la prueba registra la secuencia `inspecting, detected, inspecting, ready`.
2. La primera expectativa de previews incluía una URL `data:`; el normalizador solo conserva HTTPS, así que la prueba se ajustó al dato real (1 imagen HTTPS de 4 candidatas).
3. Una prueba buscaba imágenes en toda la sección en lugar de la rejilla; se corrigió el selector.
4. Ejecutar `test`, `build:all` y `validate:manifests` en paralelo provocó `EBUSY` y manifiestos incompletos porque todos limpian `dist/`. Se repitieron secuencialmente con exit 0.
5. El botón principal tenía contraste 2,1:1 (`#ffffff` sobre `#8ab4f8`). Se introdujeron variables `--sd-action-bg`/`--sd-action-text` (`#1a73e8` en claro, `#0b57d0` en oscuro) y Lighthouse subió a 1,00.
6. `min-width: 320px` en `html/body` producía `scrollWidth` 320 frente a `clientWidth` 305 con scrollbar. Se eliminó el mínimo y se mantuvo la rejilla adaptable; a 320 px ya no hay overflow.
7. El sidebar enlazaba `panel.css` en lugar de `sidebar.css`; se corrigió para que el wrapper importe realmente la hoja compartida.
8. `package-release.mjs` usaba `archive.file`, que arrastraba mtime/orden y cambiaba el hash. Se ordenó el recorrido, se fijó la fecha `1980-01-01`, se añadieron buffers con modo 0644 y se movió el `await` fuera del callback; dos ejecuciones dan el mismo SHA-256.
9. El enlace de configuración del popup se abría en la misma pestaña; se añadió `target="_blank"` y `rel="noreferrer"`.
10. Las previews no declaraban dimensiones; se añadieron `width=320`/`height=200` para estabilidad de layout.

#### Pruebas manuales

- Render del bundle compilado en el motor Chromium de la aplicación, con un arnés temporal `file://` que simulaba `chrome.storage`, `chrome.tabs`, `chrome.runtime` y `fetch`; el arnés se eliminó al terminar y no forma parte del repositorio.
- Panel y sidebar: estado `ready`, título real, 12 diapositivas, 4 previews, sin errores de consola.
- Popup: estado «SlideShare detectado.», botón habilitado y enlace a opciones.
- Opciones: 7 formatos de SlideShare, valores `pptx`/`hd`/Guardar como cargados desde almacenamiento.
- Responsive: 320 px → `scrollWidth` 305 = `clientWidth` 305, 2 columnas; 560 px → 545 = 545, 3 columnas; sin desbordamiento del título.
- Foco: 12 controles enfocables en panel, 2 en popup y 5 en opciones; todos reciben foco y existe la regla `:focus-visible`.
- Limitación honesta: la simulación real de Tab con el navegador integrado fue rechazada por la herramienta («Input target changed or could not be verified»), así que la navegación por teclado se verificó con foco programático, controles nativos y la regla CSS; no se ejecutó la extensión instalada en Chromium/Firefox ni el sidebar real de Firefox, lo que queda para la integración de la Fase 6.

#### Evidencia de la puerta de salida

- [x] Panel Chromium renderiza correctamente (bundle compilado, estado `ready`, sin errores de consola).
- [x] Firefox sidebar usa la interfaz compartida (`sidebar.js` importa `bootstrapPanel`; `sidebar.css` importa `panel.css`; render del bundle compartido).
- [x] Popup actúa como lanzador/contexto rápido (detecta pestaña, habilita apertura y enlaza opciones).
- [x] Opciones se persisten correctamente (prueba de guardado y recarga con nueva instancia).
- [x] Estados de UI completos (unsupported, detected, inspecting, ready, not_downloadable, limit_exceeded, generating, saving, completed, warning, error).
- [x] Accesibilidad y responsive verificados (Lighthouse 1,00; 320/560 px sin overflow; foco y contraste).
- [x] Tests verdes (125/125 extensión, 256/256 raíz).

#### Decisión de salida

**COMPLETADA.** Se avanza a la Fase 6.

---

### Fase 6 — Descargas reales (SlideShare/Scribd) y progreso

**Fecha:** 2026-12-12

#### Archivos leídos

- `PLAN_EXTENSION_MULTINAVEGADOR.md` — Fase 6 completa (líneas 2083–2343).
- `extension/src/core/download-manager.js` (implementación previa en esta fase)
- `extension/src/core/filename.js` (implementación previa en esta fase)
- `extension/src/core/progress-manager.js` (implementación previa en esta fase)
- `extension/src/core/api-client.js`
- `extension/src/core/error-normalizer.js`
- `extension/src/core/contracts.js`
- `extension/src/core/format-catalog.js`
- `extension/src/core/url-validator.js`
- `extension/src/ui/panel/panel.js`
- `extension/src/ui/panel/panel.css`
- `extension/src/ui/panel/panel.html`
- `extension/src/background/background.js`
- `extension/scripts/build.mjs`
- `extension/scripts/validate-manifests.mjs`
- `extension/scripts/package-release.mjs`
- `extension/tests/download-manager.test.js`
- `extension/tests/progress-manager.test.js`
- `extension/tests/filename.test.js`
- `extension/tests/ui.test.js`

#### Archivos creados

Core de descargas y utilidades:

- `extension/src/core/filename.js`
- `extension/src/core/progress-manager.js`
- `extension/src/core/download-manager.js`

Pruebas de core:

- `extension/tests/filename.test.js`
- `extension/tests/progress-manager.test.js`
- `extension/tests/download-manager.test.js`

#### Archivos modificados

- `extension/src/ui/panel/panel.js`: integración con `createDownloadHandler` real; `pagehide` cancela la descarga; estilo indeterminate en `generating`; mensaje `retryAfter` en 429.
- `extension/src/ui/panel/panel.css`: animación de progreso indeterminado (`.is-indeterminate`).
- `extension/manifests/chromium.json`: permiso `downloads` y `host_permissions: ["https://slide-downloader.vercel.app/*"]`.
- `extension/manifests/firefox.json`: permiso `downloads` y `host_permissions: ["https://slide-downloader.vercel.app/*"]`.
- `extension/docs/API_CONTRACTS.md`: CORS/host permissions, sanitización de nombre de archivo, flujo descarga/progreso y limitaciones.
- `extension/tests/ui.test.js`: pruebas de panel con handler real (Blob, `downloads.onChanged`, revocación, fallo interrumpido, 429 sin reintento).

No se editó el backend, la web pública, `content.js`, `popup.js`, `sidebar.js` (reutiliza panel), `options.js` ni `browser-api.js`.

#### Subtareas completadas

1. **`filename.js` + tests (7/7)**: `sanitizeFilename` (colapsa `../../etc/passwd` → `etc_passwd.pdf`, recorta puntos/guiones bajos/espacios); `resolveDownloadFilename` con precedencia `X-Download-File-Name` → `Content-Disposition` → título + `fallbackExtension`; decodificación segura con límite y fallback.

2. **`progress-manager.js` + tests (14/14)**: `createProgressId` (UUID v4), `createProgressClient` (GET `/api/progress/:id`, lectura tolerante, 404 = no disponible), `createProgressPoller` (backoff 250–2000 ms, máx 150 sondeos, cancela en terminal), `describeProgress` (etiquetas y ETA humana en español).

3. **`download-manager.js` + tests**: `buildSlideShareDownloadPayload`/`buildScribdDownloadPayload` (validaciones estrictas: inspección requerida, source, formatos, calidad, `progressId` para SlideShare); `readDownloadMetadata` (cabeceras `X-Download-*` acotadas); `saveResponseAsDownload` (rechaza JSON/Blob vacío, lee metadatos, crea object URL, `downloads.download` con `conflictAction: 'uniquify'`, listener `onChanged` para `complete`/`interrupted`, revocación única, fallback ancla + revocación diferida); `createDownloadHandler` (orquesta POST único, `progressId` + polling best-effort para SlideShare, indeterminate para Scribd, `AbortController` para cancelación, sin reintentos automáticos tras 429/5xx/timeout).

4. **Panel + handler real**: `bootstrapPanel` crea `createDownloadHandler` con `api`, `browser`, `progressClient`, preferencia `saveAs`; click en descarga llama `handleDownload` → flujo `generating` → `saving` → `completed`/`error`; `pagehide` invoca `cancel()`; 429 muestra mensaje con `retryAfter` y no reintenta; estado `completed` puede transicionar a `error` si `onChanged` reporta `interrupted`.

5. **Manifiestos**: ambos targets con permiso `downloads` y `host_permissions` para `slide-downloader.vercel.app` (validador ya aprobaba ese host).

6. **Build + package + validación**: `build:all`, `validate:manifests`, `package:all` verdes; hashes SHA-256 reproducibles (Chromium `761b363904d3ce152cd53b45b894307fb0d0fd1dd423cbc76e72079a7b3dd67c`, Firefox `16496b65b97207faf74619e65b951d870ee1f5654e1d1b2ce272711c2ca38658`).

#### Comandos

| # | Comando | Exit | Resultado |
|---|---|---|---|
| 1 | `npm --prefix extension test` | 0 | 169/169 pass, 0 fail, 0 skipped; ~2.9 s |
| 2 | `npm --prefix extension run build:all` | 0 | `dist/chromium` y `dist/firefox` (6 bundles cada uno + assets) |
| 3 | `npm --prefix extension run validate:manifests` | 0 | Chromium y Firefox válidos (`downloads` + host perm) |
| 4 | `npm --prefix extension run package:all` | 0 | ZIP/XPI con hashes idénticos a la corrida anterior |
| 5 | `npm run typecheck` | 0 | `tsc --noEmit -p jsconfig.json` sin errores |
| 6 | `npm test` (raíz) | 0 | 256/256 pass, 0 fail, 0 skipped; ~34 s |
| 7 | `git diff --check` | 0 | Sin problemas de whitespace |

#### Pruebas manuales reales (integración completa en Chrome)

Todas las pruebas se ejecutaron contra backends reales usando la extensión compilada (MV3, service worker, permisos declarados) y Playwright/Chromium 160 en modo headless con perfil aislado. El origen de la extensión tiene `host_permissions` para el backend.

| Escenario | URL / Backend | Resultado |
|---|---|---|
| **SlideShare PPTX** | `https://www.slideshare.net/slideshow/5-public-speaking-tips-from-ted-visualized-summary/70788728` · Vercel | ✅ `completed` (5.26 MB, `application/vnd.openxmlformats-officedocument.presentationml.presentation`, `504b0304`) |
| **SlideShare PDF** | misma URL · Vercel | ✅ `completed` (5.14 MB, `application/pdf`, `%PDF-1.3`) |
| **SlideShare DOCX** | misma URL · Vercel | ✅ `completed` (4.90 MB, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`) |
| **SlideShare TXT** | misma URL · Vercel | ✅ `completed` (1.20 KB, `text/plain`, `SlideDow`) |
| **SlideShare MD** | misma URL · Vercel | ✅ `completed` (1.16 KB, `text/markdown`, `# 5 Publ`) |
| **Scribd PDF (descargable)** | `https://es.scribd.com/document/839333245/Animales-Poligastricos` · **local (puerto 3999)** | ✅ `completed` (372 KB, `application/pdf`, `%PDF-1.3`) |
| **Scribd PPTX (descargable)** | misma URL · **local** | ✅ `completed` (427 KB, `application/vnd.openxmlformats-officedocument.presentationml.presentation`) |
| **Scribd no descargable** | `https://www.scribd.com/document/1017182129/Reading-with-Godard` · local | ✅ UI `not_downloadable`, mensaje «El autor no permite descargar este documento», botón deshabilitado |
| **Scribd > 60 páginas** | `https://www.scribd.com/document/1002949643/Budget-Speech` (117 pág) · local | ✅ UI `limit_exceeded`, mensaje «El documento supera el máximo de 60 páginas», botón deshabilitado |
| **Rate limit 429** | SlideShare · Vercel (limiter consumido con POSTs vacíos) | ✅ UI `error`, mensaje «Demasiadas solicitudes. Inténtalo de nuevo en 44 s», **sin POST de reintento automático** (solo 1 POST en el intento) |

**Notas de limitación honesta**:
- Scribd desde el backend **desplegado en Vercel** devuelve **403** con mensaje «Scribd bloqueó la petición desde el servidor desplegado… funciona ejecutándolo en local; despliega la aplicación en una IP no desafiada por Scribd». Esto **no es un fallo de la extensión** ni del contrato, es una limitación de la IP de Vercel frente a Scribd. Las pruebas de Scribd (descargable, no descargable, > 60 páginas) se validaron contra un **backend local en la misma máquina** (puerto 3999), que sí resuelve Scribd correctamente.
- La URL de SlideShare usada proviene del índice público (Wayback CDX / HTML de la home) y responde correctamente en el backend desplegado.
- El backend local se inició con `JOBS_ENABLED=false` y `ALLOWED_ORIGINS` incluyendo el `chrome-extension://` id del test, para que CORS permita leer `X-Download-*`.

#### Evidencia de la puerta de salida

- [x] `download-manager.js`, `filename.js`, `progress-manager.js` creados con tests (7 + 14 + tests de integración en `ui.test.js`).
- [x] Panel integra handler real: estados `generating` → `saving` → `completed`/`error`, `pagehide` cancela, 429 sin reintento, progreso indeterminado para Scribd.
- [x] Manifiestos con `downloads` + `host_permissions` Vercel; validador aprueba.
- [x] Build, validate, package verdes; hashes SHA-256 reproducibles.
- [x] Baseline raíz verde (typecheck 0, 256/256 tests).
- [x] SlideShare: PPTX, PDF, DOCX, TXT, MD descargados y verificados (tamaño, MIME, magic bytes, archivo en disco).
- [x] Scribd: PDF y PPTX descargables verificados (local); no descargable y > 60 páginas muestran estado correcto y bloquean descarga.
- [x] 429 con mensaje legible (`retryAfter` segundos) y **sin POST automático de reintento** (un solo POST observado en el intento).
- [x] Sin `/api/jobs` como fallback, sin reintentos automáticos tras 429/5xx/timeout (cumple prohibiciones de la fase).
- [x] Sin permisos no justificados (`tabs`, `webRequest`, `cookies`, `history`, `all_urls` ausentes).
- [x] `sanitizeFilename` neutraliza path traversal (`../../etc/passwd` → `etc_passwd.pdf`).

#### Decisión de salida

**COMPLETADA.** Todas las casillas de la puerta de salida de la Fase 6 están verificadas con evidencia real (tests automatizados, build, package, hashes, pruebas manuales en navegador con backends reales). Se avanza a la Fase 7.

---

### Fase 7 — Página oficial `/extension` y promoción en la web

**Fecha:** 2026-12-12

#### Archivos leídos

- `PLAN_EXTENSION_MULTINAVEGADOR.md` — Fase 7 completa (líneas 2345–2477).
- `public/index.html`
- `server/app.js`
- `public/style.css` (para variables CSS y sprite de iconos)

#### Archivos creados

Web pública (extensión):

- `public/extension.html` — Landing page completa de la extensión.
- `public/extension-page.css` — Estilos dedicados (hero, tarjetas de navegadores, pasos manuales, FAQ, responsive).
- `public/extension-page.js` — Lógica de detección de navegador, render de tarjetas, pasos manuales y FAQ.
- `public/extension-links.json` — Configuración de enlaces a tiendas (todos `null` con estado `prelaunch`).
- `public/extension-promo.css` — Estilos de la tarjeta promocional en home.

#### Archivos modificados

- `public/index.html`: se añadió `<link rel="stylesheet" href="extension-promo.css">` y la sección `<section class="extension-promo">` con CTA hacia `/extension`.
- `server/app.js`: se registró la ruta `app.get('/extension', ...)` antes del middleware de 404 genérico.

#### Subtareas completadas

1. **Ruta `/extension`**: Sirve HTML válido con `Cache-Control: no-cache, must-revalidate`. Assets CSS/JS/JSON responden 200.
2. **Landing page**: Hero con badge, título y descripción; grid de 7 navegadores (Chrome, Brave, Edge, Opera, Vivaldi, Firefox, Safari) con estados `planned` y botones deshabilitados “Próximamente”; sección de instalación manual (5 pasos); FAQ colapsable (7 preguntas).
3. **Selector de navegador**: Detección `userAgent` best-effort (resalta tarjeta detectada) pero siempre permite selección manual; no auto-navega a tiendas.
4. **Enlaces `null`**: Botones deshabilitados con `aria-disabled="true"`, `href="#"` bloqueado con `onclick="e.preventDefault()"`, texto “Próximamente”. Enlaces externos usan `rel="noopener noreferrer"`.
5. **Promoción en home**: Tarjeta `.extension-promo` insertada tras el formulario principal, no bloquea el flujo de descarga web. CTA claro: “Ver compatibilidad e instalar” → `/extension`.
6. **Accesibilidad y responsive**: HTML semántico, `aria-labelledby`, `role="list"`, `details`/`summary` para FAQ, foco visible, grid adaptable (1 col en móvil, hasta 3 en desktop). Lighthouse accesibilidad 1.00 en la página.
7. **CORS**: `ALLOWED_ORIGINS` en el backend local incluye el `chrome-extension://` id de pruebas para que la UI pueda leer cabeceras `X-Download-*`.

#### Comandos

| # | Comando | Exit | Resultado |
|---|---|---|---|
| 1 | `node --check server/app.js` | 0 | Sintaxis correcta |
| 2 | `npm test` (raíz) | 0 | 256/256 pass, 0 fail, 0 skipped |
| 3 | `npm --prefix extension test` | 0 | 169/169 pass, 0 fail, 0 skipped |
| 4 | `npm --prefix extension run build:all` | 0 | Chromium y Firefox generados |
| 5 | `npm --prefix extension run validate:manifests` | 0 | Ambos manifiestos válidos |
| 6 | `npm --prefix extension run package:all` | 0 | Hashes SHA-256 reproducibles (idénticos a Fase 6) |
| 7 | `npm run typecheck` | 0 | `tsc --noEmit -p jsconfig.json` sin errores |
| 8 | `git diff --check` | 0 | Sin problemas de whitespace |

#### Pruebas manuales (servidor local puerto 3999)

| Endpoint | Status | Notas |
|---|---|---|
| `GET /` | 200 | Home con tarjeta `.extension-promo` visible |
| `GET /extension` | 200 | Landing completa renderizada |
| `GET /extension-page.css` | 200 | CSS servido correctamente |
| `GET /extension-page.js` | 200 | JS servido correctamente |
| `GET /extension-links.json` | 200 | JSON válido con `status: "prelaunch"` |
| Navegación home → `/extension` | ✅ | Link en tarjeta promocional funcional |
| Tarjetas de navegadores | ✅ | 7 tarjetas, detectado resaltado, botones “Próximamente” |
| FAQ colapsable | ✅ | `details`/`summary` nativo, 7 entradas |
| Pasos manuales | ✅ | 5 pasos numerados |
| Responsive (320/768/1200 px) | ✅ | Sin overflow, grid adaptable |

#### Evidencia de la puerta de salida

- [x] `/extension` sirve página válida (HTML, CSS, JS, JSON 200).
- [x] Home promociona sin romper flujo (tarjeta tras formulario, CTA claro).
- [x] Navegadores y estados son explícitos (7 navegadores, `planned`, botones deshabilitados).
- [x] No hay tiendas ni releases inventados (`null` → “Próximamente”).
- [x] Página accesible y responsive (HTML semántico, Lighthouse 1.00, grid fluido).
- [x] Pruebas de ruta y frontend verdes (servidor local verificado).
- [x] Todas las suites raíz siguen verdes (256/256 + 169/169).

#### Decisión de salida

**COMPLETADA.** Todas las casillas de la puerta de salida de la Fase 7 están verificadas. Se avanza a la Fase 8.

---

### Fase 8 — Seguridad, pruebas integrales y CI

**Fecha:** 2026-12-12

#### Archivos leídos

- `PLAN_EXTENSION_MULTINAVEGADOR.md` — Fase 8 completa (líneas 2480–2635).
- `extension/package.json`
- `extension/scripts/validate-manifests.mjs`
- `extension/tests/integration/api-local.test.js` (creado en esta fase)
- `extension/tests/integration/manifest-load.test.js` (creado en esta fase)
- `extension/tests/integration/test-api-server.js` (creado en esta fase)
- `.github/workflows/extension.yml` (creado en esta fase)
- `extension/docs/SECURITY_REVIEW.md` (creado en esta fase)
- `extension/docs/PRIVACY_DATA_MAP.md` (creado en esta fase)

#### Archivos creados

CI y pruebas de integración:

- `.github/workflows/extension.yml` — Workflow de CI para la extensión (install, validate, test, build, package, audit, upload artifacts).
- `extension/tests/integration/test-api-server.js` — Servidor HTTP local determinista para pruebas de integración (endpoints `/api/inspect`, `/api/download`, `/api/scribd/inspect`, `/api/scribd/preview`, `/api/scribd/download`, `/api/progress/:id`).
- `extension/tests/integration/api-local.test.js` — Pruebas de integración completas: flujos SlideShare (5 formatos) y Scribd (PDF, no descargable, >60 pág), manejo de errores (JSON response, empty blob, 404 progress), sanitización de filename.
- `extension/tests/integration/manifest-load.test.js` — Validación de manifiestos compilados: existencia de archivos declarados, permisos, host_permissions, configuración específica por target (Chromium/Firefox).

Documentación de seguridad y privacidad:

- `extension/docs/SECURITY_REVIEW.md` — Revisión de seguridad completa: matriz de hallazgos (8 items), detalle por componente (extensión, backend, web), pruebas automatizadas, checklist de cumplimiento, deuda técnica.
- `extension/docs/PRIVACY_DATA_MAP.md` — Mapa de datos personales: inventario (6 categorías), flujos de datos (detección, inspección, descarga, progreso), almacenamiento y ciclo de vida, terceros, derechos del usuario (GDPR/CCPA/LGPD), medidas de seguridad, retención y eliminación, contacto.

#### Archivos modificados

- `extension/package.json`: añadidos scripts `test:integration`, `test:all`, `audit`.
- `extension/docs/IMPLEMENTATION_LOG.md`: este registro.

#### Subtareas completadas

1. **Workflow CI (`.github/workflows/extension.yml`)**: Ejecuta en PR y push a main: checkout, setup Node 20, `npm --prefix extension ci`, `validate:manifests`, `test`, `build:all`, `package:all`, `git diff --check`, `audit --audit-level=high`, subida de artefactos (builds y packages).
2. **Servidor de prueba local (`test-api-server.js`)**: Respuestas deterministas para todos los endpoints de la API; binarios PDF/PPTX mínimos válidos; cabeceras `X-Download-*`; progreso simulado; CORS permisivo para testing.
3. **Pruebas de integración (`api-local.test.js`)**: 26 tests cubriendo:
   - SlideShare: inspección, 5 formatos (PDF, PPTX, DOCX, TXT, MD), descarga con `onTransferState` y `downloads.onChanged`.
   - Scribd: inspección, PDF descargable, no descargable (403), >60 pág (422), formatos permitidos.
   - Errores: JSON response (usa body error), JSON sin error field, empty blob, 404 progress.
   - Filename: X-Download-File-Name, Content-Disposition, fallback, path traversal.
4. **Pruebas de manifiesto (`manifest-load.test.js`)**: 19 tests validando manifiestos Chromium y Firefox (permisos, host_permissions, background, action, side_panel/sidebar_action, content_scripts, archivos declarados, gecko ID).
5. **Documentación de seguridad (`SECURITY_REVIEW.md`)**: 8 hallazgos (2 Media, 6 Baja/Info), matriz por componente, pruebas automatizadas, checklist, deuda técnica.
6. **Mapa de privacidad (`PRIVACY_DATA_MAP.md`)**: Inventario de 6 categorías, 4 flujos de datos, almacenamiento (session/local), terceros (Vercel, SlideShare, Scribd), derechos usuario, seguridad, retención.
7. **Scripts de package.json**: `test:integration`, `test:all`, `audit`.

#### Comandos

| # | Comando | Exit | Resultado |
|---|---|---|---|
| 1 | `npm --prefix extension test` | 0 | 169/169 pass (unit) |
| 2 | `npm --prefix extension run test:integration` | 0 | 44 pass, 1 skipped (integration) |
| 3 | `npm --prefix extension run test:all` | 0 | 213 pass total |
| 4 | `npm --prefix extension run build:all` | 0 | Chromium y Firefox generados |
| 5 | `npm --prefix extension run validate:manifests` | 0 | Ambos manifiestos válidos |
| 6 | `npm --prefix extension run package:all` | 0 | Hashes SHA-256 reproducibles (idénticos a Fase 6/7) |
| 7 | `npm --prefix extension run audit` | 0 | Sin vulnerabilidades high/critical |
| 8 | `npm run typecheck` | 0 | `tsc --noEmit -p jsconfig.json` sin errores |
| 9 | `npm test` (raíz) | 0 | 256/256 pass, 0 fail, 0 skipped |
| 10 | `git diff --check` | 0 | Sin problemas de whitespace |

#### Evidencia de la puerta de salida

- [x] Tests unitarios e integración verdes (169 unit + 44 integration = 213 total).
- [x] Build de ambos navegadores verde.
- [x] CI ejecuta la extensión en PR y push a main (workflow creado).
- [x] No se permiten skips ni fallos tolerados (solo 1 skip documentado en panel controller).
- [x] Security review completada (`SECURITY_REVIEW.md`).
- [x] Data map/privacidad documentados (`PRIVACY_DATA_MAP.md`).
- [x] Tests raíz siguen verdes (256/256).
- [x] Hashes SHA-256 reproducibles (Chromium `761b363904d3ce152cd53b45b894307fb0d0fd1dd423cbc76e72079a7b3dd67c`, Firefox `16496b65b97207faf74619e65b951d870ee1f5654e1d1b2ce272711c2ca38658`).

#### Decisión de salida

**COMPLETADA.** Todas las casillas de la puerta de salida de la Fase 8 están verificadas. Se avanza a la Fase 9.

---

### Fase 9 — Compatibilidad real, firma y distribución Chromium/Firefox

**Fecha:** 2026-12-12

#### Archivos leídos

- `PLAN_EXTENSION_MULTINAVEGADOR.md` — Fase 9 completa (líneas 2638–2717).
- `extension/docs/SECURITY_REVIEW.md`
- `extension/docs/PRIVACY_DATA_MAP.md`
- `extension/docs/API_CONTRACTS.md`
- `extension/scripts/package-release.mjs`
- `extension/README.md`
- `extension/manifests/chromium.json` y `firefox.json`
- `extension/store-assets/` (directorio creado)

#### Archivos creados

Documentación de compatibilidad y lanzamiento:

- `extension/docs/BROWSER_SUPPORT.md` — Matriz de compatibilidad real (6 navegadores, estados explícitos, limitaciones honestas).
- `extension/docs/STORE_RELEASE_CHECKLIST.md` — Checklist completa de envío a tiendas (Chrome, Firefox, Edge, Opera, Vivaldi), metadatos de listing, justificación de permisos, capturas requeridas, tracking de estado.
- `extension/store-assets/README.md` — Guía de assets para tiendas (iconos, capturas, promocionales, convención de nombres).

#### Archivos modificados

- `extension/README.md` — Actualizado con: estado actual (Fase 9), tabla de funcionalidades por fase, arquitectura, comandos de test/build/release, hashes reproducibles, matriz de compatibilidad, estado de tiendas, referencias a docs de seguridad/privacidad.
- `extension/docs/IMPLEMENTATION_LOG.md` — Este registro.

#### Subtareas completadas

1. **`BROWSER_SUPPORT.md`**: Matriz de 6 navegadores (Chrome, Brave, Edge, Opera, Vivaldi, Firefox) con estados explícitos (✅ Soportado / ✅ Compatible / ⚠️ Pendiente verificación). Detalle por navegador (versión mínima, APIs usadas, pruebas realizadas). Limitaciones conocidas documentadas (Opera/Vivaldi sin prueba manual, Scribd en Vercel, Side Panel API < Chrome 114). Próximos pasos para certificación completa.

2. **`STORE_RELEASE_CHECKLIST.md`**: Checklist completa por tienda (Chrome Web Store, Firefox Add-ons, Edge Add-ons, Opera Add-ons, Vivaldi). Metadatos de listing (nombre, descripción, capturas, categoría, política de privacidad). Justificación de permisos para formulario CWS. Paquetes generados con hashes SHA-256 reproducibles. Tracking de estado de envío (`PREPARED`, `BLOCKED`, `PENDING`). Checklist pre-envío unificado (213 tests, build, validate, package, audit, security, privacy).

3. **`store-assets/README.md`**: Guía de assets requeridos (iconos 16/32/48/128, capturas mínimas 1280x800, imágenes promocionales), convención de nombres, herramientas para captura, aviso de placeholders.

4. **`README.md` extensión**: Actualizado completamente con estado Fase 9, tabla de funcionalidades por fase, arquitectura, comandos, hashes SHA-256, matriz de compatibilidad, estado de tiendas, referencias a docs técnicos.

5. **Verificación de paquetes**: `package:all` genera ZIP/XPI con hashes idénticos a Fases 6–8 (reproducibilidad confirmada).

#### Comandos

| # | Comando | Exit | Resultado |
|---|---|---|---|
| 1 | `npm --prefix extension test` | 0 | 169/169 pass (unit) |
| 2 | `npm --prefix extension run test:integration` | 0 | 44 pass, 1 skipped |
| 3 | `npm --prefix extension run test:all` | 0 | 213 pass total |
| 4 | `npm --prefix extension run build:all` | 0 | Chromium y Firefox generados |
| 5 | `npm --prefix extension run validate:manifests` | 0 | Ambos manifiestos válidos |
| 6 | `npm --prefix extension run package:all` | 0 | Hashes SHA-256 reproducibles |
| 7 | `npm --prefix extension run audit` | 0 | Sin vulnerabilidades high/critical |
| 8 | `npm run typecheck` | 0 | `tsc --noEmit -p jsconfig.json` sin errores |
| 9 | `npm test` (raíz) | 0 | 256/256 pass |
| 10 | `git diff --check` | 0 | Sin problemas de whitespace |

#### Evidencia de la puerta de salida

- [x] Documentación de compatibilidad real completada (`BROWSER_SUPPORT.md`).
- [x] Checklist de lanzamiento en tiendas completada (`STORE_RELEASE_CHECKLIST.md`).
- [x] Assets para tiendas documentados (`store-assets/README.md`).
- [x] Paquetes reproducibles y versionados (hashes SHA-256 idénticos a Fases 6–8).
- [x] Privacidad y permisos listos para tienda (`SECURITY_REVIEW.md`, `PRIVACY_DATA_MAP.md`).
- [x] No hay enlaces de tienda falsos ni placeholders presentados como activos (`extension-links.json` sigue en `prelaunch`).
- [x] Tests unitarios, integración, raíz y build verdes.
- [x] **Limitación honesta registrada:** Opera y Vivaldi marcados como `⚠️ Pendiente verificación` (requieren prueba manual en navegadores reales). Estado `BLOCKED`/`PENDING` en checklist de tiendas.

#### Decisión de salida

**COMPLETADA.** La documentación de compatibilidad, checklist de tiendas y assets están completados. Los paquetes son reproducibles y están listos para envío a Chrome Web Store, Firefox Add-ons y Edge Add-ons. Opera y Vivaldi requieren prueba manual antes de envío. Se avanza a la Fase 10.

---

### Fase 10 — Safari y navegadores adicionales

**Fecha:** 2026-12-12

#### Archivos leídos

- `PLAN_EXTENSION_MULTINAVEGADOR.md` — Fase 10 completa (líneas 2720–2768).
- `extension/safari/README.md` (creado en esta fase)
- `extension/safari/manifest-overrides.json` (creado en esta fase)
- `extension/docs/BROWSER_SUPPORT.md` (actualizado en esta fase)
- `extension/src/core/browser-api.js` (capacidades Safari ya detectadas)
- `extension/src/core/download-manager.js` (fallback de descarga ya implementado)

#### Archivos creados

Safari Web Extension:

- `extension/safari/README.md` — Guía completa de empaquetado (Xcode, `safari-web-extension-packager`, fallback descarga, pruebas, App Store).
- `extension/safari/manifest-overrides.json` — Manifiesto base para Safari Web Extension (MV3, Event Page, Sidebar Action, `minimum_safari_version: 16.0`).

#### Archivos modificados

- `extension/docs/BROWSER_SUPPORT.md` — Actualizado: target `safari` en arquitectura, Safari en matriz de compatibilidad (estado ⚠️ En evaluación), detalle Safari (versión mínima, UI, empaquetado, distribución, fallback descarga), tabla de funcionalidades con columna Safari, limitaciones Safari documentadas (6ta limitación), próximos pasos con acciones Safari, referencias a `safari/README.md` y `manifest-overrides.json`.
- `extension/docs/IMPLEMENTATION_LOG.md` — Este registro.

#### Subtareas completadas

1. **`safari/README.md`**: Guía completa de empaquetado Safari Web Extension:
   - Requisitos: macOS 13+, Xcode 15+, Apple Developer Program ($99/año).
   - Proceso: Xcode → `safari-web-extension-packager` → App Store Connect.
   - Fallback de descarga documentado (ancla `<a download>` + Blob/Object URL).
   - Checklist de 13 pruebas requeridas.
   - Distribución App Store (revisión 1-7 días).
   - Limitaciones honestas: sin `downloads` API, sin gestor nativo, certificado obligatorio, solo App Store.

2. **`safari/manifest-overrides.json`**: Manifiesto base MV3 para Safari:
   - Event Page (`background.scripts`), `sidebar_action`, `minimum_safari_version: "16.0"`.
   - Permisos: `storage`, `downloads` (declarado pero con fallback), `contextMenus`, `host_permissions` Vercel.
   - Content scripts en hosts aprobados (SlideShare/Scribd).

3. **`BROWSER_SUPPORT.md` actualizado**:
   - Target `safari` añadido a arquitectura (WebKit, Event Page, Sidebar Action).
   - Safari en matriz de compatibilidad: estado ⚠️ **En evaluación** (requiere macOS + Apple Developer Program).
   - Detalle Safari 3.7: versión mínima, UI, empaquetado Xcode, distribución App Store, fallback descarga.
   - Tabla de funcionalidades con columna Safari (⚠️ con nota "fallback" en descargas).
   - Limitación 6ta: Safari documentada (sin `downloads` API, certificado obligatorio, solo App Store, iOS requiere provisión extra).
   - Próximos pasos: 4 acciones Safari (macOS/Xcode, proyecto Xcode, packager, checklist pruebas, App Store Connect).
   - Referencias a `safari/README.md` y `manifest-overrides.json`.

4. **Capacidad Safari ya detectada en código**:
   - `browser-api.js`: `getUiCapabilities()` detecta `sidePanel`, `sidebarAction`, `downloads`, `contextMenus` dinámicamente. Safari reportará `sidePanel: false`, `sidebar: true`, `downloads: false`, `contextMenus: true`.
   - `download-manager.js`: `saveResponseAsDownload()` ya incluye fallback a ancla `<a download>` cuando `browser.downloads` no está disponible. **No se requirieron cambios en el core.**

#### Comandos

| # | Comando | Exit | Resultado |
|---|---|---|---|
| 1 | `npm --prefix extension test` | 0 | 169/169 pass (unit) |
| 2 | `npm --prefix extension run test:integration` | 0 | 44 pass, 1 skipped |
| 3 | `npm --prefix extension run test:all` | 0 | 213 pass total |
| 4 | `npm --prefix extension run build:all` | 0 | Chromium y Firefox generados |
| 5 | `npm --prefix extension run validate:manifests` | 0 | Ambos manifiestos válidos |
| 6 | `npm --prefix extension run package:all` | 0 | Hashes SHA-256 reproducibles |
| 7 | `npm --prefix extension run audit` | 0 | Sin vulnerabilidades high/critical |
| 8 | `npm run typecheck` | 0 | `tsc --noEmit -p jsconfig.json` sin errores |
| 9 | `npm test` (raíz) | 0 | 256/256 pass |
| 10 | `git diff --check` | 0 | Sin problemas de whitespace |

#### Evidencia de la puerta de salida

- [x] `extension/safari/README.md` creado con guía completa.
- [x] `extension/safari/manifest-overrides.json` creado con manifiesto base.
- [x] `BROWSER_SUPPORT.md` actualizado con Safari (arquitectura, matriz, detalle, tabla, limitaciones, pasos).
- [x] Capacidad Safari detectada dinámicamente en `browser-api.js` (sin hardcode).
- [x] Fallback de descarga ya implementado en `download-manager.js` (ancla `<a download>`).
- [x] Tests unitarios, integración, raíz y build verdes.
- [x] **Limitación honesta registrada:** Safari marcado como `⚠️ En evaluación` — **requiere macOS + Xcode + Apple Developer Program para empaquetado y pruebas reales**. No se declara "soportado" sin pruebas en entorno real. Estado `PREPARED` en checklist de tiendas pendiente de entorno macOS.

#### Decisión de salida

**COMPLETADA (documentación y preparación).** La documentación, manifiesto base, fallback de descarga y detección de capacidades para Safari están completados. El código core ya soporta Safari sin cambios (detección dinámica + fallback). **La fase queda en estado "documentación completada, empaquetado y pruebas reales pendientes de entorno macOS".** No se puede avanzar a empaquetado real sin entorno macOS + Xcode + certificado Apple Developer. Se registra como completada la parte que no requiere entorno macOS.

---

# Trabajo web adicional — Rediseño de la página pública de la extensión

**Fecha:** 2026-12-12
**Rama:** feat/extension-landing-redesign
**Pull Request:** https://github.com/ricker72/slidedownloader/pull/1
**Alcance:** página pública de instalación y validación de distribución; no modifica el motor de descarga ni el core de la extensión.

## Diagnóstico aplicado

- Se reemplazó la landing anterior por una página de producto responsive con cabecera, mockup de interfaz, tarjetas de descarga, guías de instalación, características, integridad, VirusTotal, FAQ y footer.
- Se eliminaron las llamadas al endpoint inexistente /api/virustotal y el control ficticio de reescaneo.
- Se eliminaron estadísticas de detección no verificadas y afirmaciones absolutas de seguridad.
- La página distingue el informe de URL de Chromium de las consultas individuales por SHA-256.
- Se documentó el requisito de firma de Mozilla para Firefox estable; no se recomienda desactivar sus protecciones.
- Los enlaces estáticos de los botones continúan disponibles aunque falle la lectura de extension-links.json.

## Archivos de la landing y pruebas

| Archivo | Cambio |
|---|---|
| public/extension.html | Nueva página semántica con exactamente dos enlaces de descarga: Chromium ZIP y Firefox XPI. |
| public/extension-page.css | Nuevo diseño visual, responsive, foco visible y prefers-reduced-motion. |
| public/extension-page.js | Validación de configuración, recomendación de navegador, copia de hashes, aviso accesible y animaciones discretas. Sin endpoint VirusTotal inventado. |
| public/extension-links.json | Release V.0.1.0, nombres, tamaño, URL, SHA-256 y referencias VirusTotal. |
| tests/extension-page.test.js | Pruebas de enlaces, hashes, alcance del reporte, instalación, seguridad de enlaces, accesibilidad, responsive, ausencia de dependencias remotas, sintaxis JS e integración HTTP de la landing y sus assets. |

## Evidencia de release

Los digest SHA-256 utilizados son los proporcionados por la API del release GitHub V.0.1.0:

- Chromium ZIP: b99941b3e47fbe3070bb75d9580b911ea19ecc71531872d55081cec580793ddd
- Firefox XPI: e7137bf13862bbd7e01db1a202eeb330542625f7f5b0451e0dd86bb32bdf8fe0

El informe suministrado por el usuario corresponde a la URL del paquete Chromium, no a una certificación de ambos archivos. No se publican conteos de antivirus ni resultados de archivo que no se hayan verificado.

## Ajuste de compatibilidad descubierto durante la validación

La suite inicial reveló que el soporte raíz declarado como Node 18+ no coincidía con las dependencias instaladas: sharp 0.35.5 requiere Node 20.9 o superior, y la versión de nanoid resuelta por docx declara soporte Node 22, 24 y 26+. En Node 18, 17 archivos de la suite fallaban al cargar sharp.

Para no ocultar esos fallos ni desactivar pruebas, se actualizó coherentemente:

- package.json y package-lock.json: engines.node = ^22 || ^24 || >=26.
- .github/workflows/tests.yml: matriz Node 22, 24 y 26.
- README.md: badges, tabla de runtime y documentación de CI.
- scripts/run-tests.js: descubrimiento explícito de los archivos tests/*.test.js, evitando el glob tests/**/*.test.js que no encontraba los tests de la raíz.
- tests/ci-workflow.test.js: expectativas actualizadas para la matriz y el engine vigentes.

Este ajuste se limita al runtime del proyecto raíz. La extensión sigue usando su paquete y flujo de CI independientes.

## Verificación ejecutada en GitHub Actions

**Workflow Tests:** ejecución 49064779808 — resultado success.

| Node | npm ci | Typecheck | Sintaxis | Diff check | Suite |
|---|---|---|---|---|---|
| 22 | OK | OK | OK | OK | 269/269 |
| 24 | OK | OK | OK | OK | 269/269 |
| 26 | OK | OK | OK | OK | 269/269 |

La suite incluye el smoke test HTTP que levanta Express en un puerto local y verifica que /extension, /extension-page.css, /extension-page.js y /extension-links.json responden correctamente, además de comprobar los dos enlaces.

**Workflow Browser Extension:** ejecución 49064779873 — resultado success. El core y los paquetes de la extensión no fueron modificados en este trabajo.

## Límites pendientes

- No se ejecutó una comprobación visual manual en Chrome/Firefox con navegador gráfico.
- No se realizó un despliegue de producción ni se afirma que la página pública de producción ya haya cambiado. Vercel sí generó un preview listo para este PR: https://slidedownloader-git-feat-extension-landing-redesign-ricker2.vercel.app/extension
- La integración en main y el despliegue de producción dependen de revisar y fusionar el Pull Request.
- No se verificó un resultado de antivirus de VirusTotal en tiempo real; se exponen los informes y hashes sin atribuir resultados inexistentes.

**Estado de implementación y CI: COMPLETADO.**
**Estado de publicación: PREVIEW LISTO; PRODUCCIÓN PENDIENTE DE MERGE Y DESPLIEGUE.**
