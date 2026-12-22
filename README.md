# shaboodi.com

One page, one field of dots, four arrangements. Tap the words in the title and
the same dots rearrange into what each of them means. One dot is green; it is
the same one everywhere.

Plain HTML, CSS and JavaScript. No framework, no build step, no dependencies.

| | |
|---|---|
| `docs/index.html` | the page |
| `docs/404.html` | the page that is not there |
| `docs/js/dots.js` | the dots: springs, and where each arrangement wants them |
| `docs/js/site.js` | the words, the captions and the tour between them |
| `docs/js/stats.js` | Google Analytics, on the real domain only |
| `docs/fonts/` | [Doto](https://github.com/oliverlalan/Doto) and [Geist](https://github.com/vercel/geist-font), SIL Open Font License |

GitHub Pages serves `docs/` from `master`; every push to `master` goes live.
`docs/CNAME` holds the domain, so keep it.

Preview: `python3 -m http.server 8000 --bind 127.0.0.1 --directory docs`, then
open http://localhost:8000

With "reduce motion" switched on in the system, the dots do not move: each word
shows its finished picture.
