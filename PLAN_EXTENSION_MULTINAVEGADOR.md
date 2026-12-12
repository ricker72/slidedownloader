# Plan Maestro — SlideDownloader Browser Extension

**Archivo destino en el repositorio:** `PLAN_EXTENSION_MULTINAVEGADOR.md`  
**Repositorio:** `https://github.com/ricker72/slidedownloader`  
**Producto:** SlideDownloader Browser Extension  
**Estado:** Especificación de implementación  
**Fecha de referencia:** 11 de diciembre de 2026  
**Alcance inicial:** Chromium, Firefox y sitio web de instalación. Safari queda como adaptación independiente posterior.

---

## 0. Instrucciones obligatorias para cualquier IA que ejecute este plan

Este documento es el contrato de ejecución. No es una lista de sugerencias ni una colección de tareas que se puedan reordenar libremente.

### 0.1 Regla de ejecución secuencial

1. Ejecutar las fases en el orden exacto: Fase 0, Fase 1, Fase 2, etc.
2. Trabajar en una sola fase a la vez.
3. No comenzar una fase nueva si la fase anterior no cumple **todos** sus criterios de salida.
4. No omitir subtareas porque parezcan repetitivas, pequeñas, difíciles o no relacionadas con la interfaz.
5. No marcar una tarea como terminada si solo se escribió el código. Debe compilar, pasar las pruebas correspondientes y haberse verificado el resultado.
6. Si una prueba falla, identificar la causa, corregirla y volver a ejecutar la prueba. No continuar con fallos conocidos.
7. No cambiar pruebas para hacer desaparecer un fallo sin demostrar que la expectativa anterior era incorrecta. Toda modificación de una prueba debe justificarse.
8. No reducir cobertura, eliminar aserciones, desactivar validaciones, utilizar `skip`, `todo`, `only`, `test.only`, `describe.only` ni deshabilitar pasos de CI para obtener un resultado verde.
9. No sustituir pruebas reales por comentarios, capturas simuladas o afirmaciones de que “debería funcionar”.
10. Si existe un bloqueo externo real (por ejemplo, falta una cuenta de tienda o una máquina macOS), dejar la tarea como **BLOQUEADA**, adjuntar evidencia y completar todas las tareas independientes que sí puedan terminarse dentro de la fase. No declarar la fase completada ni avanzar a la siguiente.

### 0.2 Alcance de edición por fase

Cada fase tiene una lista cerrada de archivos que se pueden crear o editar. La IA debe:

- Leer únicamente el plan, los documentos de contexto indicados y los archivos autorizados que necesite para esa fase.
- Modificar solo los archivos enumerados en la fase actual.
- No hacer refactors laterales ni “limpiezas” en archivos no incluidos.
- No cambiar contratos del backend si la fase no lo autoriza.
- No modificar formatos, estilos o convenciones generales del sitio fuera del alcance declarado.
- No tocar archivos de fases futuras anticipadamente.
- Si descubre que necesita modificar otro archivo, detener ese cambio, justificarlo y actualizar primero el alcance de la fase dentro del registro de ejecución. Una ampliación de alcance no autoriza a saltar pruebas.

### 0.3 Protocolo del repositorio y skills

Antes de escribir código, la IA debe leer:

- `SKILLS_INDEX.md`
- `SKILL_SENIOR_DEVELOPER.md`
- `.opencode/skills/development-protocol/SKILL.md`
- `.opencode/skills/secure-coding/SKILL.md`
- `.opencode/skills/code-review/SKILL.md`
- Los sub-skills de revisión funcional, seguridad, rendimiento, arquitectura y pruebas que correspondan.

También debe respetar `.cursor/rules/protocolo-desarrollo-estricto.mdc` cuando el trabajo se ejecute desde Cursor.

El protocolo del repositorio (análisis → plan → implementación auditada → build/pruebas) sigue siendo obligatorio. Este documento concreta qué significa completar cada fase y añade una puerta de salida verificable. No se debe pedir una aprobación repetitiva por cada archivo si el usuario ya autorizó la ejecución del plan completo; sí se debe respetar cualquier requerimiento de aprobación que imponga el protocolo del repositorio o una operación externa no autorizada.

### 0.4 Registro y evidencia

Crear y mantener `extension/docs/IMPLEMENTATION_LOG.md` desde la Fase 0. Para cada fase guardar:

- Fecha y fase.
- Archivos leídos.
- Archivos creados/modificados.
- Subtareas completadas.
- Comandos exactos ejecutados.
- Código de salida de cada comando.
- Resultado de cada suite de pruebas.
- Fallos encontrados y correcciones aplicadas.
- Pruebas manuales realizadas y navegador/versión.
- Evidencia de la puerta de salida.
- Estado final: `COMPLETADA`, `BLOQUEADA` o `NO COMPLETADA`.

No utilizar “casi lista”, “prácticamente terminada” o equivalentes para saltar una puerta de salida.

### 0.5 Comandos de referencia del repositorio actual

La raíz del proyecto utiliza `npm`, Node.js y `node:test`. Como mínimo, mantener verdes estos comandos después de cualquier cambio que afecte a la aplicación o al backend:

```bash
npm ci
npm run typecheck
node --check server/app.js
node --check public/app.js
git diff --check
npm test
```

La extensión tendrá su propio paquete y sus propios comandos. No introducir dependencias de build de la extensión en el backend salvo que una fase lo autorice expresamente.

### 0.6 Condiciones de parada

La IA debe detener la fase y reportar el bloqueo si:

- La API existente no cumple el contrato que el plan presupone y no hay una corrección autorizada dentro del alcance.
- Una prueba falla y no se ha corregido.
- La compilación produce artefactos inválidos.
- Un manifiesto requiere permisos excesivos o no justificables.
- El comportamiento exige acceso a contenido privado, cookies, credenciales o mecanismos de evasión de controles de los sitios originales.
- La instalación requiere firma, publicación o credenciales que no están disponibles.

Nunca se debe ocultar un bloqueo mediante `skip`, mocks que sustituyan el comportamiento que se pretendía probar o cambios de alcance improvisados.

---

# 1. Visión del producto

## 1.1 Objetivo

Crear una extensión oficial de SlideDownloader que permita detectar páginas públicas compatibles de SlideShare y Scribd, analizarlas, mostrar metadatos y vistas previas y generar los formatos disponibles sin que el usuario tenga que visitar `https://slide-downloader.vercel.app/`.

La extensión será un segundo cliente del backend actual. La web y la extensión compartirán los servicios existentes de inspección, extracción y generación.

## 1.2 Resultado esperado

El usuario podrá:

1. Instalar SlideDownloader desde la tienda de su navegador.
2. Navegar normalmente a una presentación de SlideShare o un documento público de Scribd.
3. Ver que la extensión reconoce el tipo de página.
4. Pulsar el icono de la extensión para abrir su panel, popup o sidebar.
5. Inspeccionar el documento y revisar sus datos.
6. Seleccionar un formato y, cuando corresponda, calidad SD o HD.
7. Generar el archivo usando el backend Vercel existente.
8. Guardarlo en la carpeta de descargas del navegador.

La detección de una página no debe iniciar por sí sola una descarga, transmitir la URL al backend ni abrir ventanas. El usuario debe iniciar la operación principal mediante una acción deliberada.

## 1.3 Navegadores objetivo

### Primera entrega

| Navegador | Motor | Estrategia |
|---|---|---|
| Google Chrome | Chromium | Manifest V3 + Side Panel |
| Brave | Chromium | Paquete Chromium compartido |
| Microsoft Edge | Chromium | Paquete Chromium compartido |
| Opera | Chromium | Paquete Chromium, sujeto a pruebas |
| Vivaldi | Chromium | Paquete Chromium, sujeto a pruebas |
| Mozilla Firefox | Gecko | Manifest V3 compatible + sidebar |

### Fase de expansión

| Navegador | Estrategia | Condición |
|---|---|---|
| Safari macOS | Safari Web Extension empaquetada | Xcode, firma y validación en macOS |
| Otros navegadores | Adaptador por compatibilidad | Deben implementar las APIs requeridas y superar la matriz de pruebas |

No afirmar que “funciona en cualquier navegador” sin verificarlo. La web debe distinguir entre compatibilidad confirmada, compatible mediante Chromium y pendiente de validación.

## 1.4 Fuera del alcance de la versión 1.0

- Acceso a documentos privados o protegidos.
- Eludir autenticación, paywalls, DRM, restricciones de descarga o controles de acceso.
- Leer o reutilizar cookies, contraseñas o sesiones del usuario.
- Ejecutar código remoto.
- Analizar todas las páginas visitadas por el usuario.
- Enviar historial de navegación o telemetría no esencial.
- Crear un segundo motor de generación local dentro de la extensión.
- Depender de `/api/jobs` en Vercel.
- Integrar Safari en el mismo paquete binario Chromium/Firefox.

---

# 2. Auditoría de la base actual y contratos a preservar

Esta sección describe el estado conocido del repositorio. La IA debe volver a verificarlo al iniciar la Fase 0, porque el código puede cambiar después de la fecha de este documento.

## 2.1 Estructura relevante existente

```text
slidedownloader/
├── api/
│   ├── index.js
│   ├── jobs.js
│   └── scribd.js
├── middleware/
│   ├── errorHandler.js
│   ├── rateLimiter.js
│   └── securityHeaders.js
├── public/
│   ├── index.html
│   ├── style.css
│   ├── app.js
│   ├── download-utils.js
│   ├── scribd.html
│   └── scribd.js
├── server/
│   └── app.js
├── services/
│   ├── downloadService.js
│   ├── progressTracker.js
│   ├── scribdService.js
│   └── slideshareService.js
├── tests/
├── package.json
├── vercel.json
└── README.md
```

No existe actualmente un directorio de extensión. Todo el código nuevo de WebExtensions debe vivir en `extension/` salvo las modificaciones explícitas para la página de promoción e instalación.

## 2.2 SlideShare: contrato actual

### Inspección

```http
POST https://slide-downloader.vercel.app/api/inspect
Content-Type: application/json
```

Cuerpo:

```json
{
  "url": "https://www.slideshare.net/slideshow/demo/123456"
}
```

Respuesta de éxito (los campos opcionales pueden variar):

```json
{
  "success": true,
  "url": "https://www.slideshare.net/slideshow/demo/123456",
  "title": "Demo",
  "description": "Descripción",
  "author": "Autor",
  "slideCount": 12,
  "detectedSlideCount": 12,
  "previewImages": [
    "https://image.slidesharecdn.com/..."
  ],
  "galleryImages": [
    "https://image.slidesharecdn.com/..."
  ],
  "limits": {
    "maxSlides": 80
  },
  "challengeDetected": false,
  "method": "renderer"
}
```

Reglas:

- `success` debe ser `true` antes de habilitar la descarga.
- No asumir que `previewImages` siempre está presente; tratarlo como lista vacía si falta.
- Mostrar los límites que devuelve la API, no constantes duplicadas en la extensión.
- Mostrar aviso cuando `challengeDetected` sea `true`.
- La URL debe volver a validarse en el backend. La validación de la extensión solo mejora la experiencia y evita llamadas inútiles.

### Descarga

```http
POST https://slide-downloader.vercel.app/api/download
Content-Type: application/json
```

Cuerpo:

```json
{
  "url": "https://www.slideshare.net/slideshow/demo/123456",
  "format": "pptx",
  "quality": "hd",
  "title": "Demo",
  "imageUrls": [
    "https://image.slidesharecdn.com/..."
  ],
  "progressId": "UUID-v4"
}
```

Campos:

- Obligatorio: `url`.
- Formatos vigentes declarados en `config.js`: `pdf`, `pptx`, `ppsx`, `potx`, `docx`, `txt`, `md`.
- Calidad: `sd` o `hd`.
- `title`, `imageUrls` y `progressId` son opcionales.
- `imageUrls` debe ser la lista de imágenes obtenidas por la inspección de la misma URL. No aceptar imágenes elegidas arbitrariamente por el usuario o un contenido externo.

La respuesta satisfactoria es el archivo binario en la misma respuesta HTTP, no un JSON con `downloadUrl`.

Cabeceras emitidas por `utils/fileResponse.js`:

- `Content-Type`
- `Content-Disposition`
- `X-Download-File-Name`
- `X-Download-Title`
- `X-Download-Format`
- `X-Download-Quality`
- `X-Download-Slides`
- `X-Download-Total-Pages`
- `X-Download-Source`
- `X-Download-Warnings`
- `X-Download-Failed-Slides`

La extensión debe leer estas cabeceras antes de convertir la respuesta a Blob.

### Progreso

```http
GET https://slide-downloader.vercel.app/api/progress/{progressId}
```

El backend actual mantiene `ProgressTracker` en memoria. En Vercel, distintas peticiones pueden ser atendidas por instancias distintas. Por ello:

- El sondeo es **best effort**.
- Un `404` de progreso no significa que la generación haya fallado.
- El progreso del backend puede mostrar etapa y porcentaje cuando la petición llega a la misma instancia.
- La extensión debe presentar un estado indeterminado “Generando archivo…” si no puede obtener progreso.
- La transferencia binaria se puede monitorizar mediante `browser.downloads` cuando el archivo ya se ha generado y la descarga del Blob ha comenzado.
- Intervalo de sondeo sugerido: 2 segundos; límite sugerido por operación: 90 segundos o el límite razonable configurado, sin tratar el timeout de UI como cancelación del servidor.

## 2.3 Scribd: contrato actual

### Inspección

```http
GET https://slide-downloader.vercel.app/api/scribd/inspect?url={ENCODED_URL}
```

Respuesta:

```json
{
  "success": true,
  "document": {
    "documentId": "900000999",
    "canonicalUrl": "https://www.scribd.com/document/900000999/demo",
    "title": "Documento de prueba",
    "pageCount": 12,
    "downloadable": true,
    "maxPages": 60,
    "formats": ["pdf", "pptx", "docx"],
    "thumbnailUrl": "https://..."
  }
}
```

Campos y listas deben tratarse de forma defensiva. La descarga solo se habilita cuando:

- `downloadable === true`.
- `pageCount` es un número válido mayor que cero.
- `pageCount` no supera `maxPages` si el backend devuelve ese límite.

### Vista previa

```http
GET https://slide-downloader.vercel.app/api/scribd/preview?url={ENCODED_URL}&pages=6
```

La respuesta contiene `preview.pages`. Cada imagen debe validarse antes de insertarse en la interfaz. No se permite inyectar HTML procedente del servidor.

### Descarga

```http
POST https://slide-downloader.vercel.app/api/scribd/download
Content-Type: application/json
```

Cuerpo:

```json
{
  "url": "https://www.scribd.com/document/900000999/demo",
  "format": "pdf",
  "quality": "hd"
}
```

Formatos declarados por `services/scribdService.js`: `pdf`, `pptx`, `ppsx`, `potx`, `docx`. La respuesta también es un archivo binario con cabeceras `X-Download-*`.

Restricciones conocidas:

- Solo documentos públicos.
- No usar login, cookies ni credenciales.
- Máximo actual de 60 páginas.
- Si el autor deshabilita la descarga, respetar la respuesta del servidor.
- El servidor puede responder con errores específicos cuando Scribd impide el acceso desde una IP de centro de datos.

## 2.4 Trabajos asíncronos

`server/app.js` calcula `jobsRunnable` con `require.main === module`. En el wrapper de Vercel (`api/index.js`) la app se importa, por lo que no existe worker local ni almacenamiento compartido de jobs. La extensión 1.0 no debe usar `/api/jobs` como ruta principal ni mostrar el modo “background job” como disponible en Vercel.

## 2.5 Política de CORS y permisos

El backend lee `ALLOWED_ORIGINS` y por defecto solo incluye `http://localhost:8080`. No ampliar CORS a `*`.

Las peticiones de la extensión deben salir desde una página privilegiada de la propia extensión (panel, popup, sidebar o página auxiliar) y declararse mediante `host_permissions` para el dominio de Vercel. No ejecutar llamadas a Vercel desde el content script.

La IA debe comprobar el comportamiento real en Chrome y Firefox. Si una prueba demuestra que se requieren cabeceras CORS adicionales, aplicar una solución limitada y documentada; nunca habilitar cualquier origen como atajo.

---

# 3. Arquitectura objetivo

## 3.1 Diagrama lógico

```text
┌──────────────────────────────────────────────────────────────┐
│                      Navegador del usuario                    │
│                                                              │
│  SlideShare / Scribd                                         │
│       │                                                      │
│       ▼                                                      │
│  Content Script                                               │
│  - Clasifica URL                                               │
│  - Observa navegación SPA                                     │
│  - Envía contexto mínimo (URL + tipo)                          │
│       │                                                      │
│       ▼                                                      │
│  Background / Event Page                                      │
│  - Recibe mensajes                                            │
│  - Gestiona badge y menú contextual                            │
│  - Expone estado mínimo por tab                                │
│       │                                                      │
│       ▼                                                      │
│  Panel / Popup / Sidebar                                      │
│  - Consulta API desde contexto de extensión                  │
│  - Renderiza metadatos y preview                              │
│  - Solicita generación                                         │
│  - Guarda Blob mediante downloads API o fallback               │
└───────┬──────────────────────────────────────────────────────┘
        │ HTTPS + host_permissions
        ▼
┌──────────────────────────────────────────────────────────────┐
│            https://slide-downloader.vercel.app                │
│                                                              │
│  /api/inspect             SlideShare inspect                   │
│  /api/download            SlideShare file generation           │
│  /api/progress/:id        Best-effort progress                 │
│  /api/scribd/inspect      Scribd inspect                       │
│  /api/scribd/preview      Scribd preview                       │
│  /api/scribd/download     Scribd file generation               │
└───────┬──────────────────────────────────────────────────────┘
        ▼
   Descargas del navegador
```

## 3.2 Principios

- **Un core compartido:** URL validation, API client, estado, formatos, nombres de archivo, gestión de errores y reglas de descarga no se duplican por navegador.
- **Adaptadores mínimos:** solo las APIs diferentes (Side Panel, Sidebar, action/popup, downloads) tendrán adaptadores.
- **Backend único:** la extensión no implementa extracción ni generación de PPTX/PDF/DOCX.
- **Permisos mínimos:** acceso únicamente a SlideShare, Scribd y el host de Vercel; permisos de `storage`, `downloads` y, si se implementa, `contextMenus`.
- **Privacidad por diseño:** la inspección no se dispara automáticamente sin una acción de usuario. El content script puede identificar localmente el host y notificar que la página es compatible, sin transmitir la URL.
- **No dependencias de scripts remotos:** todos los scripts necesarios se empaquetan localmente.
- **Fallbacks explícitos:** si una API no existe en un navegador, usar el modo alternativo aprobado o mostrar que esa capacidad no está disponible.

## 3.3 Estrategia de background multiplataforma

Manifest V3 no usa exactamente el mismo contexto de fondo en todos los navegadores:

- Chromium: `background.service_worker`.
- Firefox: `background.scripts` / event page.
- Para el manifiesto Firefox-compatible se puede declarar `scripts` y `service_worker` en el objeto `background`, siguiendo la guía MDN; el build Chromium elimina la variante `scripts` y el build Firefox mantiene ambas cuando la versión objetivo lo permite.

El código de background debe ser idempotente y sin estado volátil como fuente de verdad. Registrar listeners al nivel superior. Persistir estado recuperable en `browser.storage.session` o `browser.storage.local`, según compatibilidad verificada. No asumir que una variable global sobrevive a la suspensión del contexto.

## 3.4 Estrategia de interfaz

- Chrome/Chromium: `chrome.sidePanel` con `panel.html`.
- Firefox: `sidebar_action` con `sidebar.html`.
- Popup: pantalla compacta que informa el estado y ofrece abrir el panel/seguimiento.
- Si el navegador no tiene panel nativo, abrir `panel.html` en una pestaña de extensión como fallback.
- El panel no se abre automáticamente desde un content script. Chrome exige una acción válida del usuario para `sidePanel.open()`; se abrirá desde el icono de la extensión o un menú contextual.

## 3.5 Descarga: estrategia oficial

La API actual responde con un archivo binario a un `POST`. La extensión debe ejecutar el `fetch` desde un contexto privilegiado, leer el cuerpo como Blob y guardar el archivo mediante `browser.downloads.download` usando una URL `blob:` creada en el documento de extensión. Esto mantiene acceso al cuerpo de error JSON y a las cabeceras de metadatos, a diferencia de lanzar directamente un POST como descarga sin inspeccionar la respuesta.

Flujo recomendado:

1. `fetch()` del endpoint de descarga.
2. Si no es `response.ok`, leer JSON/texto y mostrar error.
3. Verificar `Content-Type` y rechazar respuestas JSON inesperadas.
4. Leer `X-Download-File-Name` / `Content-Disposition` y metadatos.
5. Crear `Blob` y `URL.createObjectURL(blob)`.
6. Usar `browser.downloads.download({url: objectUrl, filename, conflictAction: 'uniquify', saveAs})` cuando la API exista.
7. Observar `downloads.onChanged` y liberar el object URL al completar o fallar.
8. Si no existe `downloads`, usar un enlace temporal `<a download>` desde el documento de extensión y revocar el object URL después de iniciar la descarga.

La implementación debe medir memoria con archivos cercanos al límite de Vercel. No convertir a base64 ni enviar archivos binarios completos por `runtime.sendMessage`.

---

# 4. Organización de archivos final

La siguiente estructura es el objetivo. Cada fase crea únicamente la parte asignada.

```text
slidedownloader/
│
├── PLAN_EXTENSION_MULTINAVEGADOR.md
│
├── extension/
│   ├── package.json
│   ├── package-lock.json
│   ├── README.md
│   ├── manifests/
│   │   ├── chromium.json
│   │   └── firefox.json
│   ├── src/
│   │   ├── core/
│   │   │   ├── api-client.js
│   │   │   ├── browser-api.js
│   │   │   ├── contracts.js
│   │   │   ├── download-manager.js
│   │   │   ├── error-normalizer.js
│   │   │   ├── filename.js
│   │   │   ├── format-catalog.js
│   │   │   ├── message-contract.js
│   │   │   ├── state-store.js
│   │   │   └── url-validator.js
│   │   ├── detection/
│   │   │   ├── page-detector.js
│   │   │   ├── route-observer.js
│   │   │   └── source-rules.js
│   │   ├── content/
│   │   │   └── content.js
│   │   ├── background/
│   │   │   └── background.js
│   │   ├── ui/
│   │   │   ├── panel/
│   │   │   │   ├── panel.html
│   │   │   │   ├── panel.css
│   │   │   │   └── panel.js
│   │   │   ├── popup/
│   │   │   │   ├── popup.html
│   │   │   │   ├── popup.css
│   │   │   │   └── popup.js
│   │   │   ├── sidebar/
│   │   │   │   ├── sidebar.html
│   │   │   │   ├── sidebar.css
│   │   │   │   └── sidebar.js
│   │   │   └── options/
│   │   │       ├── options.html
│   │   │       ├── options.css
│   │   │       └── options.js
│   │   └── _locales/
│   │       ├── en/messages.json
│   │       ├── es/messages.json
│   │       └── pt/messages.json
│   ├── assets/
│   │   └── icons/
│   │       ├── icon-16.png
│   │       ├── icon-32.png
│   │       ├── icon-48.png
│   │       └── icon-128.png
│   ├── scripts/
│   │   ├── build.mjs
│   │   ├── validate-manifests.mjs
│   │   └── package-release.mjs
│   ├── tests/
│   │   ├── url-validator.test.js
│   │   ├── source-rules.test.js
│   │   ├── api-client.test.js
│   │   ├── filename.test.js
│   │   ├── download-manager.test.js
│   │   ├── message-contract.test.js
│   │   ├── manifest.test.js
│   │   └── build.test.js
│   ├── docs/
│   │   ├── IMPLEMENTATION_LOG.md
│   │   ├── API_CONTRACTS.md
│   │   ├── BROWSER_SUPPORT.md
│   │   └── STORE_RELEASE_CHECKLIST.md
│   ├── dist/                 # Generado; no versionar
│   └── releases/             # ZIP/XPI; se genera por release
│
├── public/
│   ├── extension.html
│   ├── extension-page.css
│   ├── extension-page.js
│   ├── extension-links.json
│   ├── extension-promo.css
│   └── ...
│
├── .github/workflows/
│   ├── tests.yml             # Workflow actual; no reemplazar
│   └── extension.yml         # Nuevo workflow
│
└── ...                       # Backend web existente sin duplicar
```

---

# 5. Fases de implementación

## FASE 0 — Diagnóstico, baseline y registro

### Propósito

Confirmar el estado actual del repositorio, el contrato real de las APIs y las pruebas existentes antes de crear código.

### Alcance de archivos

**Crear:**

- `extension/docs/IMPLEMENTATION_LOG.md`

**No editar:**

- Backend.
- Frontend actual.
- `package.json` raíz.
- Workflows.
- Manifiestos (todavía no existen).

### Tareas obligatorias

1. Leer los skills y reglas indicadas en la sección 0.3.
2. Obtener `git status --short` y verificar la rama actual.
3. Inspeccionar el árbol del repositorio y verificar si otra persona o agente ha creado ya archivos de extensión.
4. Leer y confirmar:
   - `package.json`
   - `config.js`
   - `server/app.js`
   - `api/index.js`
   - `api/scribd.js`
   - `services/downloadService.js`
   - `services/scribdService.js`
   - `utils/fileResponse.js`
   - `public/download-utils.js`
   - `public/index.html`
   - `public/style.css`
   - `.github/workflows/tests.yml`
   - `tests/inspect-download-e2e.test.js`
   - `tests/download-response.test.js`
5. Confirmar el máximo actual de diapositivas, límite de Scribd y formatos realmente aceptados.
6. Confirmar el comportamiento de CORS desde un contexto WebExtension en Chrome y Firefox durante las fases de integración; no presuponer que `ALLOWED_ORIGINS` debe contener un identificador fijo de extensión.
7. Ejecutar el baseline completo:

```bash
npm ci
npm run typecheck
node --check server/app.js
node --check public/app.js
git diff --check
npm test
```

8. Registrar resultado, versiones de Node/npm y número de tests ejecutados.
9. Si un comando falla en el baseline, no atribuir el fallo a la extensión: registrar el fallo original, identificarlo y determinar si existe una corrección necesaria para poder garantizar la regresión. No empezar la Fase 1 hasta tener una línea base conocida.

### Contenido inicial de `IMPLEMENTATION_LOG.md`

```md
# SlideDownloader Extension — Implementation Log

## Estado general
- Plan: PLAN_EXTENSION_MULTINAVEGADOR.md
- Rama:
- Commit base:
- Node:
- npm:
- Baseline: COMPLETADO / BLOQUEADO

## Fases
| Fase | Estado | Commit | Tests | Evidencia |
|---|---|---|---|---|
| 0 | EN PROGRESO | | | |
| 1 | PENDIENTE | | | |
| 2 | PENDIENTE | | | |

## Registro por fase
### Fase 0
- Archivos leídos:
- Archivos creados/modificados:
- Comandos:
- Resultado:
- Fallos y correcciones:
- Decisión de salida:
```

### Pruebas

La Fase 0 no debe añadir lógica de producción. Ejecutar y registrar baseline. Validar que `IMPLEMENTATION_LOG.md` no contiene información inventada.

### Puerta de salida

- [ ] Skills y reglas leídos.
- [ ] Baseline real registrado.
- [ ] Contratos SlideShare y Scribd comprobados.
- [ ] Límites y formatos comprobados.
- [ ] Estado Git y commit base registrados.
- [ ] No existen cambios ajenos sin identificar.

**No avanzar si falta una casilla.**

---

## FASE 1 — Scaffold, manifiestos y build multiplataforma

### Propósito

Crear un proyecto de extensión aislado dentro del repositorio, configurar compilación reproducible y generar paquetes Chromium y Firefox sin tocar todavía el backend ni la web.

### Alcance de archivos

**Crear:**

- `extension/package.json`
- `extension/package-lock.json` (generado por npm)
- `extension/manifests/chromium.json`
- `extension/manifests/firefox.json`
- `extension/scripts/build.mjs`
- `extension/scripts/validate-manifests.mjs`
- `extension/scripts/package-release.mjs` (esqueleto inicial validable; se completa en Fase 9)
- `extension/tests/manifest.test.js`
- `extension/tests/build.test.js`
- `extension/README.md`
- `extension/.gitignore`

**Editar:**

- `package.json` raíz, únicamente para añadir comandos delegados `extension:*` sin cambiar dependencias del backend.
- `extension/docs/IMPLEMENTATION_LOG.md`.

**Prohibido:**

- Modificar `server/`, `api/`, `services/`, `middleware/`, `utils/` o `public/`.
- Añadir permisos de navegación global (`<all_urls>`, `tabs` sin justificación, `webRequest`, `cookies`, `history`).
- Crear lógica de detección o descarga todavía.

### Dependencias

Crear un `package.json` independiente para no mezclar las dependencias de la extensión con las del servidor. Utilizar esbuild para empaquetar y `webextension-polyfill` para una API uniforme. Fijar versiones exactas mediante `package-lock.json`.

```json
{
  "name": "@slidedownloader/browser-extension",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "engines": {
    "node": ">=18"
  },
  "scripts": {
    "clean": "node scripts/build.mjs --clean",
    "build:chromium": "node scripts/build.mjs chromium",
    "build:firefox": "node scripts/build.mjs firefox",
    "build:all": "node scripts/build.mjs all",
    "validate:manifests": "node scripts/validate-manifests.mjs",
    "test": "node --test tests/*.test.js",
    "package:all": "node scripts/package-release.mjs all"
  },
  "devDependencies": {
    "archiver": "VERSION_EXACTA_VALIDADA",
    "esbuild": "VERSION_EXACTA_VALIDADA",
    "webextension-polyfill": "VERSION_EXACTA_VALIDADA"
  }
}
```

La IA debe sustituir `VERSION_EXACTA_VALIDADA` por versiones publicadas compatibles con Node 18, verificar los paquetes y guardar lockfile. Los placeholders no pueden permanecer en un `package.json` funcional.

### Manifiestos objetivo (forma final)

Los siguientes fragmentos muestran la forma final deseada de cada manifiesto. **No deben copiarse completos durante la Fase 1**, porque los entrypoints, páginas e iconos se crean en fases posteriores. Cada fase añade solo las claves que necesita y el validador comprueba únicamente recursos que ya estén declarados.

Chromium — `extension/manifests/chromium.json`:

```json
{
  "manifest_version": 3,
  "name": "SlideDownloader",
  "short_name": "SlideDownloader",
  "version": "1.0.0",
  "description": "Detecta documentos públicos compatibles de SlideShare y Scribd y permite descargarlos con SlideDownloader.",
  "minimum_chrome_version": "114",
  "default_locale": "es",
  "permissions": ["storage", "downloads", "contextMenus", "sidePanel"],
  "host_permissions": [
    "https://slide-downloader.vercel.app/*",
    "https://slideshare.net/*",
    "https://*.slideshare.net/*",
    "https://scribd.com/*",
    "https://*.scribd.com/*"
  ],
  "background": { "service_worker": "background.js" },
  "action": {
    "default_title": "Abrir SlideDownloader",
    "default_icon": { "16": "icons/icon-16.png", "32": "icons/icon-32.png" }
  },
  "side_panel": { "default_path": "panel.html" },
  "options_ui": { "page": "options.html", "open_in_tab": true },
  "content_scripts": [
    {
      "matches": [
        "https://slideshare.net/*",
        "https://*.slideshare.net/*",
        "https://scribd.com/*",
        "https://*.scribd.com/*"
      ],
      "js": ["content.js"],
      "run_at": "document_idle"
    }
  ],
  "icons": {
    "16": "icons/icon-16.png",
    "32": "icons/icon-32.png",
    "48": "icons/icon-48.png",
    "128": "icons/icon-128.png"
  }
}
```

Firefox — `extension/manifests/firefox.json`:

```json
{
  "manifest_version": 3,
  "name": "SlideDownloader",
  "short_name": "SlideDownloader",
  "version": "1.0.0",
  "description": "Detecta documentos públicos compatibles de SlideShare y Scribd y permite descargarlos con SlideDownloader.",
  "default_locale": "es",
  "permissions": ["storage", "downloads", "contextMenus"],
  "host_permissions": [
    "https://slide-downloader.vercel.app/*",
    "https://slideshare.net/*",
    "https://*.slideshare.net/*",
    "https://scribd.com/*",
    "https://*.scribd.com/*"
  ],
  "background": {
    "scripts": ["background.js"],
    "service_worker": "background.js"
  },
  "action": {
    "default_title": "SlideDownloader",
    "default_popup": "popup.html",
    "default_icon": { "16": "icons/icon-16.png", "32": "icons/icon-32.png" }
  },
  "options_ui": { "page": "options.html", "open_in_tab": true },
  "sidebar_action": {
    "default_title": "SlideDownloader",
    "default_panel": "sidebar.html",
    "default_icon": "icons/icon-32.png"
  },
  "content_scripts": [
    {
      "matches": [
        "https://slideshare.net/*",
        "https://*.slideshare.net/*",
        "https://scribd.com/*",
        "https://*.scribd.com/*"
      ],
      "js": ["content.js"],
      "run_at": "document_idle"
    }
  ],
  "browser_specific_settings": {
    "gecko": {
      "id": "slidedownloader@ricker72",
      "strict_min_version": "121.0"
    }
  },
  "icons": {
    "16": "icons/icon-16.png",
    "32": "icons/icon-32.png",
    "48": "icons/icon-48.png",
    "128": "icons/icon-128.png"
  }
}
```

### Manifiestos mínimos que deben existir en la Fase 1

La Fase 1 empieza con manifiestos válidos pero mínimos, sin declarar todavía páginas o scripts no creados:

```json
{
  "manifest_version": 3,
  "name": "SlideDownloader",
  "version": "0.1.0",
  "description": "Extensión de navegador de SlideDownloader."
}
```

En Firefox se añade desde el inicio `browser_specific_settings.gecko.id` estable. Las siguientes fases agregan `host_permissions`, `content_scripts`, `background`, `action`, `side_panel`/`sidebar_action`, iconos y páginas cuando los recursos correspondientes ya existan. Los manifiestos finales deben cumplir los fragmentos objetivo anteriores y superar las validaciones reales de las tiendas.

Los manifiestos son entradas fuente, no paquetes finales. El build debe producir una carpeta autocontenida para cada plataforma. Si el validador de una tienda rechaza una clave o exige un ajuste, resolverlo con una transformación específica del build; no debilitar la validación.

### Scripts de build: diseño obligatorio

`build.mjs` debe:

1. Aceptar `chromium`, `firefox`, `all` y `--clean`.
2. Leer el manifiesto fuente elegido.
3. Limpiar solamente el directorio `extension/dist/<target>`.
4. Crear el directorio de salida.
5. Copiar HTML, CSS, iconos, locales y assets necesarios.
6. Empaquetar JS con esbuild en archivos locales sin imports externos pendientes.
7. Copiar páginas HTML/CSS y los assets estáticos que existan.
8. Reescribir/copiar el manifiesto para que cada ruta exista.
9. Validar el JSON y comprobar que todos los archivos referenciados existen.
10. No descargar ni ejecutar scripts remotos.
11. Terminar con exit code distinto de cero ante cualquier error.

Entradas de esbuild objetivo:

```js
const entryPoints = {
  background: 'src/background/background.js',
  content: 'src/content/content.js',
  panel: 'src/ui/panel/panel.js',
  popup: 'src/ui/popup/popup.js',
  sidebar: 'src/ui/sidebar/sidebar.js'
};
```

Implementación de referencia para `build.mjs` (el código final debe conservar estas validaciones y ajustarse a los nombres reales de cada página):

```js
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const extensionRoot = path.resolve(scriptsDir, '..');
const target = process.argv[2] || 'all';
const targets = target === 'all' ? ['chromium', 'firefox'] : [target];
const sourceMap = {
  background: 'src/background/background.js',
  content: 'src/content/content.js',
  panel: 'src/ui/panel/panel.js',
  popup: 'src/ui/popup/popup.js',
  sidebar: 'src/ui/sidebar/sidebar.js',
  options: 'src/ui/options/options.js'
};

async function exists(file) {
  try { await fs.access(file); return true; }
  catch { return false; }
}

async function copyIfExists(from, to) {
  if (await exists(from)) {
    await fs.mkdir(path.dirname(to), { recursive: true });
    await fs.cp(from, to, { recursive: true, force: true });
  }
}

async function buildTarget(name) {
  const manifestPath = path.join(extensionRoot, 'manifests', `${name}.json`);
  const outputDir = path.join(extensionRoot, 'dist', name);
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));

  await fs.rm(outputDir, { recursive: true, force: true });
  await fs.mkdir(outputDir, { recursive: true });

  const entries = {};
  for (const [outputName, relativeSource] of Object.entries(sourceMap)) {
    const absoluteSource = path.join(extensionRoot, relativeSource);
    if (await exists(absoluteSource)) entries[outputName] = absoluteSource;
  }

  if (Object.keys(entries).length) {
    await build({
      entryPoints: entries,
      outdir: outputDir,
      entryNames: '[name]',
      bundle: true,
      format: 'iife',
      platform: 'browser',
      target: name === 'firefox' ? ['firefox121'] : ['chrome114'],
      sourcemap: false,
      legalComments: 'eof',
      logLevel: 'info'
    });
  }

  await copyIfExists(path.join(extensionRoot, 'src/ui/panel/panel.html'), path.join(outputDir, 'panel.html'));
  await copyIfExists(path.join(extensionRoot, 'src/ui/panel/panel.css'), path.join(outputDir, 'panel.css'));
  await copyIfExists(path.join(extensionRoot, 'src/ui/popup/popup.html'), path.join(outputDir, 'popup.html'));
  await copyIfExists(path.join(extensionRoot, 'src/ui/popup/popup.css'), path.join(outputDir, 'popup.css'));
  await copyIfExists(path.join(extensionRoot, 'src/ui/sidebar/sidebar.html'), path.join(outputDir, 'sidebar.html'));
  await copyIfExists(path.join(extensionRoot, 'src/ui/sidebar/sidebar.css'), path.join(outputDir, 'sidebar.css'));
  await copyIfExists(path.join(extensionRoot, 'src/ui/options/options.html'), path.join(outputDir, 'options.html'));
  await copyIfExists(path.join(extensionRoot, 'src/ui/options/options.css'), path.join(outputDir, 'options.css'));
  await copyIfExists(path.join(extensionRoot, 'assets/icons'), path.join(outputDir, 'icons'));
  await copyIfExists(path.join(extensionRoot, 'src/_locales'), path.join(outputDir, '_locales'));

  await fs.writeFile(
    path.join(outputDir, 'manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
    'utf8'
  );

  // El validador debe inspeccionar el manifiesto de salida, no solo el fuente.
  await validateBuiltPackage(outputDir, name);
}

async function validateBuiltPackage(outputDir, name) {
  const manifest = JSON.parse(await fs.readFile(path.join(outputDir, 'manifest.json'), 'utf8'));
  const declared = new Set();
  if (manifest.background?.service_worker) declared.add(manifest.background.service_worker);
  for (const script of manifest.background?.scripts || []) declared.add(script);
  for (const item of manifest.content_scripts || []) {
    for (const script of item.js || []) declared.add(script);
  }
  if (manifest.action?.default_popup) declared.add(manifest.action.default_popup);
  if (manifest.side_panel?.default_path) declared.add(manifest.side_panel.default_path);
  if (manifest.sidebar_action?.default_panel) declared.add(manifest.sidebar_action.default_panel);
  if (manifest.options_ui?.page) declared.add(manifest.options_ui.page);
  for (const icon of Object.values(manifest.icons || {})) declared.add(icon);
  for (const icon of Object.values(manifest.action?.default_icon || {})) declared.add(icon);
  if (manifest.sidebar_action?.default_icon) declared.add(manifest.sidebar_action.default_icon);

  for (const relative of declared) {
    if (!(await exists(path.join(outputDir, relative)))) {
      throw new Error(`${name}: manifest file missing: ${relative}`);
    }
  }
}

for (const name of targets) {
  if (!['chromium', 'firefox'].includes(name)) throw new Error(`Unknown target: ${name}`);
  await buildTarget(name);
}
```

`validateBuiltPackage` debe exportarse o refactorizarse para poder probarlo. Además de rutas, comprobar que no queden imports `webextension-polyfill` sin bundle, que la extensión no cargue scripts desde CDN y que el manifiesto de salida corresponda al target solicitado.

El build inicial debe ser capaz de compilar una salida que contenga solo el manifiesto mínimo. A medida que las fases crean entrypoints y páginas, el build los incorpora. Nunca debe declarar una ruta en el manifiesto si no se ha generado el archivo correspondiente. No crear pantallas falsas que simulen funcionalidad.

### Validación de manifiestos

`validate-manifests.mjs` debe verificar:

- JSON válido.
- `manifest_version === 3`.
- Versionado SemVer.
- No existe `<all_urls>`.
- No existen permisos `cookies`, `history`, `webRequest`, `proxy`, `nativeMessaging` ni `debugger`.
- Cada host permission pertenece a la lista de dominios aprobada.
- No hay `content_security_policy` con `unsafe-eval`.
- No hay URLs de JavaScript remoto.
- Todas las rutas `background`, `action`, `side_panel`, `sidebar_action`, `content_scripts`, `icons` existen en el paquete compilado.
- Chromium no recibe `sidebar_action` y Firefox no recibe `side_panel`.
- Firefox incluye un ID Gecko no vacío y estable.

### Scripts delegados en `package.json` raíz

Añadir solo scripts:

```json
{
  "scripts": {
    "extension:install": "npm --prefix extension ci",
    "extension:build": "npm --prefix extension run build:all",
    "extension:validate": "npm --prefix extension run validate:manifests",
    "extension:test": "npm --prefix extension test",
    "extension:package": "npm --prefix extension run package:all"
  }
}
```

No reemplazar ninguno de los scripts actuales.

### Pruebas obligatorias

```bash
npm --prefix extension ci
npm --prefix extension run validate:manifests
npm --prefix extension test
npm --prefix extension run build:all
npm run extension:validate
npm run extension:test
git diff --check
```

Pruebas unitarias iniciales:

- Validador rechaza manifiesto JSON inválido.
- Validador detecta permiso prohibido.
- Validador detecta `host_permissions` desconocido.
- Validador detecta archivo de entrada inexistente.
- Build produce salida limpia y no duplica archivos.

### Puerta de salida

- [ ] La extensión tiene `package.json` y lockfile independientes.
- [ ] Los manifiestos Chromium y Firefox son válidos.
- [ ] Build de ambos objetivos termina con exit code 0.
- [ ] Todo archivo declarado en el manifiesto existe.
- [ ] No hay permisos excesivos.
- [ ] Los comandos originales del repositorio siguen intactos.
- [ ] Tests de extensión verdes.
- [ ] Baseline del proyecto raíz sigue verde.

---

## FASE 2 — Core compartido y contratos API

### Propósito

Implementar la capa que consume Vercel, valida URLs, conoce los formatos reales y normaliza errores. No se crea todavía la detección automática ni la interfaz final.

### Alcance de archivos

**Crear:**

- `extension/src/core/api-client.js`
- `extension/src/core/contracts.js`
- `extension/src/core/error-normalizer.js`
- `extension/src/core/format-catalog.js`
- `extension/src/core/url-validator.js`
- `extension/tests/api-client.test.js`
- `extension/tests/url-validator.test.js`
- `extension/tests/error-normalizer.test.js`
- `extension/docs/API_CONTRACTS.md`

**Editar:**

- `extension/package.json` solo si se requiere añadir scripts de test específicos.
- `extension/docs/IMPLEMENTATION_LOG.md`.

**Prohibido:**

- Cambiar endpoints del backend.
- Editar `public/app.js` o `public/scribd.js`.
- Crear content scripts o UI.

### Código de referencia: validación de URL

`url-validator.js`:

```js
const SOURCE_HOSTS = Object.freeze({
  slideshare: ['slideshare.net'],
  scribd: ['scribd.com']
});

function hostnameMatches(hostname, root) {
  const host = String(hostname || '').toLowerCase().replace(/\.$/, '');
  return host === root || host.endsWith(`.${root}`);
}

export function classifySourceUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.length > 2048) {
    return { ok: false, error: 'invalid_url' };
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, error: 'invalid_url' };
  }

  if (!['https:', 'http:'].includes(parsed.protocol)) {
    return { ok: false, error: 'unsupported_protocol' };
  }

  if (parsed.username || parsed.password || parsed.port) {
    return { ok: false, error: 'invalid_authority' };
  }

  const host = parsed.hostname.toLowerCase();
  let source = null;

  if (SOURCE_HOSTS.slideshare.some((root) => hostnameMatches(host, root))) {
    source = 'slideshare';
  } else if (SOURCE_HOSTS.scribd.some((root) => hostnameMatches(host, root))) {
    source = 'scribd';
  }

  if (!source) return { ok: false, error: 'unsupported_host' };

  parsed.protocol = 'https:';
  parsed.hash = '';

  if (source === 'scribd') {
    const validPath = /^\/(?:document|doc|presentation)\/\d+(?:\/|$)/i.test(parsed.pathname);
    if (!validPath) return { ok: false, error: 'unsupported_document_path' };
  }

  if (source === 'slideshare') {
    const validPath = /^\/(?:slideshow|presentation)\//i.test(parsed.pathname);
    if (!validPath) return { ok: false, error: 'unsupported_presentation_path' };
  }

  return { ok: true, source, url: parsed.toString() };
}
```

Pruebas requeridas: dominio exacto, subdominio regional, `evilslideshare.net`, `slideshare.net.evil.test`, `scribd.com.evil`, puerto, credenciales, `javascript:`, protocolo `file:`, URL demasiado larga, ruta raíz, ruta no admitida y URL válida con fragmento. No aceptar una URL solo porque contenga la cadena `slideshare.net` o `scribd.com`.

### Catálogo de formatos

`format-catalog.js`:

```js
export const SLIDESHARE_FORMATS = Object.freeze([
  { id: 'pptx', label: 'PowerPoint', extension: 'pptx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' },
  { id: 'ppsx', label: 'Presentación', extension: 'ppsx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.slideshow' },
  { id: 'potx', label: 'Plantilla', extension: 'potx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.template' },
  { id: 'pdf', label: 'PDF', extension: 'pdf', mime: 'application/pdf' },
  { id: 'docx', label: 'Word', extension: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
  { id: 'txt', label: 'Texto', extension: 'txt', mime: 'text/plain' },
  { id: 'md', label: 'Markdown', extension: 'md', mime: 'text/markdown' }
]);

export const SCRIBD_FORMATS = Object.freeze([
  { id: 'pdf', label: 'PDF', extension: 'pdf', mime: 'application/pdf' },
  { id: 'pptx', label: 'PowerPoint', extension: 'pptx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' },
  { id: 'ppsx', label: 'Presentación', extension: 'ppsx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.slideshow' },
  { id: 'potx', label: 'Plantilla', extension: 'potx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.template' },
  { id: 'docx', label: 'Word', extension: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }
]);

export function getFormatsForSource(source) {
  if (source === 'slideshare') return [...SLIDESHARE_FORMATS];
  if (source === 'scribd') return [...SCRIBD_FORMATS];
  return [];
}
```

La interfaz final debe cruzar este catálogo con las capacidades devueltas por la inspección. No mostrar un formato que el backend o el documento no soporte.

### Cliente API

`api-client.js` debe ser independiente del DOM y comprobable con `fetchImpl` inyectable.

```js
const API_BASE = 'https://slide-downloader.vercel.app';

async function readJson(response) {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { success: false, error: `invalid_server_response_${response.status}` };
  }
}

async function assertJsonSuccess(response, fallbackCode) {
  const data = await readJson(response);
  if (!response.ok || data.success !== true) {
    const error = new Error(data.error || fallbackCode);
    error.status = response.status;
    error.code = data.code || fallbackCode;
    error.retryAfter = Number(data.retryAfter) || null;
    throw error;
  }
  return data;
}

export function createApiClient({ fetchImpl = fetch, baseUrl = API_BASE } = {}) {
  return {
    async inspect(source, url, { signal } = {}) {
      if (source === 'slideshare') {
        const response = await fetchImpl(`${baseUrl}/api/inspect`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ url }),
          signal
        });
        return assertJsonSuccess(response, 'slideshare_inspect_failed');
      }

      if (source === 'scribd') {
        const endpoint = `${baseUrl}/api/scribd/inspect?url=${encodeURIComponent(url)}`;
        const response = await fetchImpl(endpoint, {
          headers: { Accept: 'application/json' },
          signal
        });
        const data = await assertJsonSuccess(response, 'scribd_inspect_failed');
        if (!data.document || typeof data.document !== 'object') {
          throw new Error('invalid_scribd_document_payload');
        }
        return data.document;
      }

      throw new Error('unsupported_source');
    },

    async preview(source, url, { pages = 6, signal } = {}) {
      if (source !== 'scribd') throw new Error('preview_not_supported_for_source');
      const safePages = Math.min(Math.max(Number(pages) || 6, 1), 6);
      const endpoint = `${baseUrl}/api/scribd/preview?url=${encodeURIComponent(url)}&pages=${safePages}`;
      const response = await fetchImpl(endpoint, {
        headers: { Accept: 'application/json' },
        signal
      });
      const data = await assertJsonSuccess(response, 'scribd_preview_failed');
      if (!data.preview || !Array.isArray(data.preview.pages)) {
        throw new Error('invalid_scribd_preview_payload');
      }
      return data.preview;
    },

    async download(source, payload, { signal } = {}) {
      const endpoint = source === 'slideshare'
        ? `${baseUrl}/api/download`
        : source === 'scribd'
          ? `${baseUrl}/api/scribd/download`
          : null;

      if (!endpoint) throw new Error('unsupported_source');

      const response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: '*/*' },
        body: JSON.stringify(payload),
        signal
      });

      if (!response.ok) {
        const data = await readJson(response);
        const error = new Error(data.error || `download_failed_${response.status}`);
        error.status = response.status;
        error.retryAfter = Number(data.retryAfter) || null;
        throw error;
      }

      const contentType = response.headers.get('content-type') || '';
      if (/application\/json/i.test(contentType)) {
        const data = await readJson(response);
        throw new Error(data.error || 'server_did_not_return_file');
      }

      return response;
    }
  };
}
```

El código final debe además normalizar base URL, hacer timeout con `AbortController`, no imprimir URLs completas en logs de producción y evitar reintentos automáticos de POST de descarga (no repetir una generación costosa sin acción del usuario).

### Contratos de inspección

`contracts.js` debe validar y normalizar:

```js
export function normalizeSlideShareInspection(data) {
  if (!data || data.success !== true) throw new Error('invalid_inspection');
  return {
    source: 'slideshare',
    url: String(data.url || ''),
    title: String(data.title || 'Presentación sin título'),
    author: String(data.author || ''),
    description: String(data.description || ''),
    slideCount: Number.isFinite(Number(data.slideCount)) ? Number(data.slideCount) : 0,
    detectedSlideCount: Number.isFinite(Number(data.detectedSlideCount)) ? Number(data.detectedSlideCount) : null,
    previewImages: Array.isArray(data.previewImages) ? data.previewImages.filter(isHttpsUrl) : [],
    limits: data.limits || null,
    challengeDetected: data.challengeDetected === true,
    availableFormats: getFormatsForSource('slideshare')
  };
}

function isHttpsUrl(value) {
  try { return new URL(value).protocol === 'https:'; }
  catch { return false; }
}

export function normalizeScribdInspection(document) {
  if (!document || typeof document !== 'object') throw new Error('invalid_scribd_document');
  return {
    source: 'scribd',
    url: String(document.canonicalUrl || ''),
    title: String(document.title || `Documento ${document.documentId || ''}`),
    pageCount: Number(document.pageCount) || 0,
    downloadable: document.downloadable === true,
    maxPages: Number(document.maxPages) || 60,
    thumbnailUrl: isHttpsUrl(document.thumbnailUrl) ? document.thumbnailUrl : '',
    availableFormats: getFormatsForSource('scribd')
  };
}
```

Las implementaciones deben incluir límites de tamaño y validación de cada URL de imagen antes de utilizarla. No se deben aceptar `data:`, `javascript:`, `file:` o URLs arbitrarias como vistas previas del documento.

### Pruebas obligatorias

- `api-client.test.js`: endpoints correctos por fuente, métodos, cabeceras, body, errores JSON, error HTTP, JSON inesperado en descarga, timeout y señal abortada.
- `url-validator.test.js`: todos los casos de seguridad de URL.
- `error-normalizer.test.js`: 400, 403, 404, 413, 422, 429, 500, 502, 503, 504 y errores de red.
- Pruebas con fetch falso solo a nivel unitario; la Fase 8 agregará integración local real.

### Comandos

```bash
npm --prefix extension test
npm --prefix extension run build:all
npm run typecheck
npm test
```

### Puerta de salida

- [ ] API client separado de interfaz.
- [ ] No hay secretos ni tokens en la extensión.
- [ ] URLs se validan por protocolo, host y ruta.
- [ ] Formatos reflejan contratos reales.
- [ ] Contratos JSON/binarios documentados en `API_CONTRACTS.md`.
- [ ] Todos los tests verdes.
- [ ] Suites originales verdes.

---

## FASE 3 — Detección SlideShare/Scribd y navegación SPA

### Propósito

Detectar localmente si la pestaña actual es compatible y comunicar el contexto mínimo al background. No llamar a Vercel desde el content script y no insertar controles intrusivos en las páginas originales.

### Alcance de archivos

**Crear:**

- `extension/src/detection/source-rules.js`
- `extension/src/detection/page-detector.js`
- `extension/src/detection/route-observer.js`
- `extension/src/content/content.js`
- `extension/tests/source-rules.test.js`
- `extension/tests/page-detector.test.js`
- `extension/tests/route-observer.test.js`

**Editar:**

- `extension/manifests/chromium.json` solo para verificar patrones de `content_scripts`.
- `extension/manifests/firefox.json` solo para verificar patrones de `content_scripts`.
- `extension/docs/IMPLEMENTATION_LOG.md`.

**Prohibido:**

- Llamar a `/api/inspect` desde el content script.
- Leer `document.cookie`, localStorage o sessionStorage de SlideShare/Scribd.
- Consultar endpoints internos o endpoints que requieran autenticación.
- Cambiar HTML/CSS de los sitios de terceros.

### Reglas de host y ruta

- SlideShare: host `slideshare.net` o subdominio real; ruta de presentación `/slideshow/...` o `/presentation/...` según rutas públicas verificadas.
- Scribd: host `scribd.com` o subdominio real; rutas `/document/{id}`, `/doc/{id}` o `/presentation/{id}`.
- Solo `http:` y `https:` en la detección local; normalizar a HTTPS al enviar a API.
- Rechazar dominios parecidos y subdominios falsos.

### Código de referencia: detector

`page-detector.js`:

```js
import { classifySourceUrl } from '../core/url-validator.js';

export function detectCurrentPage(locationLike = globalThis.location) {
  const result = classifySourceUrl(locationLike.href);
  if (!result.ok) return { supported: false, reason: result.error };
  return {
    supported: true,
    source: result.source,
    url: result.url
  };
}
```

`content.js`:

```js
import browser from 'webextension-polyfill';
import { detectCurrentPage } from '../detection/page-detector.js';
import { observeRouteChanges } from '../detection/route-observer.js';

let lastSignature = '';

function publishPageContext() {
  const detected = detectCurrentPage();
  const signature = detected.supported
    ? `${detected.source}:${detected.url}`
    : `unsupported:${location.origin}`;

  if (signature === lastSignature) return;
  lastSignature = signature;

  browser.runtime.sendMessage({
    type: 'SLIDEDOWNLOADER_PAGE_CONTEXT',
    payload: detected.supported
      ? { supported: true, source: detected.source, url: detected.url }
      : { supported: false }
  }).catch(() => {
    // El background puede no estar activo al navegar. No interrumpir la página.
  });
}

publishPageContext();
observeRouteChanges(publishPageContext);
```

`route-observer.js`:

```js
export function observeRouteChanges(callback) {
  let currentHref = location.href;
  let timer = null;

  const check = () => {
    timer = null;
    if (location.href === currentHref) return;
    currentHref = location.href;
    callback();
  };

  const scheduleCheck = () => {
    if (timer !== null) return;
    timer = setTimeout(check, 120);
  };

  addEventListener('popstate', scheduleCheck);
  addEventListener('hashchange', scheduleCheck);
  addEventListener('pageshow', scheduleCheck);

  const observer = new MutationObserver(scheduleCheck);
  observer.observe(document.documentElement, { childList: true, subtree: true });

  return () => {
    if (timer !== null) clearTimeout(timer);
    removeEventListener('popstate', scheduleCheck);
    removeEventListener('hashchange', scheduleCheck);
    removeEventListener('pageshow', scheduleCheck);
    observer.disconnect();
  };
}
```

El observer debe evitar trabajo pesado y no serializar el DOM. No usar intervalos perpetuos. Cuando se inyecte una nueva página o cambie la ruta, el mensaje debe contener únicamente el host clasificado, fuente y URL pública normalizada. La inspección real se inicia al abrir el panel o realizar una acción del usuario.

### Pruebas obligatorias

- URLs válidas y no válidas.
- Subdominios regionales permitidos.
- Dominios falsificados.
- Navegación `popstate`, `hashchange`, `pageshow` y cambio de URL acompañado por mutación DOM.
- El mismo URL no produce mensajes repetidos.
- Un background no disponible no produce un error visible en la página.
- No se consulta la API desde el content script.

### Puerta de salida

- [ ] Detección local correcta.
- [ ] Navegación SPA cubierta.
- [ ] No se leen cookies ni credenciales.
- [ ] No se inyecta UI intrusiva en terceros.
- [ ] No hay llamadas de red desde content script.
- [ ] Tests verdes y manifests compilan.

---

## FASE 4 — Background, mensajería y adaptadores de navegador

### Propósito

Implementar el background service worker de Chromium y el event page de Firefox, gestionar mensajes, badge de estado, almacenamiento mínimo y apertura de la interfaz correspondiente.

### Alcance de archivos

**Crear:**

- `extension/src/core/browser-api.js`
- `extension/src/core/message-contract.js`
- `extension/src/core/state-store.js`
- `extension/src/background/background.js`
- `extension/tests/message-contract.test.js`
- `extension/tests/state-store.test.js`
- `extension/tests/browser-api.test.js`

**Editar:**

- Los dos manifiestos para activar `background`, `action`, permisos realmente utilizados y rutas UI que ya existan.
- `extension/scripts/validate-manifests.mjs` para validar las nuevas entradas.
- `extension/docs/IMPLEMENTATION_LOG.md`.

**Prohibido:**

- Iniciar inspecciones automáticas de red.
- Guardar historial completo de navegación.
- Guardar páginas o documentos sin acción del usuario.
- Ejecutar descargas desde el content script.

### Contrato de mensajes

`message-contract.js` debe validar mensajes con lista blanca de tipos. No ejecutar funciones nombradas dinámicamente ni aceptar una URL arbitraria desde cualquier remitente.

```js
export const MESSAGE_TYPES = Object.freeze({
  PAGE_CONTEXT: 'SLIDEDOWNLOADER_PAGE_CONTEXT',
  GET_ACTIVE_CONTEXT: 'SLIDEDOWNLOADER_GET_ACTIVE_CONTEXT',
  ACTIVE_CONTEXT: 'SLIDEDOWNLOADER_ACTIVE_CONTEXT',
  OPEN_PANEL: 'SLIDEDOWNLOADER_OPEN_PANEL',
  DOWNLOAD_REQUEST: 'SLIDEDOWNLOADER_DOWNLOAD_REQUEST',
  DOWNLOAD_STATE: 'SLIDEDOWNLOADER_DOWNLOAD_STATE'
});

export function isValidPageContextMessage(message) {
  if (!message || message.type !== MESSAGE_TYPES.PAGE_CONTEXT) return false;
  const payload = message.payload;
  if (!payload || typeof payload !== 'object') return false;
  if (payload.supported === false) return true;
  if (!['slideshare', 'scribd'].includes(payload.source)) return false;
  return typeof payload.url === 'string' && payload.url.length <= 2048;
}
```

La comprobación del remitente debe verificar que el mensaje proviene de un content script instalado en un host permitido. No confiar solo en `message.payload.source`.

### Estado

`state-store.js` debe guardar únicamente:

- Fuente y URL del documento actual por pestaña, en almacenamiento de sesión.
- Preferencias elegidas por el usuario (formato predeterminado, calidad, mostrar Save As), en almacenamiento local.
- Estado resumido de descarga si se necesita restaurar UI.

No guardar URLs indefinidamente como historial por defecto. Si se implementa historial local, será una preferencia opt-in y tendrá botón de limpiar.

### Background de referencia

```js
import browser from 'webextension-polyfill';
import { MESSAGE_TYPES, isValidPageContextMessage } from '../core/message-contract.js';
import { saveTabContext, getTabContext } from '../core/state-store.js';

browser.runtime.onMessage.addListener(async (message, sender) => {
  if (message?.type === MESSAGE_TYPES.PAGE_CONTEXT) {
    if (!isValidPageContextMessage(message)) return { ok: false };
    if (!sender.tab || !Number.isInteger(sender.tab.id)) return { ok: false };

    await saveTabContext(sender.tab.id, message.payload);
    return { ok: true };
  }

  if (message?.type === MESSAGE_TYPES.GET_ACTIVE_CONTEXT) {
    const tab = sender.tab;
    const tabId = Number.isInteger(message.tabId) ? message.tabId : tab?.id;
    if (!Number.isInteger(tabId)) return { ok: false, reason: 'tab_not_found' };
    return { ok: true, context: await getTabContext(tabId) };
  }

  return undefined;
});

browser.runtime.onInstalled.addListener(async () => {
  await browser.contextMenus.removeAll();
  await browser.contextMenus.create({
    id: 'slidedownloader-analyze-link',
    title: 'Analizar con SlideDownloader',
    contexts: ['link']
  });
});

browser.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== 'slidedownloader-analyze-link') return;
  // Validar info.linkUrl con classifySourceUrl antes de guardarla.
  // El panel mostrará el enlace seleccionado y requerirá confirmación del usuario.
});

if (browser.sidePanel?.setPanelBehavior) {
  browser.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
}
```

La implementación final debe evitar errores por creación duplicada del menú en `onInstalled`, tratar `runtime.lastError`/rechazos y no abrir el panel sin una acción de usuario válida. En Firefox, la apertura de sidebar se gestionará mediante su adaptador y el popup.

### API del adaptador

`browser-api.js` expone un conjunto pequeño de funciones:

```js
import browser from 'webextension-polyfill';

export const extensionBrowser = browser;

export function getUiCapabilities() {
  return {
    sidePanel: Boolean(browser.sidePanel?.setPanelBehavior),
    sidebar: Boolean(browser.sidebarAction?.open),
    downloads: Boolean(browser.downloads?.download),
    contextMenus: Boolean(browser.contextMenus?.create)
  };
}

export async function openPreferredUi(tabId) {
  if (browser.sidePanel?.open) {
    await browser.sidePanel.open({ tabId });
    return 'sidePanel';
  }
  if (browser.sidebarAction?.open) {
    await browser.sidebarAction.open();
    return 'sidebar';
  }
  await browser.tabs.create({ url: browser.runtime.getURL('panel.html') });
  return 'tab';
}
```

La prueba debe verificar la disponibilidad de `tabs.create` en el fallback; si esa API requiere permiso adicional en el navegador objetivo, justificarlo y usar el mínimo necesario.

### Pruebas obligatorias

- Mensajes válidos e inválidos.
- Mensajes desde URL/tab no permitidos.
- Tab sin ID.
- Contexto inexistente.
- Almacenamiento vuelve a leer estado después de recrear el background.
- No se almacena más información que la lista aprobada.
- Capacidad de detectar Side Panel/Sidebar/fallback.
- Crear menú contextual de forma idempotente.

### Puerta de salida

- [ ] Background Chromium funciona como service worker.
- [ ] Firefox funciona con event page.
- [ ] Estado sobrevive al reinicio del contexto.
- [ ] Mensajes validados por esquema y remitente.
- [ ] Menú contextual no inicia descarga automática.
- [ ] Ningún permiso no justificado.
- [ ] Tests verdes.

---

## FASE 5 — Interfaz nativa: panel, popup y sidebar

### Propósito

Crear la experiencia visual compartida y las páginas específicas para cada navegador sin duplicar reglas del negocio.

### Alcance de archivos

**Crear:**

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
- `extension/assets/icons/*`

**Editar:**

- Los manifiestos para añadir rutas de UI, iconos, `options_ui` y `action.default_popup` cuando corresponda.
- `extension/scripts/build.mjs` para copiar páginas/assets y crear la salida de cada navegador.
- `extension/scripts/package-release.mjs` para generar ZIPs reproducibles y registrar hashes; esta fase agrega únicamente el empaquetado funcional, sin publicar nada.
- Tests de manifiesto/build.
- `extension/docs/IMPLEMENTATION_LOG.md`.

**Prohibido:**

- Editar la web pública.
- Cambiar el backend.
- Mezclar lógica API con manipulación DOM.

### Estados de UI obligatorios

1. `unsupported`: página no compatible.
2. `detected`: sitio compatible, pero no se ha inspeccionado.
3. `inspecting`: inspección en curso.
4. `ready`: documento inspeccionado y descargable.
5. `not_downloadable`: Scribd indica que no se permite descargar.
6. `limit_exceeded`: documento supera límites.
7. `generating`: backend generando archivo.
8. `saving`: el archivo está siendo guardado por el navegador.
9. `completed`: archivo guardado/iniciado correctamente.
10. `warning`: preview incompleto o diapositivas fallidas.
11. `error`: error recuperable con mensaje entendible.

Toda transición debe ser explícita; no depender de que el DOM “parezca cargando”.

### Panel: estructura HTML de referencia

```html
<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>SlideDownloader</title>
  <link rel="stylesheet" href="panel.css">
</head>
<body>
  <main class="app-shell">
    <header class="app-header">
      <img src="icons/icon-32.png" alt="" width="32" height="32">
      <div>
        <h1>SlideDownloader</h1>
        <p id="source-label">Listo para analizar</p>
      </div>
      <button id="settings-button" type="button" aria-label="Configuración">⚙</button>
    </header>

    <section id="empty-state" class="state-card">
      <h2>Abre una presentación compatible</h2>
      <p>Visita una página pública de SlideShare o Scribd y vuelve a abrir SlideDownloader.</p>
    </section>

    <section id="document-section" hidden>
      <div class="document-heading">
        <p id="document-source"></p>
        <h2 id="document-title"></h2>
        <p id="document-meta"></p>
      </div>
      <div id="preview-grid" class="preview-grid" aria-label="Vista previa"></div>
      <p id="preview-note" class="muted"></p>

      <fieldset id="format-fieldset">
        <legend>Formato</legend>
        <div id="format-options"></div>
      </fieldset>

      <fieldset id="quality-fieldset">
        <legend>Calidad</legend>
        <label><input type="radio" name="quality" value="hd"> HD</label>
        <label><input type="radio" name="quality" value="sd"> SD</label>
      </fieldset>

      <button id="download-button" type="button" disabled>Generar y descargar</button>
      <div id="progress-region" role="status" aria-live="polite"></div>
      <div id="error-region" role="alert" hidden></div>
    </section>

    <footer><a href="https://slide-downloader.vercel.app/extension" target="_blank" rel="noreferrer">Ayuda y compatibilidad</a></footer>
  </main>
  <script type="module" src="panel.js"></script>
</body>
</html>
```

La IA debe añadir elementos accesibles y evitar `innerHTML` con datos externos. Si usa plantillas, todas las cadenas deben escaparse o insertarse con `textContent`.

### Panel: controlador de referencia

`panel.js` conecta el estado de pestaña, el API client y los elementos HTML. La inspección se inicia cuando el usuario abre la interfaz de la extensión, no durante la detección local de la página.

```js
import browser from 'webextension-polyfill';
import { createApiClient } from '../../core/api-client.js';
import { classifySourceUrl } from '../../core/url-validator.js';
import { normalizeSlideShareInspection, normalizeScribdInspection } from '../../core/contracts.js';
import { getFormatsForSource } from '../../core/format-catalog.js';
import { buildSlideShareDownloadPayload, buildScribdDownloadPayload, saveResponseAsDownload } from '../../core/download-manager.js';
import { createProgressId } from '../../core/progress-manager.js';

const api = createApiClient();
const elements = {
  empty: document.querySelector('#empty-state'),
  section: document.querySelector('#document-section'),
  title: document.querySelector('#document-title'),
  source: document.querySelector('#document-source'),
  meta: document.querySelector('#document-meta'),
  preview: document.querySelector('#preview-grid'),
  previewNote: document.querySelector('#preview-note'),
  formats: document.querySelector('#format-options'),
  download: document.querySelector('#download-button'),
  progress: document.querySelector('#progress-region'),
  error: document.querySelector('#error-region')
};

let currentContext = null;
let currentInspection = null;
let busy = false;

function setStatus(message) {
  elements.progress.textContent = message;
}

function showError(error) {
  elements.error.hidden = false;
  elements.error.textContent = error?.message || 'No se pudo completar la operación.';
}

function clearError() {
  elements.error.hidden = true;
  elements.error.textContent = '';
}

function renderPreview(urls) {
  elements.preview.replaceChildren();
  for (const [index, src] of urls.slice(0, 12).entries()) {
    const isApprovedDataImage = typeof src === 'string'
      && /^data:image\/(?:png|jpeg|webp);base64,/i.test(src);
    let safeSource = '';
    try {
      const imageUrl = new URL(src);
      if (imageUrl.protocol === 'https:') safeSource = imageUrl.href;
    } catch {
      if (isApprovedDataImage) safeSource = src;
    }
    if (!safeSource) continue;

    const image = document.createElement('img');
    image.src = safeSource;
    image.alt = `Vista previa ${index + 1}`;
    image.loading = 'lazy';
    elements.preview.append(image);
  }
}

function renderFormats(source) {
  elements.formats.replaceChildren();
  for (const format of getFormatsForSource(source)) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'format';
    input.value = format.id;
    input.checked = elements.formats.childElementCount === 0;
    label.append(input, document.createTextNode(format.label));
    elements.formats.append(label);
  }
}

function renderInspection(inspection) {
  elements.empty.hidden = true;
  elements.section.hidden = false;
  elements.title.textContent = inspection.title;
  elements.source.textContent = inspection.source === 'slideshare' ? 'SlideShare' : 'Scribd';
  elements.meta.textContent = inspection.source === 'slideshare'
    ? `${inspection.slideCount} diapositivas${inspection.author ? ` · ${inspection.author}` : ''}`
    : `${inspection.pageCount} páginas`;
  renderPreview(inspection.previewImages || []);
  renderFormats(inspection.source);
  elements.download.disabled = inspection.source === 'scribd' && !inspection.downloadable;
}

async function getCurrentContext() {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (!tab || !Number.isInteger(tab.id)) return null;

  const reply = await browser.runtime.sendMessage({
    type: 'SLIDEDOWNLOADER_GET_ACTIVE_CONTEXT',
    tabId: tab.id
  });
  return reply?.ok ? reply.context : null;
}

async function inspectCurrentPage() {
  currentContext = await getCurrentContext();
  if (!currentContext?.supported) {
    elements.empty.hidden = false;
    elements.section.hidden = true;
    setStatus('Abre una página pública compatible de SlideShare o Scribd.');
    return;
  }

  const classified = classifySourceUrl(currentContext.url);
  if (!classified.ok || classified.source !== currentContext.source) {
    throw new Error('La página actual ya no es compatible. Actualiza la pestaña e inténtalo de nuevo.');
  }

  clearError();
  setStatus('Analizando documento…');
  const raw = await api.inspect(classified.source, classified.url);
  currentInspection = classified.source === 'slideshare'
    ? normalizeSlideShareInspection(raw)
    : normalizeScribdInspection(raw);

  if (classified.source === 'scribd' && currentInspection.downloadable) {
    const preview = await api.preview('scribd', classified.url, { pages: 6 });
    currentInspection.previewImages = preview.pages
      .filter((page) => typeof page.image === 'string')
      .map((page) => page.image)
      .slice(0, 6);
  }

  renderInspection(currentInspection);
  setStatus('Documento analizado. Selecciona el formato para continuar.');
}

async function handleDownload() {
  if (busy || !currentContext || !currentInspection) return;
  const selected = document.querySelector('input[name="format"]:checked');
  const quality = document.querySelector('input[name="quality"]:checked')?.value || 'hd';
  if (!selected) return showError(new Error('Selecciona un formato.'));

  busy = true;
  elements.download.disabled = true;
  clearError();
  setStatus('Generando el archivo en SlideDownloader…');

  try {
    const payload = currentContext.source === 'slideshare'
      ? buildSlideShareDownloadPayload({
          url: currentContext.url,
          format: selected.value,
          quality,
          inspection: currentInspection,
          progressId: createProgressId()
        })
      : buildScribdDownloadPayload({
          url: currentContext.url,
          format: selected.value,
          quality,
          inspection: currentInspection
        });

    const response = await api.download(currentContext.source, payload);
    const preferred = `${currentInspection.title}.${selected.value}`;
    const result = await saveResponseAsDownload(response, {
      browserApi: browser,
      preferredFilename: preferred,
      onState: (state) => setStatus(`Preparando descarga: ${state.filename}`)
    });
    setStatus(`Descarga iniciada: ${result.filename}`);
  } catch (error) {
    showError(error);
    setStatus('No se pudo completar la descarga.');
  } finally {
    busy = false;
    elements.download.disabled = currentContext?.source === 'scribd'
      ? currentInspection?.downloadable !== true
      : !currentInspection;
  }
}

elements.download.addEventListener('click', handleDownload);
inspectCurrentPage().catch(showError);
```

Este ejemplo es una guía, no un archivo final listo para copiar sin integrar. El agente debe completar imports, normalizadores, validación de preview y manejo de errores con los módulos creados en fases anteriores. El test debe confirmar que el evento de apertura del panel es la acción que inicia la inspección; no debe haber `fetch` en el content script.

### Diseño visual

- Mantener identidad de SlideDownloader (azul principal, fondos neutros y contraste accesible).
- Panel adaptable a anchos estrechos y zoom 200%.
- Tarjetas compactas, jerarquía visual clara y botones con estados `disabled`, `loading`, `success` y `error`.
- Sin ventanas modales intrusivas para datos que caben en el panel.
- Vista previa con `loading="lazy"`, `alt` y un máximo razonable (SlideShare usa el máximo devuelto por API y Scribd hasta 6 páginas iniciales).
- No descargar las imágenes de preview como archivos de usuario.
- Respetar `prefers-reduced-motion`.
- Contraste WCAG AA objetivo.
- Navegación por teclado y foco visible.

### Popup y sidebar

El popup debe ser pequeño y rápido: mostrar estado de pestaña actual y botón para abrir el panel/sidebar. No debe duplicar la pantalla de inspección completa.

`sidebar.html` debe reutilizar la misma interfaz de panel. Se permite importar `panel.js`/`panel.css` o generar un wrapper durante build, pero no mantener dos implementaciones independientes.

### Configuración

Preferencias mínimas:

- Idioma: auto/es/en/pt.
- Formato predeterminado.
- Calidad predeterminada (SD/HD).
- Mostrar diálogo Guardar como.
- Historial local: desactivado por defecto, solo si se implementa con consentimiento.

### Pruebas obligatorias

- Cargar panel sin pestaña compatible.
- Cargar con página detectada.
- Estado loading, ready, no descargable, error.
- Botón disabled hasta inspección válida.
- Keyboard-only.
- UI no contiene datos HTML inyectados de la API.
- Vistas responsive (ancho 320px como mínimo).

### Puerta de salida

- [ ] Panel Chromium renderiza correctamente.
- [ ] Firefox sidebar usa la interfaz compartida.
- [ ] Popup actúa como lanzador/contexto rápido.
- [ ] Opciones se persisten correctamente.
- [ ] Estados de UI completos.
- [ ] Accesibilidad y responsive verificados.
- [ ] Tests verdes.

---

## FASE 6 — Descargas, metadatos y progreso

### Propósito

Conectar la interfaz al backend para inspección, preview y generación real de archivos. Esta fase implementa el flujo completo del producto.

### Alcance de archivos

**Crear:**

- `extension/src/core/download-manager.js`
- `extension/src/core/filename.js`
- `extension/src/core/progress-manager.js`
- `extension/tests/download-manager.test.js`
- `extension/tests/filename.test.js`
- `extension/tests/progress-manager.test.js`

**Editar:**

- `extension/src/ui/panel/panel.js`
- `extension/src/ui/panel/panel.html`
- `extension/src/ui/panel/panel.css`
- `extension/src/ui/sidebar/sidebar.js`
- `extension/src/ui/popup/popup.js`
- `extension/src/core/api-client.js` solo si las pruebas revelan que hace falta exponer metadatos de descarga.
- `extension/docs/API_CONTRACTS.md`.
- `extension/docs/IMPLEMENTATION_LOG.md`.

**Prohibido:**

- Cambiar la generación del servidor para hacerla “más fácil” para la extensión.
- Hacer POST de descarga automáticamente al detectar una URL.
- Llamar a `/api/jobs` como alternativa en Vercel.
- Repetir un POST costoso automáticamente tras `429`, `5xx` o timeout.

### Payload SlideShare

```js
export function buildSlideShareDownloadPayload({
  url,
  format,
  quality,
  inspection,
  progressId
}) {
  if (!url || !inspection || inspection.source !== 'slideshare') {
    throw new Error('slideshare_inspection_required');
  }

  const allowed = new Set(['pdf', 'pptx', 'ppsx', 'potx', 'docx', 'txt', 'md']);
  if (!allowed.has(format)) throw new Error('unsupported_format');
  if (!['sd', 'hd'].includes(quality)) throw new Error('unsupported_quality');

  return {
    url,
    format,
    quality,
    title: inspection.title,
    imageUrls: inspection.previewImages,
    ...(progressId ? { progressId } : {})
  };
}
```

### Payload Scribd

```js
export function buildScribdDownloadPayload({ url, format, quality, inspection }) {
  if (!url || !inspection || inspection.source !== 'scribd') {
    throw new Error('scribd_inspection_required');
  }
  if (inspection.downloadable !== true) throw new Error('document_not_downloadable');
  if (!Number.isInteger(inspection.pageCount) || inspection.pageCount < 1) {
    throw new Error('invalid_page_count');
  }
  if (inspection.maxPages && inspection.pageCount > inspection.maxPages) {
    throw new Error('page_limit_exceeded');
  }
  const allowed = new Set(['pdf', 'pptx', 'ppsx', 'potx', 'docx']);
  if (!allowed.has(format)) throw new Error('unsupported_format');
  if (!['sd', 'hd'].includes(quality)) throw new Error('unsupported_quality');
  return { url, format, quality };
}
```

### Generación de progressId

```js
export function createProgressId(cryptoApi = globalThis.crypto) {
  if (!cryptoApi?.randomUUID) {
    throw new Error('secure_random_uuid_unavailable');
  }
  return cryptoApi.randomUUID();
}
```

No utilizar `Math.random()` para identificadores de operación.

### Filename seguro

`filename.js` debe:

- Obtener nombre preferentemente de `X-Download-File-Name`.
- Fallback a `Content-Disposition`.
- Fallback final a título del documento + extensión.
- Aplicar `decodeURIComponent` de manera protegida.
- Eliminar separadores, `..`, controles, caracteres reservados de Windows y rutas absolutas.
- No aceptar ruta del servidor para escribir fuera de Descargas.
- Usar una carpeta relativa tipo `SlideDownloader/<nombre>.<ext>` solo si el navegador admite paths en `downloads.download`.

Referencia:

```js
export function sanitizeFilename(rawName, extension) {
  const ext = String(extension || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const base = String(rawName || 'presentacion')
    .replace(/\.[a-z0-9]{1,8}$/i, '')
    .normalize('NFKC')
    .replace(/[\\/:*?"<>|\u0000-\u001F]/g, '_')
    .replace(/\.\./g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
  return `${base || 'presentacion'}.${ext || 'bin'}`;
}
```

### Descarga con Blob y API nativa

```js
export async function saveResponseAsDownload(response, {
  browserApi,
  preferredFilename,
  saveAs = false,
  onState = () => {}
}) {
  if (!response.ok) throw new Error(`download_http_${response.status}`);

  const contentType = response.headers.get('content-type') || '';
  if (/application\/json/i.test(contentType)) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || 'server_did_not_return_file');
  }

  const encodedName = response.headers.get('X-Download-File-Name');
  const dispositionName = readDispositionFilename(
    response.headers.get('Content-Disposition') || ''
  );
  const fallbackName = preferredFilename || 'presentacion.bin';
  const decodedName = decodeHeader(encodedName) || dispositionName || fallbackName;
  const extension = getExtension(decodedName);
  const filename = sanitizeFilename(decodedName, extension);

  const blob = await response.blob();
  if (!blob.size) throw new Error('empty_download');

  const objectUrl = URL.createObjectURL(blob);
  try {
    if (browserApi.downloads?.download) {
      const downloadId = await browserApi.downloads.download({
        url: objectUrl,
        filename: `SlideDownloader/${filename}`,
        conflictAction: 'uniquify',
        saveAs
      });
      onState({ status: 'saving', downloadId, filename, size: blob.size });
      return { downloadId, filename, size: blob.size, objectUrl };
    }

    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    link.rel = 'noopener';
    document.body.append(link);
    link.click();
    link.remove();
    onState({ status: 'saving', filename, size: blob.size, fallback: true });
    return { downloadId: null, filename, size: blob.size, objectUrl };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

function decodeHeader(value) {
  if (!value) return '';
  try { return decodeURIComponent(value); }
  catch { return value; }
}

function readDispositionFilename(value) {
  const utf8 = value.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8) return decodeHeader(utf8[1]);
  const plain = value.match(/filename="?([^";]+)"?/i);
  return plain ? plain[1] : '';
}

function getExtension(value) {
  const match = String(value || '').match(/\.([a-z0-9]{1,8})$/i);
  return match ? match[1].toLowerCase() : 'bin';
}
```

El código final debe controlar `URL.revokeObjectURL` tras `downloads.onChanged` cuando el API esté disponible. No revocar antes de que el navegador haya terminado de consumir el Blob. Si el panel se cierra durante la descarga, documentar y probar la supervivencia del object URL; si el navegador invalida el URL al cerrar el documento, mover la operación de guardado a una página persistente de extensión (no duplicar el Blob por mensajes).

### Importante: CORS y lectura de cabeceras

Las llamadas `fetch` se hacen desde una página de extensión con host permission de `https://slide-downloader.vercel.app/*`. El content script solo envía contexto. Comprobar que se pueden leer `X-Download-*` y `Content-Disposition` en Chrome y Firefox. Si algún motor exige `Access-Control-Expose-Headers`, la corrección backend debe limitarse a los orígenes y cabeceras estrictamente necesarios y estar cubierta por pruebas. Nunca usar `Access-Control-Allow-Origin: *` por conveniencia.

### Progreso de generación y transferencia

- Crear `progressId` para SlideShare.
- Iniciar UI `generating`.
- Polling a `/api/progress/:id` a 2 segundos máximo, con manejo de `404` como “progreso no disponible”.
- No mantener intervalos sin límite; cancelarlos al terminar la generación o cerrar la UI.
- Cuando el Blob se entrega a downloads API, usar `downloads.onChanged` para reflejar `in_progress`, `complete` o `interrupted`.
- En Scribd no existe contrato equivalente de progreso de generación; mostrar spinner indeterminado hasta que la respuesta esté lista.
- Un timeout de interfaz no debe afirmar que el servidor canceló la generación.

### Pruebas obligatorias

- Body correcto para SlideShare/Scribd.
- Rechazo si Scribd no permite descargar.
- Rechazo por formato no admitido.
- Cabecera con acentos y caracteres reservados.
- Content-Disposition fallback.
- Error JSON del backend.
- Error 429 y `retryAfter`.
- Blob vacío.
- Descarga cancelada/interrumpida.
- Object URL liberado una sola vez y después del evento correcto.
- Fallback anchor cuando `downloads` no existe.
- Muestra estado indeterminado si progress endpoint devuelve 404.
- No hay reintento automático de POST.

### Pruebas manuales obligatorias

Usar documentos públicos permitidos y pequeños para evitar gasto innecesario:

1. SlideShare → PPTX.
2. SlideShare → PDF.
3. SlideShare → DOCX.
4. SlideShare → TXT o MD.
5. Scribd descargable → PDF.
6. Scribd descargable → PPTX.
7. Scribd no descargable → botón deshabilitado/aviso.
8. Documento sobre límite → aviso correcto.
9. Error 429 → explicación legible y no hay reintento automático.

### Puerta de salida

- [ ] Descarga real SlideShare funcional.
- [ ] Descarga real Scribd funcional.
- [ ] Nombre correcto y extensión correcta.
- [ ] Errores no generan archivos con contenido JSON renombrado.
- [ ] No se usa `/api/jobs`.
- [ ] Progress degrade gracefully.
- [ ] Uso de memoria aceptable en documentos dentro de los límites.
- [ ] Pruebas automáticas y manuales verdes.

---

## FASE 7 — Página oficial `/extension` y promoción en la web

### Propósito

Promocionar la extensión desde la web actual y ofrecer una página oficial donde el usuario seleccione navegador, vea instrucciones y llegue a la tienda o descarga correcta.

### Alcance de archivos

**Crear:**

- `public/extension.html`
- `public/extension-page.css`
- `public/extension-page.js`
- `public/extension-links.json`
- `public/extension-promo.css`

**Editar:**

- `public/index.html` (añadir promoción clara y enlace a `/extension`, sin modificar el formulario de descarga).
- `server/app.js` (registrar GET `/extension` antes del fallback 404, igual que otras páginas estáticas).
- `extension/docs/IMPLEMENTATION_LOG.md`.

**Prohibido:**

- Cambiar el generador o los endpoints de descarga.
- Reescribir `public/style.css` entero.
- Cambiar el diseño global de la web.
- Inventar enlaces de tiendas o identificadores de publicaciones.
- Mostrar un botón de instalación activo si la extensión todavía no está publicada.

### Ruta Express

Añadir junto a las rutas de páginas estáticas existentes:

```js
app.get('/extension', (req, res) => {
  res.set('Cache-Control', 'no-cache, must-revalidate');
  res.sendFile(path.join(publicDir, 'extension.html'));
});
```

Verificar que no interfiere con `express.static`, `/api/*` ni rutas actuales.

### Configuración de enlaces

`extension-links.json`:

```json
{
  "version": 1,
  "status": "prelaunch",
  "stores": {
    "chrome": null,
    "firefox": null,
    "edge": null,
    "opera": null,
    "safari": null
  },
  "releases": {
    "chromium": null,
    "firefoxSigned": null,
    "source": "https://github.com/ricker72/slidedownloader"
  },
  "compatibility": {
    "chrome": "planned",
    "brave": "planned",
    "edge": "planned",
    "opera": "planned",
    "vivaldi": "planned",
    "firefox": "planned",
    "safari": "planned"
  }
}
```

Valores `null` deben producir botones desactivados con texto “Próximamente”, no anchors vacíos ni `href="#"`.

### Selector de navegador

La página puede detectar navegador como ayuda, pero siempre debe ofrecer selección manual. La detección por `userAgent` no es confiable por sí sola (Brave y navegadores centrados en privacidad pueden alterar datos de identificación).

Reglas:

- Chrome → Chrome Web Store, cuando exista URL confirmada.
- Brave → Chrome Web Store, con instrucciones específicas para Brave.
- Edge → Edge Add-ons, cuando esté publicada; Chrome Web Store como opción alternativa solo si la publicación y las políticas lo permiten.
- Opera → Opera Add-ons cuando se publique; alternativamente instalación Chromium con instrucciones explícitas.
- Vivaldi → ruta Chromium compatible, sujeta a pruebas y a la política del navegador.
- Firefox → Mozilla Add-ons/XPI firmado.
- Safari → App Store/instalación de Safari Web Extension después del lanzamiento.

### Contenido de la landing

1. Hero: “Descarga presentaciones directamente desde tu navegador”.
2. Beneficios: detección, formatos, preview, descarga directa.
3. Navegadores compatibles con estados “Disponible”, “En pruebas” y “Próximamente”.
4. Selector de navegador.
5. Enlace a instalación oficial.
6. Instrucciones manuales solo para desarrolladores.
7. Capturas reales de la extensión (no mockups que se presenten como producto terminado).
8. Preguntas frecuentes.
9. Política de privacidad de la extensión.
10. Enlace al repositorio y changelog.

### Promoción en home

Insertar una tarjeta o sección promocional que enlace a `/extension`. No bloquear el formulario principal ni interrumpir el flujo de descarga web. El CTA debe decir claramente que instala una extensión cuando el producto esté publicado.

### Detección de navegador

`extension-page.js` debe manejar fallos de detección y no autoabrir tiendas. El usuario siempre confirma el navegador/tienda.

### Pruebas obligatorias

- GET `/extension` devuelve 200 y HTML correcto.
- Los assets CSS/JS/JSON responden 200.
- Navegación desde home hacia `/extension`.
- selector manual funciona aunque userAgent sea desconocido.
- Enlaces `null` se deshabilitan y nunca navegan a `#`.
- Links externos usan `rel="noopener noreferrer"`.
- La landing no modifica ni interfiere con el formulario principal.
- Accesibilidad básica, responsive y SEO.

### Puerta de salida

- [ ] `/extension` sirve página válida.
- [ ] Home promociona sin romper flujo.
- [ ] Navegadores y estados son explícitos.
- [ ] No hay tiendas ni releases inventados.
- [ ] Página accesible y responsive.
- [ ] Pruebas de ruta y frontend verdes.
- [ ] Todas las suites raíz siguen verdes.

---

## FASE 8 — Seguridad, pruebas integrales y CI

### Propósito

Garantizar que build, manifiestos, core, detección, UI y descargas están cubiertos y que cada Pull Request impide regresiones.

### Alcance de archivos

**Crear:**

- `.github/workflows/extension.yml`
- `extension/tests/integration/api-local.test.js`
- `extension/tests/integration/manifest-load.test.js`
- `extension/docs/SECURITY_REVIEW.md`
- `extension/docs/PRIVACY_DATA_MAP.md`

**Editar:**

- `extension/package.json` (scripts de integración y audit).
- `extension/scripts/validate-manifests.mjs`.
- `extension/docs/IMPLEMENTATION_LOG.md`.
- `.github/workflows/tests.yml` solo si se necesita enlazar el workflow nuevo; preferir workflow independiente para no cambiar el pipeline existente.

**Prohibido:**

- Quitar jobs o matrices existentes.
- Permitir fallos con `continue-on-error`.
- Desactivar auditorías por vulnerabilidades sin dejar análisis y excepción documentada.
- Subir secretos de las tiendas al repositorio.

### Integración local con API falsa

Crear un servidor HTTP local de prueba, con respuestas deterministas para:

- `POST /api/inspect`.
- `POST /api/download`.
- `GET /api/scribd/inspect`.
- `GET /api/scribd/preview`.
- `POST /api/scribd/download`.
- `GET /api/progress/:id`.

Las pruebas deben validar la estructura de JSON, cabeceras y contenido binario. No usar URLs de documentos reales ni scraping en pruebas de CI.

### Test end-to-end con fixtures

Usar un PDF/PNG pequeño de test y un body binario determinista. Verificar:

1. URL detectada localmente.
2. Mensaje llega al background.
3. UI pide inspección tras acción de usuario.
4. API devuelve metadata.
5. La UI habilita formato correcto.
6. POST descarga devuelve binario.
7. El nombre se sanitiza.
8. La descarga se crea una vez.
9. Estado final se actualiza.
10. Error del backend se muestra como error y no se guarda como archivo.

### CI propuesto

`.github/workflows/extension.yml`:

```yaml
name: Browser Extension

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  extension:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: npm
          cache-dependency-path: extension/package-lock.json

      - name: Install extension dependencies
        run: npm --prefix extension ci

      - name: Validate manifests
        run: npm --prefix extension run validate:manifests

      - name: Run extension tests
        run: npm --prefix extension test

      - name: Build all browser targets
        run: npm --prefix extension run build:all

      - name: Package extension builds
        run: npm --prefix extension run package:all

      - name: Check whitespace
        run: git diff --check
```

La IA debe verificar que los scripts existen antes de añadirlos al workflow. Si es necesario añadir `npm audit` o revisión de dependencias, configurar severidad y false positives con criterio; no utilizar `|| true` para esconder fallos.

### Matriz de seguridad

- Validar URL y hostname antes de cualquier petición.
- Host permissions limitados a Vercel, SlideShare y Scribd.
- Ningún `<all_urls>`.
- No leer cookies, passwords, history ni localStorage de los sitios.
- No guardar contenido completo de documentos.
- No insertar HTML remoto.
- No ejecutar código remoto ni `eval`.
- No enviar URL/documento antes de acción explícita.
- Limpiar object URLs, listeners, observers y timers.
- Manejar rate limit 429 y límites de Vercel.
- No registrar query strings completas con datos sensibles.
- Política de privacidad precisa.
- Describir claramente la única finalidad de la extensión.

### Pruebas de regresión raíz

Tras cualquier modificación del sitio o backend, ejecutar:

```bash
npm ci
npm run typecheck
node --check server/app.js
node --check public/app.js
git diff --check
npm test
```

Y extensión:

```bash
npm --prefix extension ci
npm --prefix extension run validate:manifests
npm --prefix extension test
npm --prefix extension run build:all
```

### Puerta de salida

- [ ] Tests unitarios e integración verdes.
- [ ] Build de ambos navegadores verde.
- [ ] CI ejecuta la extensión en PR y push a main.
- [ ] No se permiten skips ni fallos tolerados.
- [ ] Security review completada.
- [ ] Data map/privacidad documentados.
- [ ] Tests raíz siguen verdes.

---

## FASE 9 — Compatibilidad real, firma y distribución Chromium/Firefox

### Propósito

Validar los paquetes en navegadores reales y preparar los artefactos y metadatos para su presentación a las tiendas. No publicar enlaces en el sitio hasta tener aprobación y URL de tienda confirmadas.

### Alcance de archivos

**Crear:**

- `extension/docs/BROWSER_SUPPORT.md`
- `extension/docs/STORE_RELEASE_CHECKLIST.md`
- Capturas y recursos oficiales de listing dentro de `extension/store-assets/`.

**Editar:**

- Manifiestos solo por hallazgos concretos de compatibilidad.
- `extension/scripts/package-release.mjs`.
- `extension/README.md`.
- `extension/docs/IMPLEMENTATION_LOG.md`.

**Prohibido:**

- Declarar compatible un navegador sin pruebas.
- Publicar un paquete sin revisar permisos y política de privacidad.
- Guardar certificados, tokens AMO o credenciales de tiendas en Git.
- Cambiar el backend para resolver una limitación exclusiva de UI sin pruebas.

### Matriz de pruebas manuales

| Caso | Chrome | Brave | Edge | Opera | Vivaldi | Firefox |
|---|---|---|---|---|---|---|
| Instalación limpia | Obligatoria | Obligatoria | Obligatoria | Obligatoria | Obligatoria | Obligatoria |
| Icono/popup | Obligatoria | Obligatoria | Obligatoria | Obligatoria | Obligatoria | Obligatoria |
| Panel/sidebar | Side Panel | Side Panel | Side Panel | Verificar | Verificar | Sidebar |
| SlideShare detect | Obligatoria | Obligatoria | Obligatoria | Obligatoria | Obligatoria | Obligatoria |
| Scribd detect | Obligatoria | Obligatoria | Obligatoria | Obligatoria | Obligatoria | Obligatoria |
| Inspección API | Obligatoria | Obligatoria | Obligatoria | Obligatoria | Obligatoria | Obligatoria |
| Vista previa | Obligatoria | Obligatoria | Obligatoria | Obligatoria | Obligatoria | Obligatoria |
| Descarga PDF | Obligatoria | Obligatoria | Obligatoria | Obligatoria | Obligatoria | Obligatoria |
| Descarga PPTX | Obligatoria | Obligatoria | Obligatoria | Obligatoria | Obligatoria | Obligatoria |
| Error 429 | Obligatoria | Obligatoria | Obligatoria | Obligatoria | Obligatoria | Obligatoria |
| Cerrar/reabrir panel | Obligatoria | Obligatoria | Obligatoria | Obligatoria | Obligatoria | Obligatoria |
| Actualizar extensión | Obligatoria | Obligatoria | Obligatoria | Obligatoria | Obligatoria | Obligatoria |

Registrar versión exacta del navegador y sistema operativo. “Chromium compatible” no basta para certificar Opera/Vivaldi; probar sus builds.

### Reglas de publicación

- Chrome Web Store: paquete Chromium ZIP validado por el portal.
- Firefox Add-ons: subir XPI/ZIP según flujo AMO y dejar que Mozilla firme la versión para distribución pública. No distribuir XPI sin firma como instalación normal.
- Brave: instalar desde Chrome Web Store si se confirma compatibilidad y política de tienda; documentar posible flujo de usuario.
- Edge: preferir Edge Add-ons para distribución oficial, aunque exista compatibilidad técnica Chromium.
- Opera: preferir Opera Add-ons.
- Vivaldi: documentar su flujo compatible y cualquier limitación de instalación.

### Recursos para tiendas

- Nombre, descripción breve y completa.
- Iconos y screenshots reales.
- Categoría y palabras clave.
- Justificación de cada permiso.
- Política de privacidad pública.
- Declaraciones de manejo de datos.
- Sitio de soporte.
- URL del repositorio.
- Changelog y versión.

### Puerta de salida

- [ ] Chrome instalación y flujo completo verificados.
- [ ] Firefox instalación y flujo completo verificados.
- [ ] Brave y Edge probados.
- [ ] Opera/Vivaldi marcados según resultado real.
- [ ] Paquetes reproducibles y versionados.
- [ ] Privacidad y permisos listos para tienda.
- [ ] No hay enlaces de tienda falsos ni placeholders presentados como activos.

La aprobación de una tienda es un proceso externo: hasta entonces el estado es `SUBMITTED` o `IN_REVIEW`, nunca `PUBLISHED`.

---

## FASE 10 — Safari y navegadores adicionales

### Propósito

Evaluar Safari como Web Extension empaquetada para Apple. No intentar meter `downloads`, `sidePanel` o APIs Chromium no soportadas en el paquete Safari.

### Alcance de archivos

**Crear:**

- `extension/safari/README.md`
- `extension/safari/manifest-overrides.json`
- Proyecto Xcode/target Safari generado en entorno macOS.
- Adaptador específico de descarga Safari si `browser.downloads` no está soportado.

**Editar:**

- `extension/src/core/browser-api.js` únicamente para agregar las capacidades Safari detectadas.
- `extension/scripts/build.mjs` solo si se incorpora el empaquetado Safari verificado.
- `public/extension-links.json` solo cuando haya URL de App Store oficial.
- `public/extension-page.js` para mostrar Safari como disponible después de publicación.
- `extension/docs/BROWSER_SUPPORT.md`.

**Prohibido:**

- Declarar Safari disponible solo porque el código fuente compartido compila.
- Afirmar que una ZIP Chromium se instala en Safari.
- Desactivar funciones sin mostrar fallback o limitación.

### Estrategia

1. Ejecutar el empaquetador oficial `safari-web-extension-packager` en Mac.
2. Revisar cada warning del manifiesto.
3. Crear target de Safari Web Extension con los assets compartidos.
4. Implementar fallback de descarga basado en Blob y enlace temporal si `downloads` API no está disponible.
5. Probar Safari macOS y las versiones de iOS/iPadOS que se declaren compatibles (si se decide lanzar esas plataformas).
6. Firma, revisión y distribución mediante App Store según el flujo de Apple.

Safari debe quedar como producto compatible únicamente después de pasar instalación, detección, inspección, descarga y actualización. Si una función está ausente, no se debe etiquetar como compatible sin advertencia.

### Puerta de salida

- [ ] Proyecto Safari empaquetado.
- [ ] Warnings de manifest revisados.
- [ ] Fallback de descarga probado.
- [ ] Pruebas macOS ejecutadas.
- [ ] Distribución App Store completada o estado de revisión registrado.
- [ ] Landing actualizada solamente con URL real.

---

# 6. Criterios globales de aceptación

La extensión 1.0 solo se considera lista cuando cumple todos los puntos siguientes.

## Funcionalidad

- [ ] Detecta correctamente URLs públicas compatibles de SlideShare.
- [ ] Detecta correctamente URLs públicas compatibles de Scribd.
- [ ] No inspecciona automáticamente al detectar; espera acción del usuario.
- [ ] Presenta título, número de diapositivas/páginas, autor u otros metadatos disponibles.
- [ ] Presenta preview cuando la API devuelve imágenes.
- [ ] Solo ofrece formatos compatibles con el servicio y documento.
- [ ] Respeta SD/HD únicamente donde el backend lo admite.
- [ ] Descarga PDF/PPTX/DOCX y los demás formatos declarados por el backend.
- [ ] Respeta los permisos de descarga de Scribd.
- [ ] Gestiona 400/403/404/413/422/429/5xx.
- [ ] No convierte errores JSON en archivos de descarga.
- [ ] Muestra resultados y progreso con fallback cuando el endpoint de progreso no esté disponible.

## Arquitectura

- [ ] Backend sigue siendo único.
- [ ] Web y extensión usan los contratos actuales.
- [ ] Core compartido no contiene código específico de UI.
- [ ] Adaptadores de navegador son pequeños y testeados.
- [ ] No hay dependencias remotas en runtime.
- [ ] No hay permisos excesivos.

## Sitio web

- [ ] Home promociona la extensión.
- [ ] `/extension` existe y funciona.
- [ ] Selector de navegador funciona manualmente.
- [ ] Estados de disponibilidad reflejan publicaciones reales.
- [ ] Botones pendientes no conducen a enlaces vacíos.

## Calidad

- [ ] Test suite raíz verde.
- [ ] Test suite de extensión verde.
- [ ] Manifiestos validados.
- [ ] Builds Chromium y Firefox reproducibles.
- [ ] Matriz manual completada.
- [ ] Seguridad y privacidad revisadas.
- [ ] CI bloquea Pull Requests con fallos.
- [ ] No quedan warnings desconocidos de build ni errores de consola relevantes.

---

# 7. Política de pruebas y corrección de fallos

## 7.1 No existe “pasar parcialmente”

Si `npm test` falla, la fase no está completada. Si `npm run build:all` falla, la fase no está completada. Si un navegador no puede instalar el paquete, la compatibilidad con ese navegador no está completada.

No es válido:

- Ejecutar solo la prueba que acaba de añadirse y omitir la suite completa.
- Ignorar tests flaky sin reproducirlos y corregir su causa.
- Cambiar el umbral de seguridad a uno más laxo para pasar CI.
- Marcar compatibilidad basada únicamente en el motor Chromium.
- Simular instalación/publicación de tienda y presentarla como real.

## 7.2 Ciclo de corrección obligatorio

Para cada fallo:

1. Reproducir el fallo con el mismo comando.
2. Guardar el mensaje/error completo en el registro de la fase.
3. Identificar la causa raíz.
4. Corregir el código dentro del alcance permitido.
5. Añadir o reforzar una prueba de regresión.
6. Ejecutar primero la prueba afectada.
7. Ejecutar la suite completa de extensión.
8. Ejecutar las suites raíz cuando exista riesgo de regresión.
9. Ejecutar build de Chromium y Firefox.
10. Volver a verificar la puerta de salida.

## 7.3 Comandos mínimos de verificación final

Desde la raíz del repositorio:

```bash
npm ci
npm run typecheck
node --check server/app.js
node --check public/app.js
git diff --check
npm test
npm run extension:install
npm run extension:validate
npm run extension:test
npm run extension:build
```

Si los wrappers de raíz aún no existen, utilizar los comandos equivalentes:

```bash
npm --prefix extension ci
npm --prefix extension run validate:manifests
npm --prefix extension test
npm --prefix extension run build:all
npm --prefix extension run package:all
```

Para un cambio que no afecte backend/frontend, las pruebas raíces igualmente deben ejecutarse al cerrar cada fase mayor y en la verificación final. Si un entorno CI no dispone de un navegador de tienda, completar pruebas automáticas disponibles y documentar las pruebas manuales pendientes como bloqueo explícito.

## 7.4 Artefactos de evidencia

La IA debe conservar:

- Logs de `npm test`.
- Logs de test de extensión.
- Resultado de validación de manifiestos.
- Listado de archivos compilados.
- Hashes SHA-256 de ZIP/XPI entregados.
- Versión del navegador probado.
- Capturas de instalación, inspección, selección de formato y descarga.
- Resultado de GitHub Actions.

No incluir URL privada, cookies, tokens ni datos personales en estos logs.

---

# 8. Control de cambios y commits recomendados

Cada fase debe terminar con un commit separado cuando el flujo Git y las autorizaciones del usuario lo permitan. Si no se permite hacer commit, dejar los cambios agrupados por fase y documentar el estado.

Mensajes sugeridos:

```text
chore(extension): scaffold cross-browser extension build
feat(extension): add SlideDownloader API client and contracts
feat(extension): detect SlideShare and Scribd pages
feat(extension): add browser background adapters
feat(extension): add panel popup and Firefox sidebar
feat(extension): implement document download flow
feat(web): add browser extension landing and homepage promo
test(extension): add integration security and CI coverage
build(extension): prepare Chromium and Firefox release artifacts
feat(extension): add Safari WebExtension packaging
```

No incluir archivos de `dist/` en commits normales salvo que el proceso de publicación del repositorio lo requiera explícitamente. Los paquetes de release deben generarse en CI o GitHub Release.

---

# 9. Riesgos técnicos y mitigaciones

| Riesgo | Impacto | Mitigación requerida |
|---|---|---|
| Diferencias MV3 Chromium/Firefox | Alto | Manifiestos separados y background compatible con service worker/event page |
| API Side Panel no disponible | Medio | Sidebar Firefox y popup/pestaña fallback |
| Vercel no comparte memoria entre invocaciones | Alto | Progreso best-effort; no depender de `/api/jobs` |
| Respuesta binaria grande | Alto | Blob con medición de memoria y limpieza de object URL |
| CORS/host permissions | Alto | Fetch desde páginas privilegiadas con permisos limitados y pruebas reales |
| Descarga no permitida en Scribd | Alto | Deshabilitar según `downloadable`; respetar respuesta del servidor |
| Sitio cambia sus rutas | Medio | Reglas de URL aisladas y tests de clasificación |
| Navegación SPA | Medio | Observer con listeners y MutationObserver acotado |
| Publicación de tienda rechazada | Medio | Validar políticas, permisos, privacidad y listing antes de enviar |
| Safari carece de APIs Chromium | Alto | Empaquetado/adaptador separado y fallback de descarga |
| Extensión cerrada durante descarga | Medio | Probar lifecycle del panel/Blob y, si hace falta, página auxiliar persistente |

---

# 10. Entregables finales

Al completar el plan, el repositorio debe contener:

1. `extension/` con core compartido, adaptadores, interfaces, manifiestos, build scripts y tests.
2. Paquete Chromium reproducible.
3. Paquete Firefox reproducible y compatible con revisión/firma AMO.
4. Página pública `/extension`.
5. Promoción desde la página principal.
6. Configuración de enlaces de tiendas con estados reales.
7. Workflow GitHub Actions para extensión.
8. Documentación de API, navegadores, privacidad y publicación.
9. Evidencia de pruebas unitarias, integración y navegadores reales.
10. Si se completa la fase Safari, proyecto Xcode/target empaquetado y su distribución correspondiente.

## Definición de terminado

El proyecto no se declara terminado cuando se crea el directorio `extension/`, cuando aparecen botones en la web o cuando compila el manifiesto. Se declara terminado cuando los criterios globales de aceptación estén verificados, las pruebas estén verdes, los navegadores estén validados y las tiendas/enlaces reflejen el estado real de publicación.

---

# 11. Fuentes técnicas oficiales

Las APIs y políticas de las tiendas pueden cambiar. Antes de cada publicación, volver a revisar estas páginas oficiales y registrar la fecha de revisión en `BROWSER_SUPPORT.md` y `STORE_RELEASE_CHECKLIST.md`.

## Chromium / Chrome

- Manifest V3 y permisos de host: https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions
- Seguridad y permisos mínimos: https://developer.chrome.com/docs/extensions/develop/security-privacy/stay-secure
- Side Panel API (Chrome 114+): https://developer.chrome.com/docs/extensions/reference/api/sidePanel
- Downloads API: https://developer.chrome.com/docs/extensions/reference/api/downloads
- Políticas Chrome Web Store: https://developer.chrome.com/docs/webstore/program-policies/policies
- Limited Use: https://developer.chrome.com/docs/webstore/program-policies/limited-use

## WebExtensions / Firefox

- Manifest WebExtensions: https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json
- Background scripts y diferencias MV3: https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/background
- Sidebars: https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/user_interface/Sidebars
- `sidebar_action`: https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/sidebar_action
- `downloads.download()` (incluye POST y body): https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/downloads/download
- Políticas AMO: https://extensionworkshop.com/documentation/publish/add-on-policies/

## Safari / Apple

- Crear Safari Web Extension: https://developer.apple.com/documentation/safariservices/creating-a-safari-web-extension
- Convertir/empaquetar Safari Web Extension: https://developer.apple.com/documentation/safariservices/packaging-a-web-extension-for-safari
- Compatibilidad y distribución: https://developer.apple.com/documentation/safariservices/safari-web-extensions

**Última verificación de referencias para este plan:** 11 de diciembre de 2026.  
**Nota:** compatibilidad, políticas y requisitos de tiendas deben reconfirmarse inmediatamente antes de publicar.
