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
  eraser(): void;
  clear(): void;
}

export interface Toolbar {
  element: HTMLElement;
  /** Show the current tool: a colour, or the eraser (null). */
  select(color: string | null): void;
}

/** The toolbar shown while drawing: colour swatches, eraser, clear all. */
export function createToolbar(container: HTMLElement, colors: string[], actions: ToolbarActions, signal: AbortSignal): Toolbar {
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
  const button = (className: string, label: string, onClick: () => void): HTMLButtonElement => {
    const b = doc.createElement('button');
    b.type = 'button';
    b.className = className;
    b.setAttribute('aria-label', label);
    b.title = label;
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
  const eraser = button('edodraw-tool', t.eraser, () => actions.eraser());
  eraser.appendChild(icon(ICONS.eraser));
  const clear = button('edodraw-tool', t.clearAll, () => actions.clear());
  clear.appendChild(icon(ICONS.clear));
  element.append(...swatches, eraser, clear);

  return {
    element,
    select(color) {
      swatches.forEach((s) => s.classList.toggle('active', s.dataset.color === color));
      eraser.classList.toggle('active', color === null);
    },
  };
}
