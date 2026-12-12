# Store Assets for SlideDownloader

This directory contains assets required for store listings (Chrome Web Store, Firefox Add-ons, Edge Add-ons, Opera Add-ons).

## Required Assets

### Icons
| File | Size | Purpose |
|---|---|---|
| `icon-128.png` | 128x128 | Store listing icon (required) |
| `icon-48.png` | 48x48 | Extension management page |
| `icon-32.png` | 32x32 | Toolbar/action icon |
| `icon-16.png` | 16x16 | Favicon/tab icon |

**Source:** Copied from `extension/assets/icons/` during build.

### Screenshots (minimum 1280x800, recommended 1280x800 or 1920x1080)

| File | Description |
|---|---|
| `screenshot-1-panel-slideshare.png` | Side panel open on SlideShare with preview images |
| `screenshot-2-panel-scribd.png` | Side panel open on Scribd with format selection |
| `screenshot-3-popup.png` | Popup launcher showing detection state |
| `screenshot-4-options.png` | Options page with preferences |
| `screenshot-5-429.png` | Rate limit error with retryAfter message |

### Promotional Images (optional but recommended)

| File | Size | Purpose |
|---|---|---|
| `promo-tile-440x280.png` | 440x280 | Chrome Web Store promotional tile |
| `promo-marquee-1400x560.png` | 1400x560 | Chrome Web Store marquee |
| `firefox-banner.png` | 1500x600 | Firefox Add-ons banner |

## Generating Screenshots

Screenshots should be taken from a **real installed extension** in each target browser:

1. Install the extension in Chrome/Firefox (developer mode or from store)
2. Navigate to a real SlideShare presentation (e.g., `https://www.slideshare.net/slideshow/5-public-speaking-tips-from-ted-visualized-summary/70788728`)
3. Open the extension (Side Panel / Sidebar)
4. Capture the panel at ready state with preview visible
5. Repeat for Scribd document
6. Capture popup, options page, and error states

**Tools:** Built-in browser screenshot (Ctrl+Shift+P → "Capture screenshot") or OS screenshot tool.

## File Naming Convention

- Lowercase with hyphens: `screenshot-1-panel-slideshare.png`
- No spaces, no special characters
- PNG format (lossless, transparency support)
- sRGB color profile

## Placeholder Notice

> **⚠️ ACTUAL SCREENSHOTS REQUIRED BEFORE STORE SUBMISSION**
>
> This directory currently contains only this README. Real screenshots from installed extension in target browsers must be added before submitting to Chrome Web Store, Firefox Add-ons, or any other store.
>
> See `extension/docs/STORE_RELEASE_CHECKLIST.md` for the complete pre-submission checklist.