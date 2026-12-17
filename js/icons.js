// Icon-first HUD: lucide-style stroke icons (adapted from the parts-library svg-icon-set style) + filled unit silhouettes.
const S = {
  metal: '<path d="M6 3h12l4 6-10 13L2 9Z"/><path d="M11 3 8 9l4 13 4-13-3-6"/><path d="M2 9h20"/>',
  energy: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  worker: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>',
  army: '<polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" x2="19" y1="19" y2="13"/><line x1="16" x2="20" y1="16" y2="20"/><line x1="19" x2="21" y1="21" y2="19"/><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5"/><line x1="5" x2="9" y1="14" y2="18"/><line x1="7" x2="4" y1="17" y2="20"/><line x1="3" x2="5" y1="19" y2="21"/>',
  boom: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
  turtle: '<path d="M20 13c0 5-3.5 7.5-8 10.5C7.5 20.5 4 18 4 13V6a2 2 0 0 1 2-2c2 0 5-1 6-2 1 1 4 2 6 2a2 2 0 0 1 2 2z"/><path d="M9 12h6"/><path d="M12 9v6"/>',
  tech: '<path d="M10 2v7.5a2 2 0 0 1-.2.9L4.7 20.5a1 1 0 0 0 .9 1.5h12.8a1 1 0 0 0 .9-1.5l-5.1-10.1a2 2 0 0 1-.2-.9V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/>',
  war: '<path d="M2 20a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8l-7 5V8l-7 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M17 18h1"/><path d="M12 18h1"/><path d="M7 18h1"/>',
  rush: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/><path d="M2 4h4"/><path d="M1 8h3"/>',
  raid: '<path d="M3 17c4 0 5-10 10-10h8"/><path d="m17 3 4 4-4 4"/><circle cx="4" cy="19" r="2"/>',
  hold: '<path d="M20 13c0 5-3.5 7.5-8 10.5C7.5 20.5 4 18 4 13V6a2 2 0 0 1 2-2c2 0 5-1 6-2 1 1 4 2 6 2a2 2 0 0 1 2 2z"/>',
  push: '<path d="m6 17 5-5-5-5"/><path d="m13 17 5-5-5-5"/>',
  counter: '<circle cx="12" cy="12" r="10"/><line x1="22" x2="18" y1="12" y2="12"/><line x1="6" x2="2" y1="12" y2="12"/><line x1="12" x2="12" y1="6" y2="2"/><line x1="12" x2="12" y1="22" y2="18"/><circle cx="12" cy="12" r="2"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',
  noflag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/><line x1="2" y1="2" x2="22" y2="22"/>',
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  pause: '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  fast: '<polygon points="13 19 22 12 13 5 13 19"/><polygon points="2 19 11 12 2 5 2 19"/>',
  sound: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>',
  mute: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  replay: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  crown: '<path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14"/>',
  eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  skull: '<circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><path d="M8 20v2h8v-2"/><path d="m12.5 17-.5-1-.5 1h1z"/><path d="M16 20a2 2 0 0 0 1.56-3.25 8 8 0 1 0-11.12 0A2 2 0 0 0 8 20"/>',
  tap: '<path d="M9 9V4.5a1.5 1.5 0 0 1 3 0V12"/><path d="M12 11.5V10a1.5 1.5 0 0 1 3 0v2"/><path d="M15 11.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L3.5 14a1.5 1.5 0 0 1 2.5-1.6L9 15"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  zoomout: '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/>',
  gov: '<path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14"/>',
};
const F = { // filled unit silhouettes (24x24)
  trooper: '<rect x="9" y="2" width="6" height="5" rx="1"/><rect x="7" y="8" width="10" height="7" rx="1"/><rect x="8" y="15" width="3" height="7"/><rect x="13" y="15" width="3" height="7"/><rect x="17" y="9" width="5" height="2"/>',
  raider: '<path d="M2 15 L6 9 H18 L22 15 Z"/><rect x="9" y="6" width="6" height="3" rx="1"/><rect x="3" y="16" width="18" height="2" opacity=".6"/>',
  mech: '<rect x="6" y="4" width="12" height="8" rx="1"/><rect x="2" y="5" width="4" height="3"/><rect x="18" y="5" width="4" height="3"/><rect x="7" y="12" width="3" height="8"/><rect x="14" y="12" width="3" height="8"/><rect x="5" y="20" width="6" height="2"/><rect x="13" y="20" width="6" height="2"/>',
  siege: '<rect x="3" y="15" width="18" height="5" rx="2"/><rect x="6" y="10" width="10" height="5"/><path d="M12 11 L21 3 L22.5 4.5 L14 13 Z"/>',
  worker: '<rect x="5" y="8" width="14" height="7" rx="2"/><rect x="8" y="5" width="8" height="3"/><rect x="9" y="10" width="6" height="2" fill="#5ff2ff"/><rect x="2" y="11" width="3" height="2"/><rect x="19" y="11" width="3" height="2"/><rect x="9" y="16" width="6" height="2"/>',
};
export function ic(name, cls = '') {
  if (F[name]) return '<svg class="ic ' + cls + '" viewBox="0 0 24 24" fill="currentColor">' + F[name] + '</svg>';
  return '<svg class="ic ' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' + (S[name] || '') + '</svg>';
}
