// Copyright (c) 2026 Benjamin Benno Falkner
// SPDX-License-Identifier: MIT

// Toolbar labels, English and German. The language follows the closest
// [lang] attribute above the container (e.g. <html lang="de">).

export interface Strings {
  pen: string;
  eraser: string;
  clearAll: string;
  customColor: string;
  penWidth: string;
}

const EN: Strings = { pen: 'Pen colour', eraser: 'Eraser', clearAll: 'Clear all', customColor: 'Choose a colour', penWidth: 'Pen width' };
const DE: Strings = { pen: 'Stiftfarbe', eraser: 'Radierer', clearAll: 'Alles löschen', customColor: 'Farbe wählen', penWidth: 'Stiftbreite' };

export function stringsFor(el: Element): Strings {
  const lang = el.closest('[lang]')?.getAttribute('lang')?.trim() ?? '';
  return /^de(?:-|$)/i.test(lang) ? DE : EN;
}
