/* ----- One family of symbols for the whole site -----
   Every symbol sits on the same 24 grid with the same line, and has a soft tint inside it (class "f").
   Colours come from the page (--ic for the line, --ic-f for the tint), so light and dark both work,
   and there are no shadows or gradients to draw, which keeps phones quick. */
const IC = {
  sun: '<circle class="f" cx="12" cy="12" r="4.4"/><path d="M12 2.6v2.1M12 19.3v2.1M2.6 12h2.1M19.3 12h2.1M5.35 5.35l1.5 1.5M17.15 17.15l1.5 1.5M5.35 18.65l1.5-1.5M17.15 6.85l1.5-1.5"/>',
  folder: '<path class="f" d="M3.2 7.4c0-1.4 1-2.4 2.4-2.4h3.3c.7 0 1.3.3 1.8.8l1.3 1.5h6.4c1.4 0 2.4 1 2.4 2.4v7c0 1.4-1 2.4-2.4 2.4H5.6c-1.4 0-2.4-1-2.4-2.4z"/><path d="M3.4 11h17.2"/>',
  chart3: '<rect class="f" x="3.6" y="13" width="4.2" height="7.4" rx="1.4"/><rect class="f" x="9.9" y="9" width="4.2" height="11.4" rx="1.4"/><rect class="f" x="16.2" y="3.6" width="4.2" height="16.8" rx="1.4"/>',
  chat3: '<path class="f" d="M5.9 3.8h8.2c1.6 0 2.8 1.2 2.8 2.8v4.6c0 1.6-1.2 2.8-2.8 2.8H8.9l-3 2.5c-.5.4-1.1.1-1.1-.5v-2.2C3.7 13.4 3.1 12.4 3.1 11.2V6.6c0-1.6 1.2-2.8 2.8-2.8z"/><path d="M19.7 8.8c.8.5 1.3 1.3 1.3 2.3v4.6c0 1.2-.7 2.2-1.7 2.6v1.9c0 .6-.7.9-1.1.5l-2.6-2.2h-4.4c-.7 0-1.3-.2-1.8-.6"/>',
  coin3: '<circle class="f" cx="12" cy="12" r="8.8"/><path d="M14.9 9.1c-.5-.9-1.5-1.4-2.8-1.4-1.7 0-2.9.8-2.9 2.1 0 3 5.9 1.3 5.9 4.3 0 1.3-1.3 2.2-3.1 2.2-1.4 0-2.5-.6-3-1.6M12 6v1.7M12 16.3V18"/>',
  search: '<circle class="f" cx="10.8" cy="10.8" r="6.8"/><path d="M15.8 15.8l4.8 4.8"/>',
  bell: '<path class="f" d="M12 3.2c-3.4 0-5.8 2.5-5.8 5.8v3.3l-1.7 2.9c-.5.8.1 1.8 1 1.8h13c.9 0 1.5-1 1-1.8l-1.7-2.9V9c0-3.3-2.4-5.8-5.8-5.8z"/><path d="M9.7 20c.5.7 1.3 1.1 2.3 1.1s1.8-.4 2.3-1.1"/>',
  person: '<circle class="f" cx="12" cy="8" r="4.2"/><path class="f" d="M4.2 20.4c.5-3.9 3.7-6 7.8-6s7.3 2.1 7.8 6z"/>',
  building: '<path class="f" d="M4.2 20.4V5.6c0-1 .8-1.8 1.8-1.8h6.2c1 0 1.8.8 1.8 1.8v14.8z"/><path class="f" d="M14 9.4h4c1 0 1.8.8 1.8 1.8v9.2H14z"/><path d="M7.6 8h3M7.6 12h3M7.6 16h3M2.8 20.4h18.4"/>',
  gear: '<path class="f" d="M10.3 3.3h3.4l.5 2.3 1.7 1 2.3-.7 1.7 2.9-1.7 1.6v2l1.7 1.6-1.7 2.9-2.3-.7-1.7 1-.5 2.3h-3.4l-.5-2.3-1.7-1-2.3.7-1.7-2.9 1.7-1.6v-2L4.1 8.8l1.7-2.9 2.3.7 1.7-1z" transform="translate(0 .6)"/><circle class="k" cx="12" cy="12" r="2.7"/>',
  help: '<circle class="f" cx="12" cy="12" r="8.8"/><path d="M9.5 9.5c.2-1.3 1.2-2.1 2.6-2.1 1.5 0 2.5.9 2.5 2.2 0 1.9-2.6 2-2.6 3.9M12 16.7v.01"/>',
  flag: '<path class="f" d="M5.4 4.4h12.2c.7 0 1.1.8.7 1.3L15.7 9l2.6 3.3c.4.5 0 1.3-.7 1.3H5.4z"/><path d="M5.4 3.2v17.6"/>',
  bulb: '<path class="f" d="M12 2.9a6.6 6.6 0 0 0-4 11.8c.8.6 1.3 1.4 1.3 2.3h5.4c0-.9.5-1.7 1.3-2.3A6.6 6.6 0 0 0 12 2.9z"/><path d="M9.7 20.6h4.6M12 17v-4.4M10 10.8l2 1.8 2-1.8"/>',
  install: '<rect class="f" x="6.4" y="2.8" width="11.2" height="18.4" rx="2.8"/><path d="M12 7.4v6.2M9.5 11.4l2.5 2.4 2.5-2.4M10.9 18h2.2"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.4-5.7M20.2 3.6v4.3h-4.3"/>',
  doc: '<path class="f" d="M7.4 2.9h6.3l4.9 4.9v11c0 1.3-1 2.3-2.3 2.3H7.4c-1.3 0-2.3-1-2.3-2.3V5.2c0-1.3 1-2.3 2.3-2.3z"/><path d="M13.5 3.1v4.8h4.9M8.6 12.4h6.6M8.6 16.2h4.4"/>',
  sheet: '<rect class="f" x="4.2" y="3.4" width="15.6" height="17.2" rx="2.8"/><path d="M8 8.3l.9.9 1.7-1.8M8 13l.9.9 1.7-1.8M13.4 8.4h3M13.4 13.1h3M8.2 17h8.2"/>',
  pencil: '<path class="f" d="M15.6 4.4a2 2 0 0 1 2.8 0l1.2 1.2a2 2 0 0 1 0 2.8L9 19l-4.8 1 1-4.8z"/><path d="M13.4 6.6l4 4"/>',
  star: '<path class="f" d="M12 3.2l2.7 5.5 6 .9-4.3 4.2 1 6L12 17l-5.4 2.8 1-6L3.3 9.6l6-.9z"/>',
  spark: '<path class="f" d="M10.4 3.6l1.9 5.2 5.2 1.9-5.2 1.9-1.9 5.2-1.9-5.2-5.2-1.9 5.2-1.9z"/><path d="M18.4 15.2v5.2M15.8 17.8H21"/>',
  cal3: '<rect class="f" x="3.6" y="5" width="16.8" height="15.6" rx="3"/><path d="M3.8 10h16.4M8.2 3.2v3.4M15.8 3.2v3.4M8 14h.01M12 14h.01M16 14h.01M8 17.2h.01M12 17.2h.01"/>',
  receipt3: '<path class="f" d="M5.4 3.2h13.2v17.6l-2.2-1.5-2.2 1.5-2.2-1.5-2.2 1.5-2.2-1.5-2.2 1.5z"/><path d="M8.8 8h6.4M8.8 11.8h6.4M8.8 15.4h3.4"/>',
  target3: '<circle class="f" cx="12" cy="12" r="8.8"/><circle cx="12" cy="12" r="4.8"/><circle class="k" cx="12" cy="12" r="1"/>',
  check3: '<circle class="f" cx="12" cy="12" r="8.8"/><path d="M8.3 12.3l2.6 2.5 4.9-5.2"/>',
  hold3: '<circle class="f" cx="12" cy="12" r="8.8"/><path d="M9.8 9v6M14.2 9v6"/>',
  brief: '<rect class="f" x="3.2" y="7.2" width="17.6" height="12.8" rx="2.8"/><path d="M8.6 7.2V6c0-1.2.8-2 2-2h2.8c1.2 0 2 .8 2 2v1.2M3.4 12.6h17.2M12 11.6v2"/>',
  mic: '<rect class="f" x="8.8" y="2.9" width="6.4" height="11.6" rx="3.2"/><path d="M5.4 11.4c0 3.6 2.9 6.3 6.6 6.3s6.6-2.7 6.6-6.3M12 17.7v3.2M9.2 20.9h5.6"/>',
  camera: '<path class="f" d="M5.6 6.8h2l1.1-1.9c.3-.6.8-.9 1.4-.9h3.8c.6 0 1.1.3 1.4.9l1.1 1.9h2c1.4 0 2.4 1 2.4 2.4v7.9c0 1.4-1 2.4-2.4 2.4H5.6c-1.4 0-2.4-1-2.4-2.4V9.2c0-1.4 1-2.4 2.4-2.4z"/><circle cx="12" cy="13" r="3.6"/>',
  image: '<rect class="f" x="3.4" y="4.2" width="17.2" height="15.6" rx="3"/><circle cx="8.6" cy="9.3" r="1.6"/><path d="M3.8 17l4.3-4 3 2.7 3.8-4 5.3 4.9"/>',
  lock: '<rect class="f" x="4.6" y="10.2" width="14.8" height="10.4" rx="2.8"/><path d="M8 10.2V7.4c0-2.4 1.6-4.2 4-4.2s4 1.8 4 4.2v2.8M12 14.2v2.4"/>',
  users: '<circle class="f" cx="9" cy="8.4" r="3.7"/><path class="f" d="M2.6 19.8c.4-3.6 2.9-5.5 6.4-5.5s6 1.9 6.4 5.5z"/><path d="M15.4 4.9c1.8.2 3.1 1.6 3.1 3.5s-1.3 3.3-3.1 3.5M17.6 14.7c2.1.7 3.5 2.4 3.8 5.1"/>',
  globe: '<circle class="f" cx="12" cy="12" r="8.8"/><path d="M3.4 12h17.2M12 3.2c2.4 2.4 3.6 5.3 3.6 8.8s-1.2 6.4-3.6 8.8c-2.4-2.4-3.6-5.3-3.6-8.8s1.2-6.4 3.6-8.8z"/>',
  quiz: '<rect class="f" x="4.2" y="3.4" width="15.6" height="17.2" rx="2.8"/><path d="M9.7 9.6c.2-1.3 1.1-2 2.4-2s2.3.8 2.3 2.1c0 1.7-2.4 1.9-2.4 3.6M12 16.4v.01"/>',
  call: '<path class="f" d="M7.2 3.6l1.9.1c.6 0 1 .4 1.2 1l.8 2.7c.1.5 0 1-.4 1.4L9.4 10c1 2 2.6 3.6 4.6 4.6l1.2-1.3c.4-.4.9-.5 1.4-.4l2.7.8c.6.2 1 .6 1 1.2l.1 1.9c0 2-1.4 3.6-3.4 3.6C10 20.4 3.6 14 3.6 7c0-2 1.6-3.4 3.6-3.4z"/>',
  info3: '<circle class="f" cx="12" cy="12" r="8.8"/><path d="M12 11.2v5M12 7.8v.01"/>'
};
function ico3d(n, s = 26) { return IC[n] ? `<svg class="i3 duo" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>` : "" }
// the five places in the side bar are written in page.html, with the same drawings
