// Four films, one for every word. The dots stay on screen until a film can really play,
// so a slow connection, a blocked autoplay or a missing file costs nothing: the dots go on.

const FADE = 900; // the same as in site.css
const link = navigator.connection || {};
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const size = matchMedia('(min-width: 901px)').matches ? 'large' : 'small';

export function createFilms({ box, names, onChange }) {
  const films = {};
  let wanted, playing = null;

  for (const name of names) {
    const film = document.createElement('video');
    Object.assign(film, { muted: true, loop: true, playsInline: true, disablePictureInPicture: true, preload: 'none' });
    film.setAttribute('playsinline', '');
    box.append(film);
    films[name] = film;
  }

  const allowed = () => !calm.matches && !link.saveData && !/2g|3g/.test(link.effectiveType || '');

  function load(name) {
    if (films[name].src) return;
    films[name].preload = 'auto';
    films[name].src = `film/${name}-${size}.mp4`;
  }

  function put(name) { // null brings the dots back
    if (name === playing) return;
    playing = name;
    for (const [other, film] of Object.entries(films)) {
      film.classList.toggle('on', other === name);
      if (other !== name) setTimeout(() => { if (playing !== other && wanted !== other) film.pause(); }, FADE);
    }
    onChange(name);
  }

  // Shows a film as soon as it plays, and only then starts to download the one after it.
  function show(name, following) {
    wanted = name;
    if (!allowed()) return put(null);
    load(name);
    const film = films[name];
    if (playing !== name && film.readyState) film.currentTime = 0;
    const late = setTimeout(() => { if (wanted === name) put(null); }, 250);
    film.play().then(() => {
      clearTimeout(late);
      if (wanted !== name) return;
      put(name);
      load(following);
    }, () => {});
  }

  return { show, get playing() { return playing; } };
}
