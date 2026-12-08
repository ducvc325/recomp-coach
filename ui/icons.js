function svgWrap(inner) {
  return `<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}

export const ICONS = {
  dumbbell: svgWrap(
    `<path d="M6.5 6.5v11"/><path d="M17.5 6.5v11"/><path d="M3.5 8.5v7"/><path d="M20.5 8.5v7"/><path d="M6.5 12h11"/><path d="M2 12h1.5"/><path d="M20.5 12H22"/>`
  ),
  clipboard: svgWrap(
    `<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5h6"/><path d="M9 10h6"/><path d="M9 14h6"/><path d="M9 18h4"/>`
  ),
  trend: svgWrap(
    `<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>`
  ),
  sliders: svgWrap(
    `<line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/><circle cx="9" cy="6" r="2" fill="var(--bg-panel)"/><circle cx="15" cy="12" r="2" fill="var(--bg-panel)"/><circle cx="10" cy="18" r="2" fill="var(--bg-panel)"/>`
  ),
  usersSwitch: svgWrap(
    `<path d="M16 3l4 4-4 4"/><path d="M20 7H4"/><path d="M8 21l-4-4 4-4"/><path d="M4 17h16"/>`
  ),
  cloudCheck: svgWrap(
    `<path d="M17.5 19H7a4.5 4.5 0 0 1-.9-8.9A6 6 0 0 1 17.8 9a4 4 0 0 1-.3 10Z"/><path d="m9.5 14.5 2 2 3.5-3.5"/>`
  ),
  cloudWait: svgWrap(
    `<path d="M17.5 19H7a4.5 4.5 0 0 1-.9-8.9A6 6 0 0 1 17.8 9a4 4 0 0 1-.3 10Z"/><path d="M12 11v3l2 1"/>`
  ),
  hardDrive: svgWrap(
    `<rect x="3" y="6" width="18" height="12" rx="2"/><line x1="3" y1="13" x2="21" y2="13"/><circle cx="7" cy="15.5" r="0.8" fill="currentColor"/>`
  ),
  play: svgWrap(
    `<polygon points="7 5 19 12 7 19 7 5" fill="currentColor" stroke="none"/>`
  ),
  stop: svgWrap(
    `<rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor" stroke="none"/>`
  ),
  metronome: svgWrap(
    `<path d="M4 13h3l2.5-6 4 10 2.5-4H20"/>`
  ),
  volume: svgWrap(
    `<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.5a9.5 9.5 0 0 1 0 13"/>`
  ),
  clock: svgWrap(
    `<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/>`
  ),
  edit: svgWrap(
    `<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>`
  ),
  flame: svgWrap(
    `<path d="M12 3c1.5 3 4.5 4.8 4.5 8.5a4.5 4.5 0 1 1-9 0c0-2.1 1.2-3.9 2.5-5.2.3 1.4 1.2 2.2 2 2.2 0-2.2 0-3.8 0-5.5Z"/>`
  ),
  zap: svgWrap(
    `<polygon points="13 2 4 14 11 14 10 22 20 10 13 10 13 2"/>`
  ),
  rotateCcw: svgWrap(
    `<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>`
  ),
  check: svgWrap(
    `<path d="M20 6 9 17l-5-5"/>`
  ),
  alert: svgWrap(
    `<path d="m10.3 3.9-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3.1l-8-14a2 2 0 0 0-3.4 0Z"/><line x1="12" y1="9" x2="12" y2="13"/><circle cx="12" cy="17" r="0.8" fill="currentColor"/>`
  ),
  sun: svgWrap(
    `<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.9 4.9 1.4 1.4"/><path d="m17.7 17.7 1.4 1.4"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.3 17.7-1.4 1.4"/><path d="m19.1 4.9-1.4 1.4"/>`
  ),
  moon: svgWrap(
    `<path d="M12 3a7.5 7.5 0 0 0 9 9 9 9 0 1 1-9-9Z"/>`
  ),
  music: svgWrap(
    `<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>`
  ),
  refresh: svgWrap(
    `<path d="M21 12a9 9 0 0 0-15.5-6.4L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 15.5 6.4L21 16"/><path d="M16 16h5v5"/>`
  ),
  download: svgWrap(
    `<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>`
  ),
  upload: svgWrap(
    `<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>`
  )
};
