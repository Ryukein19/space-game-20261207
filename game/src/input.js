/* input.js — keyboard + mouse. Every keyboard action has an on-screen equivalent. */

function canvasPos(evt) {
  const canvas = document.getElementById('game');
  const rect = canvas.getBoundingClientRect();
  const scaleX = VIEW_W / rect.width, scaleY = VIEW_H / rect.height;
  return { x: (evt.clientX - rect.left) * scaleX, y: (evt.clientY - rect.top) * scaleY };
}

function screenToWorld(state, sx, sy) {
  return {
    x: (sx - VIEW_W / 2) / state.cam.zoom + state.cam.x,
    y: (sy - VIEW_H / 2) / state.cam.zoom + state.cam.y
  };
}

function restartGame() {
  const seed = G ? G.seed : 7;
  createGame(seed);
  G.mode = 'playing';
  addLog(G, 'We woke above Mirell. The vault is warm. Seven shores to find.');
}

function beginFromTitle() {
  if (G.mode !== 'title') return;
  G.mode = 'playing';
  ensureAudio();
  playBlip(520, 0.12);
}

function togglePause() {
  if (G.mode === 'playing' || G.mode === 'surface') { G.prevMode = G.mode; G.mode = 'paused'; }
  else if (G.mode === 'paused') { G.mode = G.prevMode; }
}

function toggleHelp() {
  if (G.mode === 'help') { G.mode = G.helpFrom; }
  else if (G.mode === 'playing' || G.mode === 'surface' || G.mode === 'paused') {
    G.helpFrom = G.mode === 'paused' ? G.prevMode : G.mode;
    G.mode = 'help';
  }
}

function openTrade() {
  if (G.mode !== 'playing') return;
  if (!dockedAtHaven(G)) { addLog(G, 'Trade only at Havenlight — fly home first.'); return; }
  G.prevMode = 'playing';
  G.mode = 'trade';
}

function doLandOrLaunch() {
  if (G.mode === 'surface') { launchRover(G); return; }
  if (G.mode !== 'playing') return;
  const near = nearestBody(G, G.ship.x, G.ship.y);
  if (near.kind === 'world' && near.body.solid && near.edge < 200) landRover(G, near.body);
  else if (near.kind === 'world' && !near.body.solid) {
    addLog(G, near.body.id === 'ysolde'
      ? 'Ysolde has no shore to land on — hold E to scoop its storm gas.'
      : 'Nadir has no shore to land on — hold E to survey it from a distance.');
  }
}

function tradeKey(key) {
  if (key === 'Digit1') refuelAtStation(G);
  else if (key === 'Digit2') repairAtStation(G);
  else if (key === 'Digit3') sellCargo(G);
  else if (key === 'Digit4') buyUpgrade(G, 'scanner');
  else if (key === 'Digit5') buyUpgrade(G, 'hull');
  else if (key === 'Digit6') buyUpgrade(G, 'drive');
}

function handleKeyDown(evt) {
  if (!G) return;
  const code = evt.code;
  if (code === 'Tab') { evt.preventDefault(); return; }
  if (evt.repeat) { G.keys[code] = true; return; }
  G.keys[code] = true;

  if (code === 'KeyN') {
    G.muted = !G.muted;
    if (!G.muted) playBlip(520, 0.06);
    return;
  }
  if (code === 'KeyM') {
    G.minimapZoom = G.minimapZoom === 1 ? 2 : 1;
    return;
  }
  if (G.mode === 'trade') {
    if (code === 'KeyR' || code === 'Escape') { G.mode = 'playing'; return; }
    tradeKey(code);
    return;
  }
  if (code === 'KeyH') { toggleHelp(); return; }
  if (G.mode === 'help') {
    if (code === 'Escape' || code === 'Enter') toggleHelp();
    return;
  }
  if (code === 'KeyP' || code === 'Escape') { togglePause(); return; }
  if (G.mode === 'paused') return;
  if (G.mode === 'title') {
    if (code === 'Enter' || code === 'Space') beginFromTitle();
    return;
  }
  if (G.mode === 'victory' || G.mode === 'defeat') {
    if (code === 'KeyR' || code === 'Enter') restartGame();
    return;
  }
  if (code === 'KeyR') {
    if (dockedAtHaven(G)) openTrade();
    return;
  }
  if (code === 'KeyF') { doLandOrLaunch(); return; }
  if (code === 'KeyB') { refineIce(G); return; }
  if (code === 'KeyV') { repairWithOre(G); return; }
}

function handleKeyUp(evt) {
  if (G) G.keys[evt.code] = false;
}

function buttonAt(x, y) {
  for (let i = 0; i < BUTTON_RECTS.length; i++) {
    const b = BUTTON_RECTS[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  }
  return null;
}

function tradeRowAt(x, y) {
  if (x < 404 || x > 876) return -1;
  for (let i = 0; i < 6; i++) {
    if (y >= 206 + i * 44 && y <= 240 + i * 44) return i;
  }
  return -1;
}

function handleClick(evt) {
  if (!G) return;
  const p = canvasPos(evt);
  if (G.mode === 'title') { beginFromTitle(); return; }
  if (G.mode === 'victory' || G.mode === 'defeat') { restartGame(); return; }
  if (G.mode === 'help' || G.mode === 'paused') return;
  if (G.mode === 'trade') {
    const row = tradeRowAt(p.x, p.y);
    if (row === 0) refuelAtStation(G);
    else if (row === 1) repairAtStation(G);
    else if (row === 2) sellCargo(G);
    else if (row === 3) buyUpgrade(G, 'scanner');
    else if (row === 4) buyUpgrade(G, 'hull');
    else if (row === 5) buyUpgrade(G, 'drive');
    else G.mode = 'playing';
    return;
  }
  if (G.mode !== 'playing' && G.mode !== 'surface') return;
  const btn = buttonAt(p.x, p.y);
  if (btn === 'scan') { G.scanHeld = true; return; }
  if (btn === 'land') { doLandOrLaunch(); return; }
  if (btn === 'refine') { refineIce(G); return; }
  if (btn === 'trade') { openTrade(); return; }
  if (G.mode !== 'playing') return;
  /* Click a world / station / point in space: plot an autopilot course. */
  const w = screenToWorld(G, p.x, p.y);
  const near = nearestBody(G, w.x, w.y);
  if (near.kind === 'world' && near.edge < 60) {
    plotCourseTo(G, near.body.x, near.body.y, near.body.id, near.body.name);
  } else if (near.kind === 'haven' && near.edge < 60) {
    plotCourseTo(G, G.haven.x, G.haven.y, 'haven', 'Havenlight Station');
  } else {
    plotCourseTo(G, w.x, w.y, null, 'open space');
  }
}

function handleMouseDown(evt) {
  if (!G) return;
  const p = canvasPos(evt);
  if ((G.mode === 'playing' || G.mode === 'surface') && buttonAt(p.x, p.y) === 'scan') {
    G.scanHeld = true;
  }
}

function handleMouseUp(evt) {
  if (G) G.scanHeld = false;
}

function bindInput() {
  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);
  const canvas = document.getElementById('game');
  canvas.addEventListener('click', handleClick);
  canvas.addEventListener('mousedown', handleMouseDown);
  window.addEventListener('mouseup', handleMouseUp);
  canvas.addEventListener('contextmenu', function (evt) {
    evt.preventDefault();
    if (G && G.mode === 'playing') cancelCourse(G);
  });
}
