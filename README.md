# NRCC production dashboard

Login-protected dashboard for the plant's daily production report.

- `settings.js` — cards, breakdowns, cement recipes, equipment, tabs and themes. Most changes happen here.
- `app.js` — calculations, tabs, detail panel, charts, login.
- `index.html` — layout and styles.

No production data is stored in this repository. It loads after sign-in from a private database, and only approved accounts can read it.
