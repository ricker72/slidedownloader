import test from 'node:test';
import assert from 'node:assert/strict';

import {
  MESSAGE_TYPES,
  isKnownMessageType,
  normalizePageContextMessage,
  isValidPageContextMessage,
  isTrustedPageContextSender,
  isTrustedExtensionSender,
  isValidGetActiveContextMessage,
  isValidOpenPanelMessage,
  resolveTabId
} from '../src/core/message-contract.js';

const PAGE_URL = 'https://es.slideshare.net/slideshow/demo/123';

function pageMessage(overrides = {}) {
  return {
    type: MESSAGE_TYPES.PAGE_CONTEXT,
    payload: { supported: true, source: 'slideshare', url: PAGE_URL },
    ...overrides
  };
}

test('normaliza un contexto compatible y descarta campos extra', () => {
  assert.deepEqual(
    normalizePageContextMessage({
      type: MESSAGE_TYPES.PAGE_CONTEXT,
      payload: {
        supported: true,
        source: 'slideshare',
        url: 'http://es.slideshare.net/slideshow/demo/123#slide-2',
        title: 'no permitido'
      }
    }),
    {
      supported: true,
      source: 'slideshare',
      url: 'https://es.slideshare.net/slideshow/demo/123'
    }
  );
});

test('acepta el contexto no compatible mínimo', () => {
  assert.deepEqual(
    normalizePageContextMessage({
      type: MESSAGE_TYPES.PAGE_CONTEXT,
      payload: { supported: false, html: '<div>' }
    }),
    { supported: false }
  );
});

test('rechaza tipos, payloads y URLs inválidas', () => {
  const invalids = [
    null,
    {},
    { type: 'OTRO', payload: { supported: false } },
    { type: MESSAGE_TYPES.PAGE_CONTEXT },
    { type: MESSAGE_TYPES.PAGE_CONTEXT, payload: [] },
    { type: MESSAGE_TYPES.PAGE_CONTEXT, payload: { supported: true } },
    {
      type: MESSAGE_TYPES.PAGE_CONTEXT,
      payload: { supported: true, source: 'otra', url: PAGE_URL }
    },
    {
      type: MESSAGE_TYPES.PAGE_CONTEXT,
      payload: { supported: true, source: 'slideshare', url: 'https://evil.test/x' }
    },
    {
      type: MESSAGE_TYPES.PAGE_CONTEXT,
      payload: { supported: true, source: 'scribd', url: PAGE_URL }
    },
    {
      type: MESSAGE_TYPES.PAGE_CONTEXT,
      payload: { supported: true, source: 'slideshare', url: `https://es.slideshare.net/slideshow/demo/${'1'.repeat(2100)}` }
    }
  ];

  for (const message of invalids) {
    assert.equal(normalizePageContextMessage(message), null);
    assert.equal(isValidPageContextMessage(message), false);
  }
});

test('la lista blanca de tipos es exacta', () => {
  for (const type of Object.values(MESSAGE_TYPES)) {
    assert.equal(isKnownMessageType(type), true, type);
  }
  assert.equal(isKnownMessageType('SLIDEDOWNLOADER_UNKNOWN'), false);
  assert.equal(isKnownMessageType(null), false);
  assert.equal(isKnownMessageType('__proto__'), false);
});

test('acepta remitentes de content script en hosts permitidos', () => {
  const sender = { id: 'ext-id', url: PAGE_URL, tab: { id: 7, url: PAGE_URL } };
  assert.equal(isTrustedPageContextSender(sender, pageMessage(), { extensionId: 'ext-id' }), true);

  const scribd = pageMessage({
    payload: { supported: true, source: 'scribd', url: 'https://www.scribd.com/document/1/x' }
  });
  assert.equal(
    isTrustedPageContextSender(
      { id: 'ext-id', url: 'https://www.scribd.com/document/1/x', tab: { id: 8 } },
      scribd,
      { extensionId: 'ext-id' }
    ),
    true
  );
});

test('permite limpiar contexto desde una página del host pero no desde otro origen', () => {
  const unsupported = pageMessage({ payload: { supported: false } });
  assert.equal(
    isTrustedPageContextSender(
      { id: 'ext-id', url: 'https://es.slideshare.net/', tab: { id: 7 } },
      unsupported,
      { extensionId: 'ext-id' }
    ),
    true
  );
  assert.equal(
    isTrustedPageContextSender(
      { id: 'ext-id', url: 'https://example.test/', tab: { id: 7 } },
      unsupported,
      { extensionId: 'ext-id' }
    ),
    false
  );
});

test('rechaza remitentes con ID, pestaña, host o fuente incorrectos', () => {
  const validSender = { id: 'ext-id', url: PAGE_URL, tab: { id: 7 } };
  assert.equal(
    isTrustedPageContextSender({ ...validSender, id: 'otra' }, pageMessage(), { extensionId: 'ext-id' }),
    false
  );
  assert.equal(
    isTrustedPageContextSender({ ...validSender, tab: {} }, pageMessage(), { extensionId: 'ext-id' }),
    false
  );
  assert.equal(isTrustedPageContextSender({ ...validSender, tab: undefined }, pageMessage()), false);
  assert.equal(isTrustedPageContextSender(null, pageMessage()), false);

  const fakeHost = { id: 'ext-id', url: 'https://slideshare.net.evil.test/slideshow/x/1', tab: { id: 7 } };
  assert.equal(isTrustedPageContextSender(fakeHost, pageMessage(), { extensionId: 'ext-id' }), false);

  const wrongSource = {
    id: 'ext-id',
    url: 'https://www.scribd.com/document/1/x',
    tab: { id: 7 }
  };
  assert.equal(isTrustedPageContextSender(wrongSource, pageMessage(), { extensionId: 'ext-id' }), false);
});

test('la UI debe ser una página de la propia extensión', () => {
  assert.equal(
    isTrustedExtensionSender(
      { id: 'ext-id', url: 'chrome-extension://abc/panel.html' },
      { extensionId: 'ext-id', extensionOrigin: 'chrome-extension://abc/' }
    ),
    true
  );
  assert.equal(
    isTrustedExtensionSender(
      { id: 'ext-id', url: 'https://evil.test/panel.html' },
      { extensionId: 'ext-id', extensionOrigin: 'chrome-extension://abc/' }
    ),
    false
  );
  assert.equal(
    isTrustedExtensionSender({ id: 'otra', url: 'moz-extension://abc/panel.html' }, {
      extensionId: 'ext-id'
    }),
    false
  );
  assert.equal(isTrustedExtensionSender(null), false);
});

test('valida mensajes de contexto activo y apertura de panel', () => {
  assert.equal(isValidGetActiveContextMessage({ type: MESSAGE_TYPES.GET_ACTIVE_CONTEXT }), true);
  assert.equal(
    isValidGetActiveContextMessage({ type: MESSAGE_TYPES.GET_ACTIVE_CONTEXT, tabId: 3 }),
    true
  );
  assert.equal(
    isValidGetActiveContextMessage({ type: MESSAGE_TYPES.GET_ACTIVE_CONTEXT, tabId: -1 }),
    false
  );
  assert.equal(
    isValidGetActiveContextMessage({ type: MESSAGE_TYPES.GET_ACTIVE_CONTEXT, tabId: '3' }),
    false
  );
  assert.equal(isValidGetActiveContextMessage({ type: 'OTRO' }), false);

  assert.equal(isValidOpenPanelMessage({ type: MESSAGE_TYPES.OPEN_PANEL }), true);
  assert.equal(isValidOpenPanelMessage({ type: MESSAGE_TYPES.OPEN_PANEL, tabId: 0 }), true);
  assert.equal(isValidOpenPanelMessage({ type: MESSAGE_TYPES.OPEN_PANEL, tabId: 1.5 }), false);
  assert.equal(isValidOpenPanelMessage(null), false);
});

test('resolveTabId prioriza el ID explícito y cae al remitente', () => {
  assert.equal(resolveTabId({ tabId: 9 }, { tab: { id: 2 } }), 9);
  assert.equal(resolveTabId({}, { tab: { id: 2 } }), 2);
  assert.equal(resolveTabId({ tabId: -1 }, { tab: { id: 2 } }), 2);
  assert.equal(resolveTabId({}, {}), null);
  assert.equal(resolveTabId({ tabId: '2' }, null), null);
});
