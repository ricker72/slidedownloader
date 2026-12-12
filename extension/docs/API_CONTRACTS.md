# Contratos API — extensión

Documento basado en el código real del backend (Fase 0). La extensión consume
exactamente estos endpoints; no se inventan rutas ni campos.

## Base

- Producción: `https://slide-downloader.vercel.app`
- El cliente normaliza la URL base (sin `/` final) y rechaza credenciales,
  protocolos distintos de HTTP(S) o URLs inválidas.
- No se usan cookies, cuentas ni credenciales. Solo páginas públicas.
- La extensión no envía secretos ni tokens.

## Formato de error

Los errores JSON mantienen el contrato histórico:

```json
{ "success": false, "error": "Mensaje legible" }
```

El código estable viaja en la cabecera `X-Error-Code` (no en el cuerpo). Los
códigos del catálogo son:

`INVALID_URL`, `UNSUPPORTED_FORMAT`, `UNSUPPORTED_QUALITY`,
`DOWNLOAD_VALIDATION`, `IMAGE_TOO_LARGE`, `DECK_TOO_LARGE`, `DECK_TIMEOUT`,
`INSPECTION_FAILED`, `NO_IMAGES`, `RENDERER_UNAVAILABLE`.

Los rate limits responden `429` con:

```json
{ "success": false, "error": "…", "retryAfter": 42 }
```

y cabeceras informativas `X-RateLimit-Limit`, `X-RateLimit-Remaining`,
`X-RateLimit-Reset`.

## SlideShare

### `POST /api/inspect`

```json
{ "url": "https://www.slideshare.net/slideshow/.../123456" }
```

Respuesta `200`:

```json
{
  "success": true,
  "url": "https://www.slideshare.net/slideshow/.../123456",
  "title": "Título",
  "description": "Descripción",
  "author": "Autor",
  "slideCount": 42,
  "detectedSlideCount": 42,
  "limits": { "maxSlides": 80 },
  "keywords": ["…"],
  "previewImages": ["https://image.slidesharecdn.com/…"],
  "galleryImages": ["https://image.slidesharecdn.com/…"],
  "previewQuality": "hd",
  "challengeDetected": false,
  "method": "renderer",
  "fallbackUsed": false,
  "needsManualEntry": false
}
```

- `cached: true` solo cuando la respuesta sale de la caché del servidor.
- `method` es `renderer` o `lite`.
- `previewImages` y `galleryImages` contienen las mismas URLs.
- Error de URL: `400`. Fallo de inspección: `500`.

### `POST /api/download`

```json
{
  "url": "https://www.slideshare.net/slideshow/.../123456",
  "format": "pdf",
  "quality": "sd",
  "imageUrls": ["https://image.slidesharecdn.com/…"],
  "title": "Título",
  "progressId": "uuid-opcional"
}
```

- `format` por defecto: `pdf`.
- `quality` por defecto: `sd`; valores `sd` y `hd`.
- `imageUrls` es opcional; si falta, se reutiliza la inspección cacheada.
- Formatos aceptados: `pdf`, `pptx`, `ppsx`, `potx`, `docx`, `txt`, `md`.

La respuesta correcta **es el archivo**, no un JSON con URL:

- `Content-Type` según la extensión.
- `Content-Disposition: attachment`.
- `Cache-Control: private, no-store`.
- `X-Content-Type-Options: nosniff`.
- Metadatos en cabeceras `X-Download-*` con valores de texto codificados con
  `encodeURIComponent`:
  - `X-Download-File-Name`
  - `X-Download-Title`
  - `X-Download-Format`
  - `X-Download-Quality`
  - `X-Download-Slides`
  - `X-Download-Source`
  - `X-Download-Failed-Slides` (solo si hay fallos)
  - `X-Download-Warnings` (avisos unidos con ` | ` y codificados)

El cliente de la extensión no confía en `X-Download-File-Name` como ruta. El
nombre se decodifica y se sanitiza antes de pasarlo a `downloads.download`:
se eliminan separadores, `..`, controles, caracteres reservados de Windows y
rutas absolutas, y se conserva una extensión conocida. Si la cabecera falta,
se usa `Content-Disposition` y, por último, el título del documento con la
extensión del formato solicitado.

### `GET /api/progress/:id`

- `id` debe ser UUID válido; si no, `400`.
- Si no existe la sesión, `404`.
- Éxito: `{ "success": true, "progress": { ... } }`.

### `GET /api/limits`

```json
{
  "success": true,
  "maxSlides": 80,
  "maxImageBytes": 15728640,
  "maxTotalImageBytes": 83886080,
  "maxDownloadMs": 35000,
  "imageConcurrency": 8,
  "previewLimit": 200,
  "bytesPerSlide": { "sd": 122880, "hd": 460800 },
  "webpConversion": { "mode": "auto", "jpegQuality": 92, "pngMaxBytes": 8388608 },
  "jobsEnabled": false,
  "textFormats": ["txt", "md"],
  "ocrEnabled": false
}
```

Valores por defecto: `maxSlides` 80 en Vercel y 200 en local; `maxImageBytes`
15 MB; `maxTotalImageBytes` 80 MB en Vercel y 160 MB en local; `maxDownloadMs`
35 s en Vercel y 5 min en local; `previewLimit` 200.

### Jobs

`/api/jobs` solo existe si `JOBS_ENABLED=true` y el proceso se ejecuta como
principal (`require.main === module`). En Vercel está deshabilitado. La
extensión 1.0 no debe depender de jobs ni de URLs de artefacto.

## Scribd

### `GET /api/scribd/inspect?url=…`

Respuesta `200`:

```json
{
  "success": true,
  "document": {
    "documentId": "900000999",
    "title": "Documento",
    "pageCount": 24,
    "downloadable": true,
    "thumbnailUrl": "https://…",
    "formats": ["pdf"],
    "canonicalUrl": "https://www.scribd.com/document/900000999",
    "maxPages": 60,
    "supportedFormats": ["pdf", "pptx", "ppsx", "potx", "docx"]
  }
}
```

- `downloadable` indica si el autor permite la descarga.
- `formats` es la capacidad declarada por el documento; puede venir vacía.
- `supportedFormats` es el catálogo del backend.
- Hosts aceptados: `scribd.com` y subdominios.
- Rutas aceptadas: `/document/{id}`, `/doc/{id}`, `/presentation/{id}`.

### `GET /api/scribd/preview?url=…&pages=N`

- `pages` se acota a `1..6`; por defecto `6`.
- Respuesta `200`:

```json
{
  "success": true,
  "preview": {
    "document": {
      "documentId": "900000999",
      "title": "Documento",
      "pageCount": 24,
      "canonicalUrl": "https://www.scribd.com/document/900000999"
    },
    "pages": [
      { "pageNum": 1, "image": "data:image/jpeg;base64,…" }
    ],
    "totalPages": 24
  }
}
```

### `POST /api/scribd/download`

```json
{ "url": "https://es.scribd.com/document/900000999/demo", "format": "pdf", "quality": "hd" }
```

- `format` por defecto: `pdf`; `quality` por defecto: `hd`.
- Formatos aceptados: `pdf`, `pptx`, `ppsx`, `potx`, `docx`. **No** `txt` ni `md`.
- Calidades aceptadas: `sd` y `hd`.
- Máximo: **60 páginas**.
- `403` si el autor no permite descargar (`downloadable === false`).
- `422` si supera 60 páginas o el texto está protegido sin imágenes.

La respuesta correcta es el archivo, con las mismas cabeceras de descarga que
SlideShare. En Scribd también puede aparecer `X-Download-Total-Pages` y
`X-Download-Warnings`.

## CORS, host permissions y lectura de cabeceras

- El backend solo refleja `Access-Control-Allow-Origin` para orígenes de
  `ALLOWED_ORIGINS` (por defecto `http://localhost:8080`).
- La extensión hace `fetch` desde una página privilegiada (panel, sidebar o
  popup), nunca desde el content script, y declara
  `host_permissions: ["https://slide-downloader.vercel.app/*"]`.
- Con `host_permissions`, Chrome y Firefox permiten la petición cross-origin
  desde la página de la extensión sin ampliar CORS en el backend. La lectura de
  `X-Download-*` y `Content-Disposition` se verifica en las pruebas manuales de
  la Fase 6.
- Si un motor exigiera `Access-Control-Expose-Headers`, el cambio backend debe
  limitarse a los orígenes y cabeceras estrictamente necesarios y llevar
  pruebas. Nunca se usa `Access-Control-Allow-Origin: *`.

## Flujo de descarga de la extensión

1. El panel construye el payload exacto de la fuente y llama a `api.download`
   una sola vez.
2. SlideShare genera un `progressId` con `crypto.randomUUID()` y consulta
   `GET /api/progress/:id` como máximo cada 2 s, con un número acotado de
   intentos. Scribd muestra un estado indeterminado porque no tiene progreso de
   generación.
3. Un `404` de progreso se interpreta como “progreso no disponible”; la
   descarga continúa y la UI no afirma que el servidor haya cancelado nada.
4. La respuesta se valida: error HTTP, cuerpo JSON inesperado o Blob vacío se
   rechazan sin crear un archivo renombrado.
5. El Blob se entrega a `downloads.download` con
   `filename: "SlideDownloader/<nombre>"`, `conflictAction: "uniquify"` y la
   preferencia `saveAs`.
6. `downloads.onChanged` actualiza la UI (`complete` o `interrupted`). El
   object URL se revoca una sola vez, después de que el navegador haya
   consumido el Blob. Sin eventos de descarga se usa un margen amplio antes de
   revocar.
7. Si la API de descargas no existe, se usa un enlace temporal con el mismo
   nombre sanitizado.
8. No hay reintentos automáticos de POST tras `429`, `5xx` o timeout. Tampoco
   se usa `/api/jobs` como alternativa en Vercel.

## Comportamiento del cliente de la extensión

- `inspect` y `preview`: timeout por defecto 20 s.
- `download`: timeout por defecto 120 s.
- Señal externa `AbortSignal` respetada; cancelación = `AbortError`.
- Sin reintentos automáticos de POST de descarga.
- Los errores se normalizan con `error-normalizer.js` a
  `{ code, message, status, retryable, retryAfter, source }`.
- Un `429` conserva `retryAfter` para que la UI muestre cuándo reintentar
  manualmente.
- No se registran URLs completas en logs de producción.
