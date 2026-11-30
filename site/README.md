# Presentation website

Six scenes, about 8 minutes. Static HTML, CSS and JavaScript: no server, libraries, API keys or
network requests. It shows estimates only; no Ornn price series is in this folder.

## Launch

Double-click `index.html` (or drag it into Chrome). It works offline.
If a browser blocks anything when opened from a file, serve the folder instead, from the repo root:

```bash
python3 -m http.server 8731 --directory site
```

then open http://localhost:8731.

## Controls

| Key | Action |
|---|---|
| Left / Right (or Page Up / Down) | Previous / next scene |
| 1 to 6 | Jump to a scene |
| H or Home | Restart |
| F | Fullscreen |
| N | Presenter notes (Esc closes) |

Keys are ignored while typing in the search box or using the slider or company menu (click empty
space first). The notes panel is visible on a mirrored screen; use **Open in separate window** and
keep that window on your own display. **Explore** mode adds scene tabs and the Sources and method
view. Talking points and timing: `PRESENTER_NOTES.md`.

## Update the results

```bash
python code/build_site.py
```

It reads the estimate files in `results_ornn/` and rewrites `data/` and the notes. It stops if the
files are not labelled `gpu_source=Ornn` or the company lists disagree. A few headlines in `app.js`
and the notes state the current conclusion in words; reread them if the results change.

Live copy: https://mas328.github.io/GPU-Stock-Exposure/, served from the `gh-pages` branch, which holds the contents of this
folder. Changes on `main` do not update it; publish them (team members with write access) with:

```bash
git subtree push --prefix site https://github.com/mas328/GPU-Stock-Exposure.git gh-pages
```
