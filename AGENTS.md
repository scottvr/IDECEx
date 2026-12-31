# IDECEx for agents

A static page in `web/`, with no build step and no packages to install.

- **Run the tests** from the repo root, with Node 22 or later: `node --test`. They are in `test/`. The page's math is in `web/js/equation.js`, its random values in `web/js/randomize.js`, how field texts relate to exact values in `web/js/fields.js`, and what it says about impossible values in `web/js/messages.js`. None of these may touch the page, so that Node can import them.
- **Serve the page** from the repo root: `python3 -m http.server 8000 --bind 127.0.0.1 --directory web`, then open http://127.0.0.1:8000/. Opening `index.html` as a file does not work, because browsers do not load modules from `file://`. The charts come from a CDN, so they need an internet connection.
