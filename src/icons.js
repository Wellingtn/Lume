// Ícones de traço, 24×24, desenhados para este app.
const P = {
  back: '<path d="M15 5l-7 7 7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  page1: '<rect x="7" y="4" width="10" height="16" rx="1.5"/>',
  page2: '<rect x="3" y="5" width="8.5" height="14" rx="1.2"/><rect x="12.5" y="5" width="8.5" height="14" rx="1.2"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  hand: '<path d="M8 13V6.5a1.5 1.5 0 013 0V12M11 11V4.5a1.5 1.5 0 013 0V12M14 11.5V6a1.5 1.5 0 013 0v7.5c0 4-2.5 6.5-6 6.5-2.6 0-4.2-1.3-5.6-3.4L3.9 13.8a1.5 1.5 0 012.5-1.6L8 14"/>',
  pen: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 013 3L8 19z"/><path d="M14.5 6.5l3 3"/>',
  highlighter: '<path d="M9 15l-2.5 2.5L4 20h5l1.5-1.5M9 15l6.5-9.5a2 2 0 012.8-.4l.6.4a2 2 0 01.5 2.8L13 15z"/><path d="M9 15l4 0"/>',
  strike: '<path d="M4 12h16"/><path d="M7 7.5C7.6 5.6 9.5 4.5 12 4.5c2.6 0 4.4 1.1 4.9 3M7.5 16.5c.6 2 2.4 3 4.8 3 2.7 0 4.7-1.3 4.7-3.4"/>',
  eraser: '<path d="M8.5 20H20M4.6 14.6l9.2-9.2a2 2 0 012.8 0l3 3a2 2 0 010 2.8L11.6 19.2a2.7 2.7 0 01-3.8 0l-3.2-3.2a1 1 0 010-1.4z"/><path d="M9 10l5 5"/>',
  note: '<path d="M5 4h14v10l-6 6H5z"/><path d="M13 20v-6h6"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 000 12h3"/>',
  restore: '<path d="M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.8L3 8"/><path d="M3 3v5h5"/><path d="M12 8v4l3 2"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3"/>',
  dots: '<circle cx="5.5" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.7" fill="currentColor" stroke="none"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  rename: '<path d="M4 20h4L19 9a2.8 2.8 0 00-4-4L4 16z"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  sun: '<circle cx="12" cy="12" r="3.6"/><path d="M12 3v2M12 19v2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M3 12h2M19 12h2M5.6 18.4L7 17M17 7l1.4-1.4"/>',
  lamp: '<path d="M8.5 3.5h7L19 11H5z"/><path d="M12 11v8.5M8 20.5h8"/><path d="M9.5 14.5l-1 1.5M14.5 14.5l1 1.5" opacity=".55"/>',
  focus: '<rect x="8.5" y="7" width="7" height="10" rx="1"/><path d="M3.5 8.5v-4h4M20.5 8.5v-4h-4M3.5 15.5v4h4M20.5 15.5v4h-4"/>',
  theme: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 000 16z" fill="currentColor"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  chevron: '<path d="M6 9l6 6 6-6"/>',
  reading: '<path d="M12 6.5C9.6 5 6.6 4.6 3.5 5.2v13.3c3.1-.6 6.1-.2 8.5 1.3 2.4-1.5 5.4-1.9 8.5-1.3V5.2C17.4 4.6 14.4 5 12 6.5z"/><path d="M12 6.5v13.3"/>',
  books: '<path d="M4 5h4v14H4zM10 5h4v14h-4zM16.5 5.5l3.5 1-3 13-3.5-1z"/>',
  fresh: '<path d="M6.5 4H18v16H6.5A1.5 1.5 0 015 18.5v-13A1.5 1.5 0 016.5 4z"/><path d="M5 17.5A1.5 1.5 0 016.5 16H18"/>',
  done: '<circle cx="12" cy="12" r="8"/><path d="M8.5 12.2l2.3 2.3 4.7-4.9"/>',
  chart: '<path d="M4 20h16"/><path d="M7 16v-5M12 16V6M17 16v-8"/>',
  flame: '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.3 2.3-5.4 3.6-7.6.6 1.6 1.6 2.6 2.6 3 .2-3 1.3-5.6 3.4-7.2-.1 3.1 1.5 5.1 2.7 6.9 1 1.5 1.7 3.1 1.7 4.9 0 3.6-3.6 6.2-7.5 6.2z"/><path d="M12 21c-1.7 0-2.9-1.2-2.9-2.8 0-1.8 1.6-2.8 2.4-4.4.9 1.2 3.4 2.4 3.4 4.4 0 1.6-1.2 2.8-2.9 2.8z"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.2"/><circle cx="12" cy="12" r=".9" fill="currentColor"/>',
  doc: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/>',
  zoomIn: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2M8 11h6M11 8v6"/>',
  zoomOut: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2M8 11h6"/>',
  turn: '<path d="M12 6c-2.5-1.6-5.5-2-8-1.4V19c2.5-.6 5.5-.2 8 1.4"/><path d="M12 6c1.6-1 3.5-1.6 5.5-1.6L20 9v10.4c-2.5-.6-5.5-.2-8 1.4"/><path d="M17.5 4.4V9H20"/>',
  pointer: '<path d="M6 3.5l12 7.2-5.2 1.3 3.1 6.2-2.4 1.2-3.1-6.3L6.5 17z"/>',
  more: '<circle cx="5.5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 016.5 3H20v15H6.5A2.5 2.5 0 004 20.5z"/><path d="M4 20.5A2.5 2.5 0 006.5 23H20v-5"/>',
};

export function icon(name, size = 20) {
  return `<svg class="svg-ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
}

export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => {
    if (!el.firstChild) el.innerHTML = icon(el.dataset.icon);
  });
}
