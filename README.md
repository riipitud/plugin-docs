# HLSLens documentation

The documentation site for HLSLens. It is plain HTML and CSS with no framework,
build step or third-party code. Everything lives in `docs/`:

```text
docs/
├── index.html          Overview
├── *.html              One file per page (installation.html, bloom.html, ...)
├── style.css           All styling (colours are at the top)
└── assets/
    ├── favicon.png
    ├── placeholder.svg
    └── images/
```

## Preview locally

Open `docs/index.html` in a browser. That's it.

## Publishing

Pushing to `main` publishes `docs/` to GitHub Pages via
`.github/workflows/deploy.yml`. In the repository settings, under
**Pages → Build and deployment**, the source must be **GitHub Actions**.

## Adding an image

Each image spot shows `assets/placeholder.svg` with a comment above it, for example:

```html
<!-- Replace with: assets/images/lens-flares/scene.png -->
<img src="assets/placeholder.svg" alt="A night scene with HLSLens lens flares">
```

Put your image at that path inside `docs/` and change the `src`.

## Adding a page

1. Copy `halation.html` and rename it, e.g. `tonemapper.html`.
2. Change the `<title>`, the description, the `<h1>` and the content.
3. Add a link to the new page in the sidebar `<nav class="sidebar">` of **every** page,
   and to the list on `index.html`.
4. Update the Previous / Next links at the bottom of the neighbouring pages.
