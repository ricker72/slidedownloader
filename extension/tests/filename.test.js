import test from 'node:test';
import assert from 'node:assert/strict';

import {
  decodeHeader,
  getExtension,
  readDispositionFilename,
  resolveDownloadFilename,
  sanitizeFilename
} from '../src/core/filename.js';

test('decodifica cabeceras con acentos y tolera valores mal formados', () => {
  assert.equal(decodeHeader('Presentaci%C3%B3n%20final.pdf'), 'Presentación final.pdf');
  assert.equal(decodeHeader('%E0%A4%A'), '%E0%A4%A');
  assert.equal(decodeHeader(''), '');
  assert.equal(decodeHeader(null), '');
});

test('lee filename extendido y filename simple de Content-Disposition', () => {
  assert.equal(
    readDispositionFilename("attachment; filename*=UTF-8''Presentaci%C3%B3n%20final.pdf"),
    'Presentación final.pdf'
  );
  assert.equal(
    readDispositionFilename('attachment; filename="informe final.pdf"'),
    'informe final.pdf'
  );
  assert.equal(readDispositionFilename('attachment; filename=informe.pdf'), 'informe.pdf');
  assert.equal(readDispositionFilename('attachment'), '');
});

test('extrae la extensión final en minúsculas', () => {
  assert.equal(getExtension('Demo.PPTX'), 'pptx');
  assert.equal(getExtension('sin-extension'), 'bin');
  assert.equal(getExtension('raro.'), 'bin');
});

test('sanitiza rutas, separadores, controles y nombres reservados', () => {
  assert.equal(sanitizeFilename('../../etc/passwd', 'pdf'), 'etc_passwd.pdf');
  assert.equal(sanitizeFilename('C:\\Users\\demo\\archivo.pdf', 'pdf'), 'C__Users_demo_archivo.pdf');
  assert.equal(sanitizeFilename('a/b\\c:d*e?f"g<h>i|j.pdf', 'pdf'), 'a_b_c_d_e_f_g_h_i_j.pdf');
  assert.equal(sanitizeFilename('linea\u0000con\u001fcontrol.pdf', 'pdf'), 'linea_con_control.pdf');
  assert.equal(sanitizeFilename('CON', 'pdf'), '_CON.pdf');
  assert.equal(sanitizeFilename('lpt1.txt', 'txt'), '_lpt1.txt');
  assert.equal(sanitizeFilename('CONTRATO', 'pdf'), 'CONTRATO.pdf');
});

test('normaliza Unicode, espacios y límites de longitud', () => {
  const long = 'á'.repeat(300);
  const result = sanitizeFilename(`  ${long}  `, 'PDF');
  assert.equal([...result].length, 104);
  assert.match(result, /\.pdf$/);
  assert.equal(sanitizeFilename('  título   con   espacios  ', 'pdf'), 'título con espacios.pdf');
  assert.equal(sanitizeFilename('', 'pdf'), 'presentacion.pdf');
  assert.equal(sanitizeFilename('...', 'pdf'), 'presentacion.pdf');
});

test('no permite extensiones con rutas ni caracteres raros', () => {
  assert.equal(sanitizeFilename('demo', '../exe'), 'demo.exe');
  assert.equal(sanitizeFilename('demo', 'p df'), 'demo.pdf');
  assert.equal(sanitizeFilename('demo', ''), 'demo.bin');
});

test('resuelve cabecera, disposición y fallback en ese orden', () => {
  assert.equal(
    resolveDownloadFilename({
      encodedName: 'Cabecera%20gana.pdf',
      disposition: 'attachment; filename="disposicion.pdf"',
      preferredFilename: 'fallback.pptx'
    }),
    'Cabecera gana.pdf'
  );

  assert.equal(
    resolveDownloadFilename({
      encodedName: '',
      disposition: "attachment; filename*=UTF-8''disposici%C3%B3n.pdf",
      preferredFilename: 'fallback.pptx'
    }),
    'disposición.pdf'
  );

  assert.equal(
    resolveDownloadFilename({
      encodedName: '',
      disposition: '',
      preferredFilename: 'Título de la presentación',
      fallbackExtension: 'pdf'
    }),
    'Título de la presentación.pdf'
  );

  assert.equal(
    resolveDownloadFilename({
      encodedName: '',
      disposition: '',
      preferredFilename: 'Título de la presentación',
      fallbackExtension: 'pptx'
    }),
    'Título de la presentación.pptx'
  );
});
