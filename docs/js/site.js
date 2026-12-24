import { createField } from './dots.js';
import { createEye } from './eye.js';
import { createFilms } from './films.js';
import { track, trackContacts } from './stats.js';
import { createTilt } from './tilt.js';

const notes = {
  leader: 'One goes first. The rest follow.',
  data: 'Mess comes in. Order goes out.',
  systems: 'One falls. The others cover for it.',
  ai: 'Move. It looks back.',
};
const order = Object.keys(notes);
const stay = { leader: 6, data: 6, systems: 8, ai: 7 }; // seconds; systems needs eight to tell its whole story

const words = [...document.querySelectorAll('[data-show]')];
const note = document.getElementById('note');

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

const eye = createEye();
const tilt = createTilt({
  onTilt(x, y) { eye.look(x, y); field.look(x, y); },
  onChange() { if (showing === 'ai') caption('ai'); },
});
addEventListener('pointermove', look, { passive: true });
addEventListener('pointerdown', look, { passive: true });

function look(event) {
  const seat = eye.node.getBoundingClientRect();
  eye.look((event.clientX - seat.left - seat.width / 2) / (seat.width * 0.6), (seat.top + seat.height * 0.45 - event.clientY) / (seat.height * 0.5));
}

const films = createFilms({
  box: document.getElementById('films'),
  names: order,
  others: { ai: eye },
  onChange(film) {
    document.body.classList.toggle('filming', Boolean(film));
    clearTimeout(fading);
    if (film) fading = setTimeout(() => field.rest(true), 900); else field.rest(false);
  },
});

const after = (name) => order[(order.indexOf(name) + 1) % order.length];

function caption(name) {
  if (name !== 'ai' || field.calm || tilt.state === 'none') note.textContent = notes[name];
  else if (tilt.state === 'on') note.textContent = 'Tilt the phone. It looks back.';
  else if (tilt.state === 'no') note.textContent = 'Then use a finger. It looks back.';
  else { // an iPhone lets a page feel the tilt only after a tap
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Tap here, then tilt the phone.';
    button.addEventListener('click', () => { tilt.ask(); next(20000); touring(false); });
    note.replaceChildren(button);
  }
}

function show(name, byHand) {
  showing = name;
  document.documentElement.style.setProperty('--stay', `${stay[name]}s`); // the line under the word fills in this time
  touring(!byHand);
  for (const word of words) word.setAttribute('aria-pressed', word.dataset.show === name);
  caption(name);
  if (!(films.playing && name === field.showing)) field.show(name);
  films.show(name, after(name));
  next(byHand ? 20000 : stay[name] * 1000);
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
