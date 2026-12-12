/**
 * Entrada del sidebar de Firefox: arranca el mismo controlador que el panel.
 */

import { bootstrapPanel } from '../panel/panel.js';
import { normalizeError } from '../../core/error-normalizer.js';

bootstrapPanel().catch((error) => {
  const progress = globalThis.document?.querySelector('#progress-region');
  if (progress) progress.textContent = normalizeError(error).message;
});
