import { createField } from './dots.js';
import { track } from './stats.js';

createField({ canvas: document.getElementById('field'), stage: document.getElementById('stage') }).show('ai');
track('not_found', { path: location.pathname });
