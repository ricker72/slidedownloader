# SlideDownloader — Safari Web Extension

**Estado:** En evaluación (requiere macOS para empaquetado y pruebas)
**Versión objetivo:** 0.1.0
**Versión mínima de Safari:** 16.0 (macOS 13 Ventura / iOS 16)

---

## 1. Visión general

Esta carpeta contiene la configuración específica para empaquetar SlideDownloader como **Safari Web Extension** usando el empaquetador oficial de Apple (`safari-web-extension-packager`).

La extensión comparte **100% del código core** (`src/core/*`, `src/detection/*`, `src/ui/panel/*`) con los targets Chromium y Firefox. Solo el manifiesto y el empaquetado difieren.

---

## 2. Diferencias clave vs Chromium/Firefox

| Aspecto | Chromium | Firefox | Safari Web Extension |
|---|---|---|---|
| **Background** | Service Worker (`service_worker`) | Event Page (`background.scripts`) | Event Page (`background.scripts`) |
| **UI lateral** | `side_panel` (Side Panel API) | `sidebar_action` | `sidebar_action` (funciona igual que Firefox) |
| **API `downloads`** | ✅ Disponible | ✅ Disponible | ⚠️ **Limitada/Parcial** (ver sección 4) |
| **Empaquetado** | ZIP + CRX | XPI (firmado por AMO) | `.app` (Xcode) / `.safariextz` (legacy) |
| **Distribución** | Chrome Web Store | Firefox Add-ons (AMO) | **App Store (macOS/iOS)** |
| **Firma** | Automática (CWS) | Automática (AMO) | **Certificado Apple Developer** |
| **Mínima versión** | Chrome 114+ | Firefox 121+ | Safari 16+ (macOS 13 / iOS 16) |

---

## 3. Requisitos previos

- **macOS 13 Ventura+** (para Xcode 15+ y Safari 16+)
- **Xcode 15+** con *Safari Web Extension* template
- **Cuenta Apple Developer Program** ($99/año) para firma y distribución
- **Node.js 18+** y npm (para build del código compartido)
- Código fuente de la extensión (carpeta `extension/` del repo)

---

## 4. Limitación conocida: API `downloads`

Safari Web Extensions **no soportan completamente** la API `browser.downloads` (o `chrome.downloads`). Según la documentación de Apple y reportes de desarrolladores:

- `browser.downloads.download()` **no está disponible** en Safari 16-17.
- Safari 18+ (macOS 15 / iOS 18) añade soporte parcial pero con restricciones.

### Fallback implementado

El core de descarga (`src/core/download-manager.js`) ya incluye un **fallback basado en ancla `<a download>`** que se activa cuando `browser.downloads` no está disponible:

```javascript
// En saveResponseAsDownload():
const downloadsApi = browserApi?.downloads;
if (typeof downloadsApi?.download === 'function') {
  // Usa chrome.downloads.download() + onChanged listener
} else {
  // Fallback: crea <a href="blob:..."> + click() programático
  const link = documentLike.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.rel = 'noopener';
  documentLike.body?.append?.(link);
  link.click();
  link.remove?.();
  // Revocación diferida (60s por defecto)
}
```

**Esto permite que la descarga funcione en Safari** usando el mismo flujo de Blob + Object URL, pero sin la integración nativa del gestor de descargas de Safari (no aparece en la barra de descargas, no hay pausa/reanudación nativa).

---

## 5. Proceso de empaquetado

### 5.1 Build del código compartido (en cualquier OS)

```bash
# Desde la raíz del repo
cd extension
npm ci
npm run build:all
# Genera dist/chromium/ y dist/firefox/ con el código compilado
```

### 5.2 Crear proyecto Xcode (solo macOS)

1. Abre Xcode 15+
2. **File > New > Project...**
3. Selecciona **Safari Web Extension** (bajo "Multiplatform" o "macOS")
4. Nombre: `SlideDownloader`
5. Bundle Identifier: `com.ricker72.slidedownloader` (o tu Team ID)
6. **Importante:** Marca "Include Extension in App" para distribución en App Store

### 5.3 Copiar assets compilados

```bash
# Desde la raíz del repo en macOS
cp -R extension/dist/chromium/* extension/safari/Extension/
# O usa el build de Firefox (mismo código core, distinto manifiesto)
cp -R extension/dist/firefox/* extension/safari/Extension/
```

### 5.4 Aplicar manifest-overrides.json

El archivo `manifest-overrides.json` en esta carpeta contiene el manifiesto base para Safari. Debes:

1. Abrir `Extension/manifest.json` generado por Xcode
2. Sobrescribir con el contenido de `manifest-overrides.json`
3. Ajustar `bundleIdentifier` y `teamIdentifier` según tu cuenta Apple Developer

### 5.5 Validar con safari-web-extension-packager

```bash
# Herramienta oficial de Apple (incluida en Xcode)
xcrun safari-web-extension-packager \
  --project-location ./SlideDownloader.xcodeproj \
  --output-dir ./build \
  --signing-identity "Developer ID Application: Tu Nombre (TEAM_ID)"
```

### 5.6 Revisar warnings

El packager emite warnings por:
- Permisos no soportados (ej. `sidePanel` → ignorar, Safari usa `sidebar_action`)
- APIs no disponibles (ej. `downloads` → documentado como limitación)
- Host permissions → deben ser específicas (ya lo son)

---

## 6. Pruebas requeridas (checklist)

| Prueba | Estado | Notas |
|---|---|---|
| Instalación limpia en Safari macOS | ⏳ Pendiente | Requiere macOS + Xcode |
| Instalación limpia en Safari iOS | ⏳ Pendiente | Requiere iOS 16+ + perfil de provisión |
| Icono + Popup en barra de herramientas | ⏳ Pendiente | |
| Sidebar (UI compartida) | ⏳ Pendiente | Debe renderizar panel.html |
| Detección SlideShare | ⏳ Pendiente | Content script + background |
| Detección Scribd | ⏳ Pendiente | |
| Inspección API (Vercel/local) | ⏳ Pendiente | Fetch con host_permissions |
| Vista previa (imágenes) | ⏳ Pendiente | Lazy loading, solo HTTPS |
| Descarga PDF (fallback ancla) | ⏳ Pendiente | Verificar Blob → Object URL → `<a download>` |
| Descarga PPTX (fallback ancla) | ⏳ Pendiente | |
| Error 429 (retryAfter) | ⏳ Pendiente | Sin reintento automático |
| Cerrar/reabrir sidebar | ⏳ Pendiente | Estado persistente |
| Actualización de extensión | ⏳ Pendiente | Via App Store |

---

## 7. Distribución en App Store

1. **Archive** en Xcode (Product > Archive)
2. **Distribute App** > **App Store Connect**
3. Subir a **App Store Connect**
4. Completar metadatos (nombre, descripción, capturas, privacidad, etc.)
5. Enviar para revisión (1-7 días)
6. **Estado:** `IN_REVIEW` → `APPROVED` → `READY_FOR_SALE`

**Importante:** Hasta que la revisión de Apple apruebe la app, el estado es `IN_REVIEW`, nunca `PUBLISHED`.

---

## 8. Actualizaciones post-lanzamiento

Al publicar en App Store:
1. Actualizar `public/extension-links.json` con `status: "published"` y URL real de App Store
2. Actualizar `public/extension-page.js` para mostrar botón activo de Safari
3. Actualizar `extension/docs/BROWSER_SUPPORT.md` con ✅ confirmado
4. Añadir badge de App Store en README y landing `/extension`

---

## 9. Archivos de referencia

- `extension/safari/manifest-overrides.json` — Manifiesto base para Safari
- `extension/src/core/browser-api.js` — Detección de capacidades Safari (`getUiCapabilities`)
- `extension/src/core/download-manager.js` — Fallback de descarga (ancla `<a download>`)
- `extension/docs/BROWSER_SUPPORT.md` — Matriz de compatibilidad (actualizar tras pruebas)
- `extension/docs/STORE_RELEASE_CHECKLIST.md` — Checklist App Store
- `public/extension-links.json` — Estado de enlaces a tiendas

---

## 10. Notas de implementación

### `browser-api.js` — `getUiCapabilities()`

Debe detectar Safari y reportar:
```javascript
{
  hasSidePanel: false,
  hasSidebarAction: true,  // Safari usa sidebar_action
  hasDownloadsApi: false,  // Fallback a ancla
  preferredUi: 'sidebar'
}
```

### `download-manager.js` — Fallback ya implementado

El código en `saveResponseAsDownload()` ya maneja el caso `downloadsApi.download !== 'function'` y usa el fallback de ancla. **No se requieren cambios en el core** para Safari, solo pruebas.

### Content Script

Funciona sin cambios (mismo `content.js` que Chromium/Firefox).

---

## 11. Limitaciones honestas documentadas

1. **Sin gestor de descargas nativo:** El fallback usa `<a download>` click programático. El archivo se guarda en la carpeta de descargas por defecto de Safari, pero no aparece en la barra de descargas de Safari ni permite pausa/reanudación.

2. **Sin Side Panel API:** Safari usa `sidebar_action` (barra lateral izquierda), igual que Firefox. La UI compartida (`bootstrapPanel`) ya soporta esto.

3. **Firma obligatoria:** No se puede instalar sin certificado Apple Developer ($99/año). No hay "modo desarrollador" sin certificado como en Chrome/Firefox.

4. **iOS/iPadOS:** Requiere provisión adicional y pruebas en dispositivo real. El mismo `.app` puede contener la extensión para iOS si se configura en Xcode.

5. **Actualizaciones:** Solo via App Store. No hay actualización automática en segundo plano como en Chrome/Firefox.

---

## 12. Próximos pasos

1. [ ] Configurar Mac con Xcode 15+ y cuenta Apple Developer
2. [ ] Ejecutar build compartido (`npm run build:all`)
3. [ ] Crear proyecto Xcode Safari Web Extension
4. [ ] Copiar assets, aplicar `manifest-overrides.json`
5. [ ] Validar con `safari-web-extension-packager`
6. [ ] Ejecutar checklist de pruebas (sección 6)
7. [ ] Subir a App Store Connect
8. [ ] Actualizar docs y landing tras aprobación