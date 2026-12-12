/**
 * Normalización de contratos de inspección.
 *
 * El backend devuelve JSON con formas distintas para SlideShare y Scribd.
 * Aquí se convierten a un modelo interno estable y se descartan URLs de
 * imagen que no sean HTTPS. Los textos se acotan para no amplificar datos
 * inesperados del servidor.
 */

import { getFormatsForSource } from './format-catalog.js';

const MAX_URL_LENGTH = 2048;
const MAX_TITLE_LENGTH = 300;
const MAX_AUTHOR_LENGTH = 200;
const MAX_DESCRIPTION_LENGTH = 2000;
const MAX_PREVIEW_IMAGES = 200;

function cleanText(value, maxLength) {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function isHttpsUrl(value) {
  if (typeof value !== 'string' || !value || value.length > MAX_URL_LENGTH) return false;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

function sanitizePreviewImages(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const images = [];

  for (const candidate of value) {
    if (!isHttpsUrl(candidate) || seen.has(candidate)) continue;
    seen.add(candidate);
    images.push(candidate);
    if (images.length >= MAX_PREVIEW_IMAGES) break;
  }

  return images;
}

function positiveInteger(value) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? Math.floor(number) : 0;
}

/**
 * @param {any} data
 */
export function normalizeSlideShareInspection(data) {
  if (!data || data.success !== true) throw new Error('invalid_inspection');

  return {
    source: 'slideshare',
    url: cleanText(data.url, MAX_URL_LENGTH),
    title: cleanText(data.title, MAX_TITLE_LENGTH) || 'Presentación sin título',
    author: cleanText(data.author, MAX_AUTHOR_LENGTH),
    description: cleanText(data.description, MAX_DESCRIPTION_LENGTH),
    slideCount: positiveInteger(data.slideCount),
    detectedSlideCount:
      data.detectedSlideCount == null ? null : positiveInteger(data.detectedSlideCount),
    previewImages: sanitizePreviewImages(data.previewImages),
    limits: data.limits && typeof data.limits === 'object' ? data.limits : null,
    challengeDetected: data.challengeDetected === true,
    availableFormats: getFormatsForSource('slideshare')
  };
}

/**
 * @param {any} document
 */
export function normalizeScribdInspection(document) {
  if (!document || typeof document !== 'object') throw new Error('invalid_scribd_document');

  const documentId = cleanText(document.documentId, 32);

  return {
    source: 'scribd',
    url: cleanText(document.canonicalUrl, MAX_URL_LENGTH),
    title: cleanText(document.title, MAX_TITLE_LENGTH) || `Documento ${documentId}`.trim(),
    pageCount: positiveInteger(document.pageCount),
    downloadable: document.downloadable === true,
    maxPages: positiveInteger(document.maxPages) || 60,
    thumbnailUrl: isHttpsUrl(document.thumbnailUrl) ? document.thumbnailUrl : '',
    availableFormats: getFormatsForSource('scribd')
  };
}
