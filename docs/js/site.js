import { createField } from './dots.js';
import { createFilms } from './films.js';
import { track, trackContacts } from './stats.js';

const notes = {
  leader: 'One goes first. The rest follow.',
  data: 'Mess comes in. Order goes out.',
  systems: 'One falls. The others cover for it.',
  ai: 'It pays attention.',
};
const order = Object.keys(notes);

const words = [...document.querySelectorAll('[data-show]')];
const note = document.getElementById('note');
const stay = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--stay')) * 1000;

let showing, timer, fading, lastTouch = 0;

const field = createField({
  canvas: document.getElementById('field'),
  stage: document.getElementById('stage'),
  onNodes(up, all) {
    if (films.playing) return;
    if (up === all) note.textContent = 'It came back. Nothing was lost.';
    else if (up > all / 2) note.textContent = `${all - up} down, ${up} up. Still a majority.`;
    else note.textContent = 'No majority. Everyone waits.';
  },
  onTouch() { // somebody is playing, so stay here for a while
    if (films.playing || Date.now() - lastTouch < 400) return;
    lastTouch = Date.now();
    touring(false);
    next(12000);
  },
});

const films = createFilms({
  box: document.getElementById('films'),
  names: order,
  onChange(film) {
    document.body.classList.toggle('filming', Boolean(film));
    clearTimeout(fading);
    if (film) fading = setTimeout(() => field.rest(true), 900); else field.rest(false);
  },
});

const after = (name) => order[(order.indexOf(name) + 1) % order.length];

function show(name, byHand) {
  showing = name;
  touring(!byHand);
  for (const word of words) word.setAttribute('aria-pressed', word.dataset.show === name);
  note.textContent = notes[name];
  if (!(films.playing && name === field.showing)) field.show(name);
  films.show(name, after(name));
  next(byHand ? 20000 : stay);
}

function touring(on) {
  const really = on && !field.calm;
  document.body.classList.toggle('touring', really);
  note.setAttribute('aria-live', really ? 'off' : 'polite'); // only read out what the visitor asked for
}

function next(ms) {
  clearTimeout(timer);
  if (!field.calm) timer = setTimeout(() => show(after(showing), false), ms);
}

for (const word of words) {
  word.addEventListener('click', () => {
    show(word.dataset.show, true);
    track('word_click', { word: word.textContent });
  });
}

show(order[0], false);
trackContacts();
