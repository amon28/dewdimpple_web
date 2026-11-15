# Dewdimpple — Minecraft Addon Hub

Static website (HTML/CSS/vanilla JS, no build step) that collects the browser tools
I build for the Minecraft Bedrock community. Hosted on GitHub Pages:
<https://amon28.github.io/dewdimpple_web/>

## Tools

| Tool | Path | What it does |
| --- | --- | --- |
| **Painter Gen** | `painter_gen/` | Turns an image into a painter script that recreates it in-game. |
| **UnCrafting Recipe Generator** | `uncrafting_recipe_gen/` | Takes a recipe zip and produces a ready-to-use `Recipe.js` for the UnCrafting Table addon. |
| **Bedrock Model Viewer** | `model_viewer/` | Inspects 3D Bedrock models and packs in the browser (three.js). |
| **PDF Studio** | `pdf_editor/` | Edit, sign and annotate PDFs locally in the browser — nothing is uploaded. |

The landing page itself lives in `index.html`, with `css/index.css` and
`javascript/index.js` (theme toggle, reveal animations, achievement toasts,
skip link and focus styles).

## Run locally

Any static file server works — the pages are plain files, so `file://` mostly
works too, but a server is closer to GitHub Pages:

```bash
# from the repository root
python -m http.server 8000
# or: npx serve .
```

Then open <http://localhost:8000/>.

## Notes

- **PDF Studio** has an optional local Word converter (PDF → DOCX) that runs in
  Python on your own machine; everything else in `pdf_editor/` is client-side.
  See [`pdf_editor/README.md`](pdf_editor/README.md) for setup
  (`requirements-local.txt`, `start-local.cmd` / `start-local.ps1`).
- `model_viewer/README.md` documents the model pack format the viewer accepts.
- No analytics, no build tools, no dependencies to install for the hub page.

## Links

- CurseForge: <https://www.curseforge.com/members/amon28/projects>
- MCPEDL: <https://mcpedl.com/user/amon28/>
- Ko-fi: <https://ko-fi.com/dewdimpple>
- X / Twitter: <https://x.com/Dewdimpple>
