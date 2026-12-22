# HLSLens documentation

The documentation site for HLSLens. It is plain HTML and CSS with no framework,
build step or third-party code. Everything lives in `docs/`:

```text
docs/
├── index.html          Front page
├── home.css            Styling for the front page only
├── home.js             Swaps the collage pictures (list and timing are at the top)
├── overview.html       First page of the documentation
├── *.html              One file per page (installation.html, bloom.html, ...)
├── style.css           All styling (colours are at the top)
├── figures.js          Before/after sliders
└── assets/
    ├── brand/          Goggles logo, favicon, characters
    ├── collage/        Pictures for the front page, 1120 x 630
    ├── fonts/          IBM Plex Sans and Mono (SIL Open Font License)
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
   and to the list on `overview.html`.
4. Update the Previous / Next links at the bottom of the neighbouring pages.

## Gallery

`gallery.html` is still here but nothing links to it until its images are in. To bring it
back, add it to the sidebar of every page, to `overview.html`, and to the Previous / Next
links on `troubleshooting.html` and `about.html`.

## After changing the CSS

Browsers keep old copies of CSS files for a while. When you change `style.css`, raise the
number in `style.css?v=2` on every page so visitors get the new one right away.
