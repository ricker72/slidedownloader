# SlideDownloader — Extensión de navegador

Proyecto aislado de la extensión. No comparte dependencias ni build con el
backend web.

**Versión actual:** 0.1.0
**Fase completada:** 9 (Compatibilidad real, firma y distribución — documentación preparada)
**Estado tiendas:** Preparado para envío (Chrome, Firefox, Edge) — Opera/Vivaldi pendientes de prueba manual.

## Requisitos

- Node.js >= 18
- npm

## Comandos

```bash
npm ci
npm run validate:manifests
npm test
npm run test:integration
npm run test:all
npm run build:all
npm run build:chromium
npm run build:firefox
npm run clean
npm run package:all
npm run audit
```

Desde la raíz del repositorio:

```bash
npm run extension:install
npm run extension:validate
npm run extension:test
npm run extension:build
npm run extension:package
```

## Estructura

- `manifests/` — manifiestos fuente de Chromium y Firefox.
- `src/` — código fuente de la extensión (core, detection, background, UI, content).
- `assets/icons/` — iconos locales (16, 32, 48, 128 px).
- `scripts/build.mjs` — build reproducible con esbuild (IIFE, targets chromium/firefox).
- `scripts/validate-manifests.mjs` — validación de manifiestos y del paquete compilado.
- `scripts/package-release.mjs` — empaquetado ZIP/XPI reproducible (fecha fija, orden estable, SHA-256).
- `tests/` — pruebas unitarias (`node:test`).
- `tests/integration/` — pruebas de integración con API local determinista.
- `dist/` — salida generada (no se versiona).
- `releases/` — artefactos de release ZIP/XPI (no se versionan).
- `store-assets/` — recursos para tiendas (iconos, capturas, README).
- `docs/` — documentación técnica (IMPLEMENTATION_LOG, API_CONTRACTS, SECURITY_REVIEW, PRIVACY_DATA_MAP, BROWSER_SUPPORT, STORE_RELEASE_CHECKLIST).

## Funcionalidades implementadas (Fases 1–9)

| Fase | Componente | Estado |
|---|---|---|
| 1 | Scaffold, manifiestos MV3, build multiplataforma, empaquetado reproducible | ✅ |
| 2 | Core compartido: validador URLs, catálogo formatos, contratos API, cliente API, normalizador errores | ✅ |
| 3 | Detección local SlideShare/Scribd, observador SPA (popstate/hashchange/MutationObserver) | ✅ |
| 4 | Background (service worker/event page), mensajería validada, estado (storage), menú contextual | ✅ |
| 5 | Panel compartido (Chromium Side Panel / Firefox Sidebar), Popup lanzador, Opciones, Sidebar | ✅ |
| 6 | Descargas reales: `download-manager`, `filename`, `progress-manager`, handler real, 429 sin reintento | ✅ |
| 7 | Landing `/extension` + promo en home, 7 navegadores, FAQ, instalación manual | ✅ |
| 8 | CI workflow, security review, privacy data map, integration tests, manifest validation | ✅ |
| 9 | Documentación compatibilidad (BROWSER_SUPPORT), checklist tiendas (STORE_RELEASE_CHECKLIST), assets | ✅ |

## Arquitectura

- **Manifest V3** dual: Chromium (service worker + Side Panel) / Firefox (event page + Sidebar Action).
- **Core compartido** 100%: `src/core/*`, `src/detection/*`, `src/ui/panel/*` — mismo código en ambos targets.
- **Sin dependencias remotas en runtime**: solo `fetch` a `https://slide-downloader.vercel.app/*` (host_permissions).
- **Permisos mínimos**: `storage`, `downloads`, `contextMenus`, `sidePanel` (solo Chromium).
- **Sin** `<all_urls>`, `webRequest`, `cookies`, `history`, `tabs` (excepto `query`/`create`), `nativeMessaging`, `debugger`.

## Tests

```bash
# Solo extensión
npm --prefix extension test              # 169 unit tests
npm --prefix extension run test:integration  # 44 integration tests
npm --prefix extension run test:all      # 213 total

# Raíz (backend + web + extensión)
npm test                                 # 256 tests
npm run typecheck                        # TypeScript check
```

## Build y Release

```bash
npm --prefix extension run build:all     # dist/chromium + dist/firefox
npm --prefix extension run validate:manifests
npm --prefix extension run package:all   # releases/*.zip + *.xpi (SHA-256 reproducibles)
```

**Hashes reproducibles (v0.1.0):**
- Chromium ZIP: `761b363904d3ce152cd53b45b894307fb0d0fd1dd423cbc76e72079a7b3dd67c`
- Firefox XPI: `16496b65b97207faf74619e65b951d870ee1f5654e1d1b2ce272711c2ca38658`

## Compatibilidad de navegadores

Ver `docs/BROWSER_SUPPORT.md` para matriz completa.

| Navegador | Motor | Estado | Notas |
|---|---|---|---|
| Chrome | Blink | ✅ Soportado | Target principal, probado 118-126 |
| Brave | Blink | ✅ Compatible | Chrome Web Store |
| Edge | Blink | ✅ Compatible | Preferir Edge Add-ons |
| Opera | Blink | ⚠️ Pendiente | Requiere prueba manual |
| Vivaldi | Blink | ⚠️ Pendiente | Requiere prueba manual |
| Firefox | Gecko | ✅ Soportado | Event page + Sidebar, AMO signed |

## Tiendas y distribución

Ver `docs/STORE_RELEASE_CHECKLIST.md` y `docs/BROWSER_SUPPORT.md`.

| Tienda | Estado | Paquete | URL |
|---|---|---|---|
| Chrome Web Store | `PREPARED` | `slidedownloader-chromium-0.1.0.zip` | Pendiente |
| Firefox Add-ons | `PREPARED` | `slidedownloader-firefox-0.1.0.xpi` | Pendiente |
| Edge Add-ons | `PREPARED` | `slidedownloader-chromium-0.1.0.zip` | Pendiente |
| Opera Add-ons | `BLOCKED` | `slidedownloader-chromium-0.1.0.zip` | Requiere prueba Opera |
| Vivaldi | `PENDING` | `slidedownloader-chromium-0.1.0.zip` | Decidir canal |

**Paquetes generados (reproducibles):**
- Chromium ZIP: `sha256:761b363904d3ce152cd53b45b894307fb0d0fd1dd423cbc76e72079a7b3dd67c`
- Firefox XPI: `sha256:16496b65b97207faf74619e65b951d870ee1f5654e1d1b2ce272711c2ca38658`

## Seguridad y Privacidad

- `docs/SECURITY_REVIEW.md` — Revisión completa (8 hallazgos, checklist, deuda técnica).
- `docs/PRIVACY_DATA_MAP.md` — Mapa de datos (inventario, flujos, almacenamiento, terceros, derechos GDPR/CCPA).
- `docs/API_CONTRACTS.md` — Contratos JSON/binarios, cabeceras `X-Download-*`, CORS.

## Desarrollo

```bash
# Instalar dependencias
npm --prefix extension ci

# Desarrollo con watch (no implementado; build es rápido ~100ms)
npm --prefix extension run build:all

# Lint/Typecheck
npm run typecheck
```

## Licencia

MIT — Ver `LICENSE` en la raíz del repositorio.
