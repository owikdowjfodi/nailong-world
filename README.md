# NAILONG WORLD — 奶龍宇宙
非官方非商業粉絲作品。V0.1 interactive prototype.

## Run
Serve this folder with `python -m http.server 8000` and open http://localhost:8000. No build, API key, account, dependencies or paid services are required.

## Publish on GitHub Pages
Create a new public repository named `nailong-world` (do not overwrite an existing project). Upload `index.html`, `app.js`, `.nojekyll`, and this README to main. In Settings > Pages select Deploy from a branch, main, / (root), then Save. Verify the generated URL and permissions. Public publication remains subject to rights-holder permission for character depiction; no supplied photos/videos are bundled. Local media import is available in Archive.

## Architecture
Shared SVG character renderer, UI state and persistence, Web Audio, Canvas sphere projection, pointer interactions and responsive CSS. No frameworks in this version, to eliminate installation and build dependencies. This is a deliberate departure from the proposed React/Three.js stack. The planet is mathematical 3D projection onto Canvas, not a WebGL mesh. The character is an approximate 2.5D illustration, not a rigged model; touch deformation is whole-character squash/stretch, not facial mesh sculpting. The archive accepts local media for the current session only. Fictional lab values are labeled. No official biography asserted.

## Verification / known limitations
`node --check app.js` passed. Chromium browser verification could not run: navigation to both file:// and localhost HTTP returned ERR_BLOCKED_BY_ADMINISTRATOR. No visual or interaction test passes are claimed. Real skeletal animation, true character 360°, IK, fully navigable 3D rooms, and performance benchmarking remain outstanding. No public deployment performed: connector has no create-repository or enable-Pages operation, and no matching repository was found. Review rights before publication.