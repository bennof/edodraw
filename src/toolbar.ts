// Copyright (c) 2026 Benjamin Benno Falkner
// SPDX-License-Identifier: MIT

import { stringsFor } from './strings';

const SVG_NS = 'http://www.w3.org/2000/svg';

type Shape = [tag: string, attrs: Record<string, string>];

const ICONS: Record<'eraser' | 'clear', Shape[]> = {
  eraser: [['path', { d: 'M20 20H8l-6-6a2 2 0 0 1 0-2.8l9-9a2 2 0 0 1 2.8 0l6 6a2 2 0 0 1 0 2.8L13 18' }]],
  clear: [
    ['polyline', { points: '3 6 5 6 21 6' }],
    ['path', { d: 'M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6' }],
  ],
};

export interface ToolbarActions {
  color(color: string): void;
  width(width: number): void;
  eraser(): void;
  clear(): void;
}

export interface Toolbar {
  element: HTMLElement;
  /** Show the current tool: a colour, or the eraser (null). */
  select(color: string | null): void;
  /** Show the current pen width; `shown` is its size on screen in CSS pixels. */
  setWidth(width: number, shown: number): void;
}

/**
 * The toolbar shown while drawing: colour swatches, a colour picker for any
 * other colour, a pen-width slider with a preview dot, eraser, clear all.
 */
export function createToolbar(
  container: HTMLElement,
  colors: string[],
  widthRange: [min: number, max: number],
  actions: ToolbarActions,
  signal: AbortSignal
): Toolbar {
  const doc = container.ownerDocument;
  const t = stringsFor(container);

  const icon = (shapes: Shape[]): SVGSVGElement => {
    const svg = doc.createElementNS(SVG_NS, 'svg');
    for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
    for (const [tag, attrs] of shapes) {
      const node = doc.createElementNS(SVG_NS, tag);
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
      svg.appendChild(node);
    }
    return svg;
  };
  const labelled = <T extends HTMLElement>(node: T, label: string): T => {
    node.setAttribute('aria-label', label);
    node.title = label;
    return node;
  };
  const button = (className: string, label: string, onClick: () => void): HTMLButtonElement => {
    const b = labelled(doc.createElement('button'), label);
    b.type = 'button';
    b.className = className;
    b.addEventListener('click', onClick, { signal });
    return b;
  };

  const element = doc.createElement('div');
  element.className = 'edodraw-toolbar';

  const swatches = colors.map((color) => {
    const b = button('edodraw-swatch', `${t.pen} ${color}`, () => actions.color(color));
    b.dataset.color = color;
    b.style.background = color;
    return b;
  });

  // Any other colour: the browser's own picker, shown as a rainbow swatch
  // (the chosen colour appears in its centre).
  const picker = labelled(doc.createElement('label'), t.customColor);
  picker.className = 'edodraw-swatch edodraw-picker';
  const pickerInput = doc.createElement('input');
  pickerInput.type = 'color';
  pickerInput.addEventListener('input', () => actions.color(pickerInput.value), { signal });
  picker.appendChild(pickerInput);

  // Pen width: slider plus a dot that shows colour and width.
  const width = labelled(doc.createElement('div'), t.penWidth);
  width.className = 'edodraw-width';
  const slider = doc.createElement('input');
  slider.type = 'range';
  slider.min = String(widthRange[0]);
  slider.max = String(widthRange[1]);
  slider.step = '1';
  slider.setAttribute('aria-label', t.penWidth);
  slider.addEventListener('input', () => actions.width(Number(slider.value)), { signal });
  const dot = doc.createElement('span');
  dot.className = 'edodraw-width-dot';
  const preview = doc.createElement('span');
  preview.className = 'edodraw-width-preview';
  preview.setAttribute('aria-hidden', 'true');
  preview.appendChild(dot);
  width.append(slider, preview);

  const eraser = button('edodraw-tool', t.eraser, () => actions.eraser());
  eraser.appendChild(icon(ICONS.eraser));
  const clear = button('edodraw-tool', t.clearAll, () => actions.clear());
  clear.appendChild(icon(ICONS.clear));

  const separator = (): HTMLElement => {
    const s = doc.createElement('span');
    s.className = 'edodraw-separator';
    return s;
  };
  element.append(...swatches, picker, separator(), width, separator(), eraser, clear);

  // input[type=color] only takes #rrggbb
  const hex = (color: string): string | null => {
    if (/^#[0-9a-f]{6}$/i.test(color)) return color.toLowerCase();
    const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(color);
    return short ? `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`.toLowerCase() : null;
  };

  return {
    element,
    select(color) {
      const preset = swatches.find((s) => s.dataset.color === color);
      swatches.forEach((s) => s.classList.toggle('active', s === preset));
      picker.classList.toggle('active', color !== null && !preset);
      eraser.classList.toggle('active', color === null);
      if (color !== null) {
        const value = hex(color);
        if (value) pickerInput.value = value;
        dot.style.background = color;
      }
      if (color !== null && !preset) picker.style.setProperty('--edodraw-picked', color);
    },
    setWidth(w, shown) {
      slider.value = String(w);
      dot.style.width = dot.style.height = `${Math.max(2, Math.round(shown))}px`;
    },
  };
}
