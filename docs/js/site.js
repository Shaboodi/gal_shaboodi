import { createField } from './dots.js';
import { track, trackContacts } from './stats.js';

const notes = {
  leader: 'Move around. They follow.',
  data: 'Mess comes in. Order goes out.',
  systems: 'Tap one. The others cover for it.',
  ai: 'It pays attention.',
};
const order = Object.keys(notes);

const words = [...document.querySelectorAll('[data-show]')];
const note = document.getElementById('note');
const stay = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--stay')) * 1000;

let showing, timer, lastTouch = 0;

const field = createField({
  canvas: document.getElementById('field'),
  stage: document.getElementById('stage'),
  onNodes(up, all) {
    if (up === all) note.textContent = 'It came back. Nothing was lost.';
    else if (up > all / 2) note.textContent = `${all - up} down, ${up} up. Still a majority.`;
    else note.textContent = 'No majority. Everyone waits.';
  },
  onTouch() { // somebody is playing, so stay here for a while
    if (Date.now() - lastTouch < 400) return;
    lastTouch = Date.now();
    touring(false);
    next(12000);
  },
});

function show(name, byHand) {
  showing = name;
  touring(!byHand);
  for (const word of words) word.setAttribute('aria-pressed', word.dataset.show === name);
  note.textContent = notes[name];
  field.show(name);
  next(byHand ? 20000 : stay);
}

function touring(on) {
  const really = on && !field.calm;
  document.body.classList.toggle('touring', really);
  note.setAttribute('aria-live', really ? 'off' : 'polite'); // only read out what the visitor asked for
}

function next(ms) {
  clearTimeout(timer);
  if (!field.calm) timer = setTimeout(() => show(order[(order.indexOf(showing) + 1) % order.length], false), ms);
}

for (const word of words) {
  word.addEventListener('click', () => {
    show(word.dataset.show, true);
    track('word_click', { word: word.textContent });
  });
}

show(order[0], false);
trackContacts();
