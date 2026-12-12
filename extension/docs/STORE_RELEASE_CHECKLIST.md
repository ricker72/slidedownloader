# SlideDownloader — Checklist de lanzamiento en tiendas

**Versión:** 0.1.0
**Fecha:** 2026-12-12
**Estado:** Preparado para envío (pendiente pruebas Opera/Vivaldi)

---

## 1. Paquetes generados (reproducibles)

| Target | Archivo | SHA-256 | Tamaño |
|---|---|---|---|
| Chromium | `slidedownloader-chromium-0.1.0.zip` | `761b363904d3ce152cd53b45b894307fb0d0fd1dd423cbc76e72079a7b3dd67c` | ~280 KB |
| Firefox | `slidedownloader-firefox-0.1.0.xpi` | `16496b65b97207faf74619e65b951d870ee1f5654e1d1b2ce272711c2ca38658` | ~285 KB |

**Verificación de reproducibilidad:** Dos ejecuciones consecutivas de `npm --prefix extension run package:all` producen hashes idénticos.

**Generación:** `npm --prefix extension run package:all` (usa `scripts/package-release.mjs` con fecha fija `1980-01-01`, orden estable, modo `0644`).

---

## 2. Chrome Web Store

### 2.1 Requisitos previos
- [x] Cuenta de desarrollador Chrome Web Store ($5 USD única)
- [x] Paquete ZIP Chromium validado localmente
- [x] Manifiesto MV3 válido (`validate:manifests` ✅)
- [x] Sin `<all_urls>`, `webRequest`, `cookies`, `history`, `tabs` (solo `query`/`create`)
- [x] `host_permissions` limitado a `https://slide-downloader.vercel.app/*`
- [x] CSP sin `'unsafe-eval'`
- [x] Iconos 16/32/48/128 px presentes

### 2.2 Información de listing

| Campo | Valor |
|---|---|
| **Nombre** | SlideDownloader |
| **Descripción breve** (≤ 132 chars) | Descarga presentaciones de SlideShare y Scribd directamente desde el navegador. |
| **Descripción completa** | Ver `STORE_DESCRIPTION.md` (abajo) |
| **Categoría** | Productivity / Tools |
| **Idiomas** | Español, English, Português |
| **Icono 128x128** | `assets/icons/icon-128.png` |
| **Capturas (mín 1, máx 5)** | Ver `extension/store-assets/` |
| **Sitio web** | `https://slide-downloader.vercel.app/extension` |
| **Política de privacidad** | `https://slide-downloader.vercel.app/privacy` |
| **Soporte** | `https://github.com/ricker72/slidedownloader/issues` |

### 2.3 Justificación de permisos (para formulario CWS)

| Permiso | Justificación |
|---|---|
| `storage` | Guardar preferencias de usuario (formato, calidad, idioma, saveAs) y contexto de pestaña activo (session). |
| `downloads` | Descargar el archivo binario generado por el backend directamente al disco del usuario. |
| `contextMenus` | Añadir opción "Analizar con SlideDownloader" al clic derecho en enlaces. |
| `sidePanel` | Abrir la interfaz principal como panel lateral nativo de Chrome (MV3). |
| `host_permissions: https://slide-downloader.vercel.app/*` | Llamar a la API propia para inspección, descarga y progreso. Sin acceso a SlideShare/Scribd directamente. |

### 2.4 Descripción completa (plantilla)

```
SlideDownloader te permite descargar presentaciones públicas de SlideShare y documentos de Scribd directamente desde tu navegador, sin copiar enlaces ni salir de la pestaña.

✨ FUNCIONES PRINCIPALES
• Detección automática: Abre una página de SlideShare o Scribd y la extensión la detecta al instante.
• Vista previa: Ve las diapositivas/páginas antes de descargar (hasta 24 en SlideShare, 6 en Scribd).
• Múltiples formatos: PDF, PowerPoint (PPTX, PPSX, POTX), Word (DOCX), Texto (TXT), Markdown (MD).
• Calidad HD/SD: Elige la resolución de imágenes para equilibrar tamaño y nitidez.
• Panel lateral nativo: Se abre en el lado derecho (Chrome Side Panel) o barra lateral (Firefox) sin tapar el contenido.

🔒 PRIVACIDAD Y SEGURIDAD
• Sin tracking, sin analytics, sin cuentas: la extensión solo se comunica con su propio backend (slide-downloader.vercel.app) cuando tú pulsas "Generar y descargar".
• Permisos mínimos: almacenamiento local, descargas, menú contextual y panel lateral. Sin acceso a historial, cookies ni contraseñas.
• Código abierto: https://github.com/ricker72/slidedownloader

⚡ FLUJO SIMPLE
1. Abre una presentación en SlideShare o un documento en Scribd.
2. Haz clic en el icono de SlideDownloader (o clic derecho → "Analizar con SlideDownloader").
3. Elige formato y calidad.
4. Pulsa "Generar y descargar". El archivo cae en tu carpeta de descargas.

📋 FORMATOS SOPORTADOS
SlideShare: PDF, PPTX, PPSX, POTX, DOCX, TXT, MD
Scribd: PDF, PPTX, PPSX, POTX, DOCX (máx. 60 páginas, solo si el autor permite descarga)

🌐 IDIOMAS
Español, English, Português (auto-detección o selección manual en opciones).

---
Desarrollado por Rick O. | https://github.com/ricker72/slidedownloader
```

### 2.4 Capturas requeridas (mínimo 1280x800)

| Captura | Descripción | Archivo sugerido |
|---|---|---|
| 1 | Panel lateral abierto en SlideShare con preview | `store-assets/screenshot-1-panel-slideshare.png` |
| 2 | Panel lateral en Scribd con formatos | `store-assets/screenshot-2-panel-scribd.png` |
| 3 | Popup de lanzamiento | `store-assets/screenshot-3-popup.png` |
| 4 | Página de opciones | `store-assets/screenshot-4-options.png` |
| 5 | Mensaje de rate limit 429 | `store-assets/screenshot-5-429.png` |

---

## 3. Firefox Add-ons (AMO)

### 3.1 Requisitos previos
- [x] Cuenta en addons.mozilla.org
- [x] XPI generado (`slidedownloader-firefox-0.1.0.xpi`)
- [x] `browser_specific_settings.gecko.id = "slidedownloader@ricker72"` en manifiesto
- [x] Background como event page (`background.scripts`)
- [x] `sidebar_action` en lugar de `side_panel`
- [x] Sin `sidePanel` permission (no existe en Firefox)

### 3.2 Flujo AMO
1. Subir XPI a AMO (Developer Hub)
2. Seleccionar "On-premise" o "Listed" (recomendado: Listed para visibilidad)
3. AMO firma automáticamente el XPI
3. Revisión automática + humana (1-3 días hábiles)
4. Publicación → URL `https://addons.mozilla.org/en-US/firefox/addon/slidedownloader/`

### 3.3 Información de listing (igual que Chrome + Firefox-specific)

| Campo | Valor |
|---|---|
| **Nombre** | SlideDownloader |
| **Descripción** | (Igual que Chrome) |
| **Categoría** | Productivity |
| **Licencia** | MIT (o la del repo) |
| **Código fuente** | `https://github.com/ricker72/slidedownloader` |
| **Política de privacidad** | `https://slide-downloader.vercel.app/privacy` |

---

## 4. Microsoft Edge Add-ons

### 4.1 Requisitos
- [x] Cuenta Partner Center (Microsoft)
- [x] Paquete Chromium ZIP (mismo que Chrome)
- [x] Manifiesto válido para Edge (MV3 compatible)

### 4.2 Diferencias vs Chrome
- Tienda distinta (Edge Add-ons)
- Mismo paquete ZIP funciona
- Revisión: 1-5 días hábiles

---

## 5. Opera Add-ons

### 5.1 Requisitos
- [ ] Prueba manual en Opera completada
- [ ] Cuenta Opera Add-ons
- [ ] Paquete Chromium ZIP

### 4.2 Nota
Opera usa el mismo motor Chromium. El paquete ZIP de Chrome es técnicamente compatible. Requiere verificación manual antes de envío.

---

## 6. Vivaldi

### 6.1 Opciones de distribución
1. **Chrome Web Store** (Vivaldi acepta extensiones de CWS) → preferible
2. **Vivaldi Web Store** → alternativa

### 6.2 Requisitos
- [ ] Prueba manual en Vivaldi completada
- [ ] Decidir canal de distribución

---

## 7. Checklist pre-envío (todos los targets)

| Ítem | Verificación |
|---|---|
| **Build limpio** | `npm --prefix extension run build:all` ✅ |
| **Validación manifiestos** | `npm --prefix extension run validate:manifests` ✅ |
| **Tests unitarios** | `npm --prefix extension test` 169/169 ✅ |
| **Tests integración** | `npm --prefix extension run test:integration` 44/44 ✅ |
| **Tests raíz** | `npm test` 256/256 ✅ |
| **Typecheck** | `npm run typecheck` ✅ |
| **Package reproducible** | `npm --prefix extension run package:all` (hashes idénticos) ✅ |
| **Audit dependencias** | `npm --prefix extension run audit` (sin high/critical) ✅ |
| **Whitespace** | `git diff --check` ✅ |
| **Seguridad revisada** | `extension/docs/SECURITY_REVIEW.md` ✅ |
| **Privacidad documentada** | `extension/docs/PRIVACY_DATA_MAP.md` ✅ |
| **Compatibilidad documentada** | `extension/docs/BROWSER_SUPPORT.md` ✅ |
| **Política de privacidad pública** | `public/privacy.html` (crear) ⏳ |
| **Capturas de tienda** | `extension/store-assets/*.png` ⏳ |
| **Pruebas Opera/Vivaldi** | Manual en navegadores reales ⏳ |

---

## 8. Estado de envío (tracking)

| Tienda | Estado | Fecha envío | Fecha aprobación | URL pública |
|---|---|---|---|---|
| Chrome Web Store | `PREPARED` | — | — | — |
| Firefox Add-ons | `PREPARED` | — | — | — |
| Edge Add-ons | `PREPARED` | — | — | — |
| Opera Add-ons | `BLOCKED` (falta prueba Opera) | — | — | — |
| Vivaldi | `PENDING` (decisión canal) | — | — | — |

**Estados:** `PREPARED` = listo para enviar, `SUBMITTED` = enviado, `IN_REVIEW` = en revisión, `PUBLISHED` = aprobado y público, `REJECTED` = rechazado, `BLOCKED` = bloqueado por requisito faltante.

---

## 9. Post-aprobación

Al recibir aprobación en una tienda:
1. Actualizar `public/extension-links.json` con URL real (`status: "published"`)
2. Actualizar `public/extension-page.js` para mostrar botón activo
3. Actualizar `extension/docs/BROWSER_SUPPORT.md` con ✅ confirmado
4. Añadir badge de tienda en README y landing `/extension`

---

## 10. Archivos de referencia

- `extension/scripts/package-release.mjs` — Generación de paquetes
- `extension/docs/SECURITY_REVIEW.md` — Justificación permisos
- `extension/docs/PRIVACY_DATA_MAP.md` — Mapa datos privacidad
- `extension/docs/BROWSER_SUPPORT.md` — Matriz compatibilidad
- `public/extension-links.json` — Estado enlaces tiendas
- `extension/store-assets/` — Capturas e iconos para listing