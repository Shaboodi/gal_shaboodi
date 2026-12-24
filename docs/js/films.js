// One moving picture for every word: films, and an eye that is alive. The dots stay on screen
// until a picture can really play, so a slow connection, a blocked autoplay or a missing file
// costs nothing: the dots go on.

const FADE = 900; // the same as in site.css
const link = navigator.connection || {};
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const size = innerWidth * (devicePixelRatio || 1) > 1000 ? 'large' : 'small'; // real pixels, so most phones get the large one too

function createFilm(name) {
  const node = document.createElement('video');
  Object.assign(node, { muted: true, loop: true, playsInline: true, disablePictureInPicture: true, preload: 'none' });
  node.setAttribute('playsinline', '');
  const load = () => {
    if (node.src) return;
    node.preload = 'auto';
    node.src = `film/${name}-${size}.mp4`;
  };
  return {
    node,
    load,
    play() { load(); return node.play(); },
    pause() { node.pause(); },
    rewind() { if (node.readyState) node.currentTime = 0; },
  };
}

// others: pictures that are not films, by name, with the same five things
export function createFilms({ box, names, others, onChange }) {
  const films = Object.fromEntries(names.map((name) => [name, others[name] || createFilm(name)]));
  for (const film of Object.values(films)) box.append(film.node);
  let wanted, playing = null;

  const allowed = () => !calm.matches && !link.saveData && !/2g|3g/.test(link.effectiveType || '');

  function put(name) { // null brings the dots back
    if (name === playing) return;
    playing = name;
    for (const [other, film] of Object.entries(films)) {
      film.node.classList.toggle('on', other === name);
      if (other !== name) setTimeout(() => { if (playing !== other && wanted !== other) film.pause(); }, FADE);
    }
    onChange(name);
  }

  // Shows a picture as soon as it plays, and only then starts to download the one after it.
  function show(name, following) {
    wanted = name;
    if (!allowed()) return put(null);
    if (playing !== name) films[name].rewind();
    const late = setTimeout(() => { if (wanted === name) put(null); }, 250);
    films[name].play().then(() => {
      clearTimeout(late);
      if (wanted !== name) return;
      put(name);
      films[following].load();
    }).catch(() => {});
  }

  return { show, get playing() { return playing; } };
}
