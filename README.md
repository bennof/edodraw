# edodraw

A freehand drawing layer for any element, with its own toolbar: pen colours
plus a colour picker, a pen-width slider, eraser and *clear all*, for mouse, touch and pen. Drawings are kept per page
(any key you choose) and can be saved in `localStorage`. No dependencies.
[edodeck](https://github.com/bennof/edodeck) uses it for drawing on slides.

## Use

```html
<link rel="stylesheet" href="dist/edodraw.css">
<div id="board" style="position: relative">…</div>
<script src="dist/edodraw.global.js"></script>
<script>
  const layer = new EdoDraw.DrawLayer(document.getElementById('board'), {
    storageKey: 'my-lesson',   // save in localStorage; leave out to keep nothing
    width: 1280, height: 720,  // drawing size; default: the element's size
  });
  layer.show('page-1');        // draw the saved drawing of this page
  button.onclick = () => layer.setActive(!layer.isActive());
  // switching pages:
  layer.save('page-1');
  layer.show('page-2');
</script>
```

or as a module: `import { DrawLayer } from 'edodraw'` and `edodraw/style.css`.

The layer adds a `<canvas class="edodraw-canvas">` and a
`<div class="edodraw-toolbar">` to the element. The canvas covers it
completely, so the element must be positioned (`relative` or `absolute`).
While drawing is off, the canvas lets every click and scroll through to the
content; `setActive(true)` puts the class `edodraw-active` on the element,
which turns on the canvas and shows the toolbar. A button to switch drawing on
and off is up to the page.

## API

| | |
|---|---|
| `new DrawLayer(element, options)` | Options: `storageKey`, `colors` (default red, yellow, blue, white, black; the first is selected), `penWidth` (default 5), `width`/`height` (drawing size), `toolbar: false` (no toolbar), `canvas` (use an existing canvas). |
| `setActive(on)`, `isActive()` | Drawing on or off. |
| `setColor(color)`, `getColor()` | Pen colour, any CSS colour (the picker shows `#rrggbb` and `#rgb`). |
| `setWidth(width)`, `getWidth()` | Pen width in canvas units, 1–30 (`PEN_WIDTH_RANGE`). |
| `setErasing(on)`, `isErasing()` | The eraser (fixed width). |
| `save(key)` | Saves the canvas as the drawing of page `key`. |
| `show(key)` | Clears the canvas and draws the saved drawing of `key`. |
| `forget(key)` | Deletes the drawing of `key`. |
| `get(key)` | The drawing of `key` as a PNG data URL, e.g. for printing. |
| `clear()` | Clears the canvas; the saved drawing stays until the next `save`. |
| `resize(width, height)` | New drawing size (clears the canvas). |
| `destroy()` | Removes canvas, toolbar and listeners; saved drawings stay. |

Saved as `localStorage[storageKey] = {"pages": {key: "data:image/png…"}}`.
If storage is blocked or full, drawing still works, it is just not kept.

## Styling

The toolbar sits at the top right: the colour swatches, a rainbow swatch that
opens the browser's colour picker (the chosen colour shows in its centre), the
pen-width slider with a dot showing the stroke as it will appear on screen,
then eraser and *clear all*. Custom properties on the element (or above):

| | |
|---|---|
| `--edodraw-z` | Stacking level of the canvas (default 25; the toolbar is 5 above). |
| `--edodraw-toolbar-scale` | Scale of the toolbar, e.g. to keep its size in a scaled element. |
| `--edodraw-bg`, `--edodraw-fg`, `--edodraw-accent` | Toolbar background, icon colour, active tool. |

The toolbar's labels are English or German, following the closest `lang`
attribute. In print, canvas and toolbar are hidden; print `get(key)` as an
image if the drawing should appear.

Demo: [`examples/demo.html`](examples/demo.html) (`npm run build` first, or `npm run dev`).

## Development

```
npm install
npm run dev        # build on change, serve http://127.0.0.1:8084/examples/demo.html
npm test
npm run build      # dist/: edodraw.global.js, edodraw.esm.js, edodraw.css, types
```

The code was moved out of edodeck (`src/features/annotate.ts`,
`annotateToolbar.ts`, `styles/annotate.css`, as of edodeck 73b6c30).

## License

Copyright © 2026 Benjamin Benno Falkner. Released under the [MIT License](LICENSE).
