# shaboodi.com

One page. Tap the words in the title and each of them shows what it means, with
the same white beads arranged in another way. One bead is green; it is the same
one everywhere.

There are two layers. The dots are drawn in the browser and are on screen at
once. Over them come rendered pictures of real-looking beads, as soon as they can
play: three films, and an eye that follows the tilt of the phone, a finger or the
mouse. Where they cannot play, the dots simply go on.

Plain HTML, CSS and JavaScript. No framework, no build step, no dependencies.

| | |
|---|---|
| `docs/index.html` | the page |
| `docs/404.html` | the page that is not there |
| `docs/js/dots.js` | the dots: springs, and where each arrangement wants them |
| `docs/js/films.js`, `docs/film/` | the films, in a size for phones and one for wide screens |
| `docs/js/eye.js`, `docs/eye/` | the eye: rendered lids and light, with the iris drawn live on top (WebGL) |
| `docs/js/tilt.js` | how the phone is held; an iPhone asks first, and nothing leaves the page |
| `docs/js/site.js` | the words, the captions and the tour between them |
| `docs/js/stats.js` | Google Analytics, on the real domain only |
| `docs/fonts/` | [Doto](https://github.com/oliverlalan/Doto) and [Geist](https://github.com/vercel/geist-font), SIL Open Font License |

GitHub Pages serves `docs/` from `master`; every push to `master` goes live.
`docs/CNAME` holds the domain, so keep it.

Preview: `python3 -m http.server 8000 --bind 127.0.0.1 --directory docs`, then
open http://localhost:8000

With "reduce motion" switched on in the system, nothing moves and no film is
downloaded: each word shows its finished picture in dots.
