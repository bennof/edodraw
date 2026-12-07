// Copyright (c) 2026 Benjamin Benno Falkner
// SPDX-License-Identifier: MIT

import { createToolbar, type Toolbar } from './toolbar';

export const DEFAULT_COLORS = ['#ff5c5c', '#ffd23f', '#6fa8ff', '#ffffff', '#000000'];
export const PEN_WIDTH_RANGE: [min: number, max: number] = [1, 30];
const PEN_WIDTH = 5;
const ERASER_WIDTH = 34;
const LAZY_RADIUS = 14; // canvas units

export interface DrawOptions {
  /** localStorage key for the saved drawings; without it nothing is saved. */
  storageKey?: string;
  /** Pen colours in the toolbar; the first one is selected at the start. */
  colors?: string[];
  /** Pen width at the start in canvas units (default 5; the slider goes from 1 to 30). */
  penWidth?: number;
  /** Drawing size in canvas units (the canvas is stretched over the container).
   * Default: the container's size when the layer is created. */
  width?: number;
  height?: number;
  /** Show the toolbar while drawing (default true). */
  toolbar?: boolean;
  /** Use this canvas instead of creating one. */
  canvas?: HTMLCanvasElement;
}

interface Point {
  x: number;
  y: number;
}

/**
 * Freehand drawing layer over an element (the container), with a toolbar
 * that appears while drawing is on. Drawing uses Pointer Events (mouse,
 * touch, pen); lines are smoothed with a lazy brush (the drawn point lags
 * behind the pointer by LAZY_RADIUS) and quadratic midpoint curves.
 *
 * Drawings are kept per key ("page"): save(key) stores the current canvas,
 * show(key) clears it and draws the saved state of another page. With a
 * storageKey, they are kept in localStorage and survive a reload; storage
 * errors (blocked, full) are ignored, the layer keeps working.
 */
export class DrawLayer {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly toolbar: Toolbar | null;
  private readonly created: Element[] = [];
  private readonly abort = new AbortController();
  private active = false;
  private drawing = false;
  private color: string;
  private penWidth = PEN_WIDTH;
  private erasing = false;
  private brush: Point | null = null;
  private lastMid: Point | null = null;
  private pages: Record<string, string> = {};
  private restoreVersion = 0;

  constructor(private readonly container: HTMLElement, private readonly options: DrawOptions = {}) {
    const colors = options.colors?.length ? options.colors : DEFAULT_COLORS;
    this.color = colors[0]!;

    this.canvas = options.canvas ?? this.add(container.ownerDocument.createElement('canvas'));
    this.canvas.classList.add('edodraw-canvas');
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('edodraw: 2d context unavailable');
    this.ctx = ctx;
    this.resize(options.width ?? (container.clientWidth || 1280), options.height ?? (container.clientHeight || 720));

    this.toolbar = options.toolbar === false ? null : createToolbar(container, colors, PEN_WIDTH_RANGE, {
      color: (c) => this.setColor(c),
      width: (w) => this.setWidth(w),
      eraser: () => this.setErasing(!this.erasing),
      clear: () => this.clear(),
    }, this.abort.signal);
    if (this.toolbar) {
      this.add(this.toolbar.element);
      this.toolbar.select(this.color);
    }
    this.setWidth(options.penWidth ?? PEN_WIDTH);

    this.load();
    this.bindPointerEvents();
  }

  /** Set the drawing size in canvas units (clears the canvas). */
  resize(width: number, height: number): void {
    this.canvas.width = width;
    this.canvas.height = height;
  }

  /** Drawing on: the canvas takes the pointer and the toolbar shows. */
  setActive(on: boolean): void {
    this.active = on;
    this.container.classList.toggle('edodraw-active', on);
    // the canvas may have been resized or scaled while the toolbar was hidden
    if (on) this.showWidth();
  }

  isActive(): boolean {
    return this.active;
  }

  setColor(color: string): void {
    this.color = color;
    this.erasing = false;
    this.toolbar?.select(color);
  }

  /** Pen width in canvas units, limited to 1–30. */
  setWidth(width: number): void {
    const [min, max] = PEN_WIDTH_RANGE;
    this.penWidth = Number.isFinite(width) ? Math.min(max, Math.max(min, Math.round(width))) : PEN_WIDTH;
    this.showWidth();
  }

  getWidth(): number {
    return this.penWidth;
  }

  getColor(): string {
    return this.color;
  }

  setErasing(on: boolean): void {
    this.erasing = on;
    this.toolbar?.select(on ? null : this.color);
  }

  isErasing(): boolean {
    return this.erasing;
  }

  /** Clear the canvas (the saved state stays until the next save). */
  clear(): void {
    this.restoreVersion++;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  /** Save the canvas as the drawing of page `key`. */
  save(key: string): void {
    this.pages[key] = this.canvas.toDataURL('image/png');
    this.persist();
  }

  /** Clear the canvas and draw the saved drawing of page `key`, if any. */
  show(key: string): void {
    this.clear();
    const dataUrl = this.pages[key];
    if (!dataUrl) return;
    const img = new Image();
    const version = this.restoreVersion;
    // a later clear()/show() wins over an image that is still loading
    img.onload = () => { if (version === this.restoreVersion) this.ctx.drawImage(img, 0, 0, this.canvas.width, this.canvas.height); };
    img.src = dataUrl;
  }

  /** Delete the saved drawing of page `key`. */
  forget(key: string): void {
    delete this.pages[key];
    this.persist();
  }

  /** The saved drawing of page `key` as a PNG data URL (e.g. for printing). */
  get(key: string): string | undefined {
    return this.pages[key];
  }

  /** Remove the generated elements and listeners. Saved drawings stay. */
  destroy(): void {
    this.setActive(false);
    this.abort.abort();
    this.created.forEach((node) => node.remove());
  }

  /** The toolbar's dot shows the width as it appears on screen. */
  private showWidth(): void {
    const shown = this.canvas.getBoundingClientRect?.().width;
    this.toolbar?.setWidth(this.penWidth, shown ? (this.penWidth * shown) / this.canvas.width : this.penWidth);
  }

  private add<T extends Element>(node: T): T {
    this.container.appendChild(node);
    this.created.push(node);
    return node;
  }

  private point(e: PointerEvent): Point {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * this.canvas.height,
    };
  }

  private bindPointerEvents(): void {
    const { signal } = this.abort;
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      this.drawing = true;
      this.canvas.setPointerCapture(e.pointerId);
      const p = this.point(e);
      this.brush = { ...p };
      this.lastMid = { ...p };
    }, { signal });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.active || !this.drawing || !this.brush || !this.lastMid) return;
      const p = this.point(e);

      const dx = p.x - this.brush.x;
      const dy = p.y - this.brush.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= LAZY_RADIUS) return;

      const t = (dist - LAZY_RADIUS) / dist;
      this.brush.x += dx * t;
      this.brush.y += dy * t;

      const mid = { x: (this.lastMid.x + this.brush.x) / 2, y: (this.lastMid.y + this.brush.y) / 2 };

      const ctx = this.ctx;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalCompositeOperation = this.erasing ? 'destination-out' : 'source-over';
      ctx.strokeStyle = this.color;
      ctx.lineWidth = this.erasing ? ERASER_WIDTH : this.penWidth;
      ctx.beginPath();
      ctx.moveTo(this.lastMid.x, this.lastMid.y);
      ctx.quadraticCurveTo(this.brush.x, this.brush.y, mid.x, mid.y);
      ctx.stroke();

      this.lastMid = mid;
    }, { signal });

    const stop = (): void => {
      this.drawing = false;
      this.brush = null;
      this.lastMid = null;
    };
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) this.canvas.addEventListener(type, stop, { signal });
  }

  private load(): void {
    const key = this.options.storageKey;
    if (!key) return;
    try {
      const raw = localStorage.getItem(key);
      const pages: unknown = raw ? JSON.parse(raw).pages : undefined;
      if (!pages || typeof pages !== 'object') return;
      for (const [page, value] of Object.entries(pages)) {
        if (typeof value === 'string') this.pages[page] = value;
      }
    } catch {
      this.pages = {};
    }
  }

  private persist(): void {
    const key = this.options.storageKey;
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify({ pages: this.pages }));
    } catch {
      // storage blocked or full: the running session works without saving
    }
  }
}
