/* render.js — all drawing: starfield, planets, ship, rover, HUD, panels, overlays. */

const BUTTON_RECTS = [
  { id: 'scan',   x: 420, y: 656, w: 100, h: 28, label: 'SCAN  [E]' },
  { id: 'land',   x: 530, y: 656, w: 110, h: 28, label: 'LAND  [F]' },
  { id: 'refine', x: 650, y: 656, w: 110, h: 28, label: 'REFINE  [B]' },
  { id: 'trade',  x: 770, y: 656, w: 110, h: 28, label: 'TRADE  [R]' }
];
let TRAIL = [];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function text(ctx, s, x, y, size, color, weight, align) {
  ctx.font = (weight || '') + ' ' + size + 'px ' + FONT;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

function worldToScreen(state, wx, wy) {
  return {
    x: (wx - state.cam.x) * state.cam.zoom + VIEW_W / 2,
    y: (wy - state.cam.y) * state.cam.zoom + VIEW_H / 2
  };
}

function updateCamera(state) {
  const target = state.mode === 'surface' ? null : state.ship;
  if (target) {
    state.cam.x = lerp(state.cam.x, target.x, 0.08);
    state.cam.y = lerp(state.cam.y, target.y, 0.08);
  }
  state.cam.zoom = state.zoom;
}

/* --- background ---------------------------------------------------------- */
function drawStars(ctx, state) {
  const t = state.animT;
  for (let i = 0; i < state.stars.length; i++) {
    const st = state.stars[i];
    const px = (st.x - state.cam.x * st.layer) * state.cam.zoom * 0.5 + VIEW_W / 2;
    const py = (st.y - state.cam.y * st.layer) * state.cam.zoom * 0.5 + VIEW_H / 2;
    if (px < -10 || px > VIEW_W + 10 || py < -10 || py > VIEW_H + 10) continue;
    const tw = 0.55 + 0.35 * Math.sin(t * 1.3 + st.tw);
    ctx.globalAlpha = tw * (st.layer === 1 ? 0.95 : 0.6);
    ctx.fillStyle = st.bright ? '#ffe9b0' : '#d9d2e8';
    ctx.beginPath();
    ctx.arc(px, py, st.r, 0, Math.PI * 2);
    ctx.fill();
    if (st.bright) {
      ctx.globalAlpha = 0.5 * tw;
      ctx.fillRect(px - 5, py - 0.5, 10, 1);
      ctx.fillRect(px - 0.5, py - 5, 1, 10);
    }
  }
  ctx.globalAlpha = 1;
}

function drawNebulae(ctx, state) {
  for (let i = 0; i < state.nebulae.length; i++) {
    const n = state.nebulae[i];
    const p = worldToScreen(state, n.x, n.y);
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, n.r * state.cam.zoom);
    g.addColorStop(0, 'rgba(' + n.color + ',' + n.a + ')');
    g.addColorStop(1, 'rgba(' + n.color + ',0)');
    ctx.fillStyle = g;
    ctx.fillRect(p.x - n.r, p.y - n.r, n.r * 2, n.r * 2);
  }
}

function drawSolenne(ctx, state) {
  const p = worldToScreen(state, state.solenne.x, state.solenne.y);
  const r = 46 * state.cam.zoom;
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.2);
  g.addColorStop(0, 'rgba(245,201,94,0.5)');
  g.addColorStop(0.35, 'rgba(245,201,94,0.14)');
  g.addColorStop(1, 'rgba(245,201,94,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.2, 0, Math.PI * 2); ctx.fill();
  const core = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.3, 0, p.x, p.y, r);
  core.addColorStop(0, '#fff3c9');
  core.addColorStop(0.6, '#f5c95e');
  core.addColorStop(1, '#d9a03a');
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  if (labelVisible(state, p.x, p.y + r + 20, 50)) text(ctx, 'Solenne', p.x, p.y + r + 20, 15, PALETTE.amber, 'bold', 'center');
}

/* --- planets ------------------------------------------------------------- */
function planetScreenRadius(state, world) {
  const d = dist(state.ship.x, state.ship.y, world.x, world.y);
  const boost = d < 240 ? 1.9 : 1.0;
  return world.radius * state.cam.zoom * boost;
}

/* Labels live only in the open play area — never inside a HUD panel,
   never under the title band, and never spilling past the right column. */
function labelVisible(state, x, y, halfW) {
  halfW = halfW || 0;
  if (y < 72 || y > 648) return false;
  if (x - halfW < 8 || x + halfW > 966) return false;
  if (x < 272 && y > 508) return false;
  if (state.mode === 'title' && x > 280 && x < 1000 && y > 60 && y < 340) return false;
  return true;
}

function drawPlanet(ctx, state, world) {
  const p = worldToScreen(state, world.x, world.y);
  const r = planetScreenRadius(state, world);
  if (p.x < -r * 2 || p.x > VIEW_W + r * 2 || p.y < -r * 2 || p.y > VIEW_H + r * 2) return;
  const uncharted = world.state === 'uncharted';

  if (world.id === 'nadir') { drawNadir(ctx, state, p, r, uncharted); return; }

  /* Rings behind the disc for Ysolde — only once it is charted. */
  if (world.id === 'ysolde' && !uncharted) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-0.35);
    ctx.strokeStyle = 'rgba(232,217,176,0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.7, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(232,217,176,0.3)';
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.95, r * 0.52, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  const base = world.colors[0];
  const g = ctx.createRadialGradient(p.x - r * 0.4, p.y - r * 0.4, r * 0.1, p.x, p.y, r);
  g.addColorStop(0, world.colors[1]);
  g.addColorStop(0.65, base);
  g.addColorStop(1, world.colors[2]);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();

  /* Bands / swirls, clipped to the disc. Uncharted worlds keep their colours,
     muted — a grey disc would read as a hole, not a place. */
  ctx.save();
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.clip();
  ctx.globalAlpha = uncharted ? 0.18 : 0.35;
  const drift = state.animT * 2;
  for (let b = 0; b < 3; b++) {
    ctx.strokeStyle = world.colors[(b + 1) % 3];
    ctx.lineWidth = r * 0.16;
    ctx.beginPath();
    const yy = p.y + (b - 1) * r * 0.45;
    for (let x = -r; x <= r; x += 12) {
      const y = yy + Math.sin((x + drift + b * 60) * 0.03) * r * 0.08;
      if (x === -r) ctx.moveTo(p.x + x, y); else ctx.lineTo(p.x + x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  /* Terminator shadow on one side. */
  const sh = ctx.createLinearGradient(p.x + r * 0.2, p.y, p.x + r, p.y);
  sh.addColorStop(0, 'rgba(10,6,16,0)');
  sh.addColorStop(1, 'rgba(10,6,16,0.55)');
  ctx.fillStyle = sh;
  ctx.fillRect(p.x, p.y - r, r, r * 2);
  /* Uncharted worlds are veiled, not greyed out. */
  if (uncharted) {
    ctx.fillStyle = 'rgba(18,12,26,0.45)';
    ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  }
  /* World-specific marks. */
  if (!uncharted && world.id === 'brindle') {
    ctx.strokeStyle = '#ff8a3a'; ctx.lineWidth = 3; ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(p.x - r * 0.6, p.y + r * 0.2);
    ctx.lineTo(p.x - r * 0.1, p.y - r * 0.1);
    ctx.lineTo(p.x + r * 0.4, p.y + r * 0.35);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (!uncharted && world.id === 'ysolde') {
    ctx.fillStyle = '#8a3a22';
    ctx.beginPath(); ctx.ellipse(p.x + r * 0.3, p.y + r * 0.15, r * 0.34, r * 0.2, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b45a3a';
    ctx.beginPath(); ctx.ellipse(p.x + r * 0.3, p.y + r * 0.15, r * 0.22, r * 0.12, 0.2, 0, Math.PI * 2); ctx.fill();
  }
  if (!uncharted && world.id === 'mirell') {
    ctx.strokeStyle = 'rgba(245,233,200,0.7)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(p.x - r * 0.4 + i * r * 0.4, p.y + r * 0.5, r * 0.16, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#f5c95e';
    ctx.beginPath(); ctx.arc(p.x + r * 0.55, p.y - r * 0.45, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(p.x - r * 0.5, p.y - r * 0.2, 2.5, 0, Math.PI * 2); ctx.fill();
  }
  if (!uncharted && world.id === 'cindral') {
    ctx.fillStyle = 'rgba(20,16,10,0.8)';
    for (let i = 0; i < 4; i++) {
      const tx = p.x - r * 0.6 + i * r * 0.4;
      ctx.fillRect(tx, p.y - r * 0.3 - (i % 2) * r * 0.15, r * 0.1, r * 0.5);
    }
    const blink = state.animT % 2 < 1 ? 1 : 0.25;
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#5fc9b8';
    ctx.beginPath(); ctx.arc(p.x + r * 0.5, p.y - r * 0.5, 4, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (!uncharted && world.id === 'ostra') {
    ctx.strokeStyle = 'rgba(120,180,220,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x - r * 0.7, p.y + r * 0.1); ctx.lineTo(p.x + r * 0.2, p.y - r * 0.3);
    ctx.moveTo(p.x - r * 0.2, p.y + r * 0.6); ctx.lineTo(p.x + r * 0.6, p.y + r * 0.1);
    ctx.stroke();
  }
  ctx.restore();

  /* Atmosphere rim. */
  ctx.strokeStyle = uncharted ? 'rgba(160,150,170,0.35)' : 'rgba(242,234,217,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();

  /* Heat warning ring around Brindle. */
  if (world.id === 'brindle' && labelVisible(state, p.x, p.y - r - 20, 60)) {
    ctx.strokeStyle = 'rgba(217,106,106,0.7)';
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, r + 12, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, 'HEAT — work fast', p.x, p.y - r - 20, 12, PALETTE.rose, 'bold', 'center');
  }

  /* Label under the planet. */
  if (!labelVisible(state, p.x, p.y + r + 20, 70)) return;
  if (uncharted) {
    const pulse = 0.6 + 0.4 * Math.sin(state.animT * 2);
    ctx.globalAlpha = pulse;
    text(ctx, '?', p.x, p.y - r - 12, 22, PALETTE.amber, 'bold', 'center');
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(232,179,75,0.5)';
    ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.arc(p.x, p.y, r + 6, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, 'uncharted world', p.x, p.y + r + 20, 12, PALETTE.muted, '', 'center');
  } else {
    text(ctx, world.name, p.x, p.y + r + 20, 15, PALETTE.ink, 'bold', 'center');
    text(ctx, world.type, p.x, p.y + r + 38, 12, PALETTE.muted, '', 'center');
    if (world.state === 'sampled') {
      text(ctx, '⚑ sampled', p.x, p.y + r + 56, 12, PALETTE.teal, 'bold', 'center');
    }
  }
}

function drawNadir(ctx, state, p, r, uncharted) {
  ctx.save();
  ctx.strokeStyle = uncharted ? 'rgba(106,74,154,0.5)' : 'rgba(150,110,220,0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(150,110,220,0.3)';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(p.x, p.y, r + 10, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#0d0817';
  ctx.beginPath(); ctx.arc(p.x, p.y, r - 6, 0, Math.PI * 2); ctx.fill();
  /* Drifting echo motes. */
  for (let i = 0; i < 7; i++) {
    const a = state.animT * 0.25 + (i * Math.PI * 2) / 7;
    const mx = p.x + Math.cos(a) * (r + 22);
    const my = p.y + Math.sin(a) * (r + 22);
    ctx.fillStyle = 'rgba(190,160,240,0.9)';
    ctx.beginPath(); ctx.arc(mx, my, 2.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  if (!labelVisible(state, p.x, p.y + r + 20, 80)) return;
  if (uncharted) {
    const pulse = 0.6 + 0.4 * Math.sin(state.animT * 2);
    ctx.globalAlpha = pulse;
    text(ctx, '?', p.x, p.y - r - 12, 22, PALETTE.amber, 'bold', 'center');
    ctx.globalAlpha = 1;
    text(ctx, 'the hollow — needs the Old Charts', p.x, p.y + r + 20, 12, PALETTE.muted, '', 'center');
  } else {
    text(ctx, 'Nadir', p.x, p.y + r + 20, 15, PALETTE.ink, 'bold', 'center');
    text(ctx, 'listening hollow', p.x, p.y + r + 38, 12, PALETTE.muted, '', 'center');
    if (state.nadirSurveyed) text(ctx, '✓ surveyed', p.x, p.y + r + 56, 12, PALETTE.teal, 'bold', 'center');
  }
}

/* --- ship, station, hazards ---------------------------------------------- */
function drawHavenlight(ctx, state) {
  const p = worldToScreen(state, state.haven.x, state.haven.y);
  const r = 34 * state.cam.zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(232,179,75,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#f5c95e';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, 2.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#e8b34b';
  ctx.fillRect(-4, -r - 14, 8, 12);
  ctx.restore();
  if (!labelVisible(state, p.x, p.y + r + 20, 95)) return;
  text(ctx, 'Havenlight Station', p.x, p.y + r + 20, 15, PALETTE.ink, 'bold', 'center');
  text(ctx, 'home · refuel · trade', p.x, p.y + r + 38, 12, PALETTE.muted, '', 'center');
}

function drawShip(ctx, state) {
  const s = state.ship;
  const p = worldToScreen(state, s.x, s.y);
  /* Trail: last seconds of travel, dashed. */
  if (TRAIL.length > 1) {
    ctx.strokeStyle = 'rgba(95,201,184,0.4)';
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < TRAIL.length; i++) {
      const tp = worldToScreen(state, TRAIL[i].x, TRAIL[i].y);
      if (i === 0) ctx.moveTo(tp.x, tp.y); else ctx.lineTo(tp.x, tp.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(s.angle + Math.PI / 2);
  /* Engine flame, flickers with thrust. */
  if (s.thrusting) {
    const flick = state.frozen ? 1 : (0.85 + 0.3 * Math.sin(state.animT * 31));
    const fl = (s.boosting ? 26 : 18) * flick;
    const fg = ctx.createLinearGradient(0, 14, 0, 14 + fl);
    fg.addColorStop(0, 'rgba(95,201,184,0.95)');
    fg.addColorStop(1, 'rgba(95,201,184,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-6, 14); ctx.lineTo(0, 14 + fl); ctx.lineTo(6, 14);
    ctx.closePath(); ctx.fill();
  }
  /* Hull: chunky seed-ship, wings, glass seed-vault dome. */
  ctx.fillStyle = '#d9c9a8';
  ctx.beginPath();
  ctx.moveTo(0, -20); ctx.lineTo(9, -6); ctx.lineTo(11, 8); ctx.lineTo(5, 15);
  ctx.lineTo(-5, 15); ctx.lineTo(-11, 8); ctx.lineTo(-9, -6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a7d68';
  ctx.fillRect(-17, 2, 8, 4);
  ctx.fillRect(9, 2, 8, 4);
  const dg = ctx.createRadialGradient(0, -6, 1, 0, -6, 9);
  dg.addColorStop(0, 'rgba(255,240,190,0.95)');
  dg.addColorStop(1, 'rgba(232,179,75,0.55)');
  ctx.fillStyle = dg;
  ctx.beginPath(); ctx.arc(0, -6, 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(232,179,75,0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, -6, 7, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  /* Scan ring while scanning. */
  if (state.scanTarget) {
    const wp = worldToScreen(state, state.scanTarget.x, state.scanTarget.y);
    const wr = planetScreenRadius(state, state.scanTarget);
    const prog = state.scanProgress;
    ctx.strokeStyle = PALETTE.teal;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(wp.x, wp.y, wr + 14, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(95,201,184,0.3)';
    ctx.beginPath(); ctx.arc(wp.x, wp.y, wr + 14, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawAsteroids(ctx, state) {
  for (let i = 0; i < state.asteroids.length; i++) {
    const a = state.asteroids[i];
    const p = worldToScreen(state, a.x, a.y);
    if (p.x < -40 || p.x > VIEW_W + 40 || p.y < -40 || p.y > VIEW_H + 40) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(a.rot);
    ctx.fillStyle = '#5a5460';
    ctx.beginPath();
    ctx.moveTo(-a.r, -a.r * 0.4); ctx.lineTo(-a.r * 0.3, -a.r); ctx.lineTo(a.r * 0.7, -a.r * 0.5);
    ctx.lineTo(a.r, a.r * 0.4); ctx.lineTo(a.r * 0.2, a.r); ctx.lineTo(-a.r * 0.6, a.r * 0.6);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(200,190,210,0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
}

function drawGusts(ctx, state) {
  ctx.save();
  ctx.strokeStyle = 'rgba(245,201,94,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < state.gusts.length; i++) {
    const gu = state.gusts[i];
    const p = worldToScreen(state, gu.x, gu.y);
    const wob = Math.sin(state.animT * 2 + gu.phase) * 8;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + wob);
    ctx.lineTo(p.x + Math.cos(gu.angle) * gu.len, p.y + Math.sin(gu.angle) * gu.len + wob);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCourse(ctx, state) {
  if (!state.course) return;
  const from = worldToScreen(state, state.ship.x, state.ship.y);
  const to = worldToScreen(state, state.course.tx, state.course.ty);
  ctx.save();
  ctx.strokeStyle = PALETTE.teal;
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = PALETTE.teal;
  ctx.beginPath();
  ctx.moveTo(to.x, to.y - 7); ctx.lineTo(to.x + 6, to.y); ctx.lineTo(to.x, to.y + 7); ctx.lineTo(to.x - 6, to.y);
  ctx.closePath(); ctx.fill();
  const mx = from.x + (to.x - from.x) * 0.35, my = from.y + (to.y - from.y) * 0.35;
  const label = state.course.targetName + ' — ' + state.course.cost + ' fuel · 1 Sol';
  const w = label.length * 6.4 + 16;
  ctx.fillStyle = 'rgba(24,17,34,0.85)';
  roundRect(ctx, mx - w / 2, my - 26, w, 20, 4); ctx.fill();
  text(ctx, label, mx, my - 12, 13, PALETTE.teal, 'bold', 'center');
  ctx.restore();
}

/* --- space + surface views ------------------------------------------------- */
function drawSpace(ctx, state) {
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  bg.addColorStop(0, PALETTE.space1);
  bg.addColorStop(1, PALETTE.space0);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawNebulae(ctx, state);
  drawStars(ctx, state);
  drawSolenne(ctx, state);
  drawGusts(ctx, state);
  for (let i = 0; i < state.worlds.length; i++) drawPlanet(ctx, state, state.worlds[i]);
  drawHavenlight(ctx, state);
  drawAsteroids(ctx, state);
  drawCourse(ctx, state);
  drawShip(ctx, state);
}

function skyColorsFor(worldId) {
  return {
    mirell: ['#c98a4a', '#3a5a7a', '#1d3a52'],
    keth: ['#e8a34a', '#8a5f2e', '#4a3018'],
    brindle: ['#3a2418', '#1f1410', '#120c08'],
    ostra: ['#bcd8e8', '#7aa8c4', '#3d6a8a'],
    cindral: ['#6a7a5e', '#3d4a38', '#222a1e']
  }[worldId] || ['#8a7a9a', '#3a3450', '#1d1826'];
}

function drawSurface(ctx, state) {
  const sf = state.surface;
  const world = sf.world;
  const sky = skyColorsFor(world.id);
  const g = ctx.createLinearGradient(0, 0, 0, 560);
  g.addColorStop(0, sky[0]);
  g.addColorStop(0.6, sky[1]);
  g.addColorStop(1, sky[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, 560);
  /* Solenne low on the horizon + a few early stars. */
  ctx.fillStyle = '#f5c95e';
  ctx.beginPath(); ctx.arc(720, 455, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(245,201,94,0.25)';
  ctx.beginPath(); ctx.arc(720, 455, 48, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(242,234,217,0.8)';
  for (let i = 0; i < 24; i++) {
    const sx = (i * 173 + 41) % 1280, sy = (i * 97 + 23) % 240;
    ctx.fillRect(sx, sy, 2, 2);
  }
  /* Drowned chapel silhouette on Mirell's horizon. */
  if (world.id === 'mirell') {
    ctx.fillStyle = '#1d2f42';
    ctx.fillRect(700, 470, 34, 70);
    ctx.beginPath();
    ctx.moveTo(694, 470); ctx.lineTo(717, 436); ctx.lineTo(740, 470);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f5c95e';
    ctx.fillRect(713, 492, 8, 12);
    /* Kelp silhouettes along the terrain. */
    ctx.strokeStyle = '#1d4a3a';
    ctx.lineWidth = 4;
    for (let i = 0; i < 8; i++) {
      const kx = 60 + i * 130;
      ctx.beginPath();
      ctx.moveTo(kx, 580);
      ctx.quadraticCurveTo(kx + 12, 540, kx + 4, 512 + (i % 3) * 8);
      ctx.stroke();
    }
  }
  if (world.id === 'cindral') {
    ctx.fillStyle = '#222a1e';
    for (let i = 0; i < 5; i++) {
      const tx = 1040 + i * 46;
      ctx.fillRect(tx, 430 - (i % 3) * 30, 16, 120 + (i % 3) * 30);
    }
  }
  /* Terrain band: rolling silhouette with texture marks. */
  ctx.fillStyle = world.colors[2];
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  for (let x = 0; x <= VIEW_W; x += 16) {
    ctx.lineTo(x, terrainHeightAt(world.id, sf.terrainSeed, x));
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = world.colors[1];
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= VIEW_W; x += 16) {
    const y = terrainHeightAt(world.id, sf.terrainSeed, x);
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  /* Texture motif per world. */
  ctx.fillStyle = world.colors[1];
  for (let i = 0; i < 18; i++) {
    const px = (i * 149 + 67) % 1240 + 20;
    const py = terrainHeightAt(world.id, sf.terrainSeed, px) + 18 + (i % 4) * 10;
    if (world.id === 'ostra') { ctx.fillRect(px, py, 14, 2); }
    else if (world.id === 'brindle') { ctx.fillStyle = '#ff8a3a'; ctx.fillRect(px, py, 10, 3); ctx.fillStyle = world.colors[1]; }
    else { ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2); ctx.fill(); }
  }
  /* Sample flags. */
  for (let i = 0; i < sf.flags.length; i++) {
    const f = sf.flags[i];
    const fy = terrainHeightAt(world.id, sf.terrainSeed, f.x);
    const pulse = f.done ? 1 : (0.65 + 0.35 * Math.sin(state.animT * 3 + i));
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = f.done ? PALETTE.teal : PALETTE.amber;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(f.x, fy); ctx.lineTo(f.x, fy - 44); ctx.stroke();
    ctx.fillStyle = f.done ? PALETTE.teal : PALETTE.amber;
    ctx.beginPath();
    ctx.moveTo(f.x, fy - 44); ctx.lineTo(f.x + 22, fy - 37); ctx.lineTo(f.x, fy - 30);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    text(ctx, (f.done ? '✓ ' : '') + f.label, f.x, fy + 22, 13, f.done ? PALETTE.teal : PALETTE.ink, 'bold', 'center');
  }
  drawRover(ctx, state);
}

function drawRover(ctx, state) {
  const sf = state.surface;
  const world = sf.world;
  const gy = terrainHeightAt(world.id, sf.terrainSeed, sf.roverX);
  const x = sf.roverX, y = gy - 14;
  ctx.save();
  ctx.translate(x, y);
  /* Headlamp cone. */
  const lamp = ctx.createLinearGradient(sf.facing * 20, -8, sf.facing * 90, -2);
  lamp.addColorStop(0, 'rgba(245,201,94,0.5)');
  lamp.addColorStop(1, 'rgba(245,201,94,0)');
  ctx.fillStyle = lamp;
  ctx.beginPath();
  ctx.moveTo(sf.facing * 20, -8);
  ctx.lineTo(sf.facing * 90, -22);
  ctx.lineTo(sf.facing * 90, 6);
  ctx.closePath(); ctx.fill();
  /* Body: low six-wheel rover, brightest thing on the surface. */
  ctx.fillStyle = '#e8d9a8';
  roundRect(ctx, -26, -16, 52, 14, 4); ctx.fill();
  ctx.fillStyle = '#b98a3a';
  roundRect(ctx, -14, -26, 26, 12, 3); ctx.fill();
  ctx.fillStyle = 'rgba(190,230,220,0.9)';
  ctx.fillRect(-10, -24, 18, 8);
  /* Flag mast. */
  ctx.strokeStyle = '#e8d9a8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(18, -16); ctx.lineTo(18, -34); ctx.stroke();
  ctx.fillStyle = PALETTE.teal;
  ctx.beginPath(); ctx.moveTo(18, -34); ctx.lineTo(32, -30); ctx.lineTo(18, -26); ctx.closePath(); ctx.fill();
  /* Sample arm, extended while sampling. */
  if (sf.sampleProgress > 0 && sf.sampleFlag) {
    const ext = 10 + sf.sampleProgress * 14;
    ctx.strokeStyle = '#e8d9a8'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(24, -6); ctx.lineTo(24 + ext, 4); ctx.stroke();
    ctx.fillStyle = PALETTE.teal;
    ctx.beginPath(); ctx.arc(24 + ext, 4, 4, 0, Math.PI * 2); ctx.fill();
  }
  /* Six wheels, turning as it drives. */
  const spin = state.animT * 6 * (sf.roverVx !== 0 ? 1 : 0);
  ctx.fillStyle = '#2a2430';
  for (let i = -2; i <= 2; i++) {
    const wx = i * 10;
    ctx.beginPath(); ctx.arc(wx, 2, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a7d68'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(wx, 2);
    ctx.lineTo(wx + Math.cos(spin) * 5, 2 + Math.sin(spin) * 5);
    ctx.stroke();
  }
  ctx.restore();
  /* Sample progress ring above the rover. */
  if (sf.sampleProgress > 0 && sf.sampleFlag) {
    ctx.strokeStyle = 'rgba(95,201,184,0.3)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(x, y - 52, 20, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = PALETTE.teal;
    ctx.beginPath(); ctx.arc(x, y - 52, 20, -Math.PI / 2, -Math.PI / 2 + sf.sampleProgress * Math.PI * 2); ctx.stroke();
    text(ctx, 'Sampling… ' + Math.round(sf.sampleProgress * 100) + '%', x, y - 80, 14, PALETTE.teal, 'bold', 'center');
  }
}

/* --- HUD ------------------------------------------------------------------- */
function drawTopBar(ctx, state) {
  ctx.fillStyle = 'rgba(13,9,20,0.92)';
  ctx.fillRect(0, 0, VIEW_W, 64);
  ctx.strokeStyle = 'rgba(232,179,75,0.25)';
  ctx.beginPath(); ctx.moveTo(0, 64); ctx.lineTo(VIEW_W, 64); ctx.stroke();
  text(ctx, 'FARSHORE', 20, 26, 20, PALETTE.amber, 'bold');
  text(ctx, objectiveLine(state), 20, 48, 13, PALETTE.muted);
  const tiles = [
    { label: 'FUEL', value: '' + Math.floor(state.fuel), bar: state.fuel / state.fuelMax, color: PALETTE.amber, x: 500 },
    { label: 'HULL', value: '' + Math.floor(state.hull), bar: state.hull / state.hullMax, color: PALETTE.rose, x: 645 },
    { label: 'CREDITS', value: '' + state.credits, bar: null, color: PALETTE.ink, x: 790 },
    { label: 'CARGO', value: cargoCount(state) + '/' + MAX_CARGO, bar: cargoCount(state) / MAX_CARGO, color: PALETTE.teal, x: 935 }
  ];
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i];
    text(ctx, t.label, t.x, 18, 11, PALETTE.muted, 'bold');
    text(ctx, t.value, t.x, 46, 28, t.color, 'bold');
    if (t.bar !== null) {
      ctx.fillStyle = 'rgba(242,234,217,0.18)';
      ctx.fillRect(t.x, 52, 120, 4);
      ctx.fillStyle = t.color;
      ctx.fillRect(t.x, 52, 120 * clamp(t.bar, 0, 1), 4);
    }
  }
  text(ctx, 'SOL', 1090, 18, 11, PALETTE.muted, 'bold');
  text(ctx, state.sol + ' / ' + SEASON_SOLS, 1090, 46, 28, PALETTE.ink, 'bold');
  ctx.fillStyle = 'rgba(242,234,217,0.18)';
  ctx.fillRect(1090, 52, 150, 4);
  ctx.fillStyle = state.sol > SEASON_SOLS ? PALETTE.rose : PALETTE.teal;
  ctx.fillRect(1090, 52, 150 * clamp(state.sol / SEASON_SOLS, 0, 1), 4);
}

function drawLogPanel(ctx, state) {
  panel(ctx, 980, 76, 280, 360);
  text(ctx, 'SHOREKEEPER’S LOG', 996, 100, 13, PALETTE.amber, 'bold');
  let y = 122;
  const shown = state.log.slice(0, 6);
  for (let i = 0; i < shown.length; i++) {
    const e = shown[i];
    text(ctx, 'SOL ' + e.sol + ' —', 996, y, 13, PALETTE.amber, 'bold');
    const lines = wrapLogLine(e.text, 40);
    for (let j = 0; j < lines.length; j++) {
      text(ctx, lines[j], 996, y + 16 + j * 16, 13, PALETTE.ink);
    }
    y += 16 + lines.length * 16 + 10;
    if (i < shown.length - 1 && y < 420) {
      ctx.strokeStyle = 'rgba(242,234,217,0.12)';
      ctx.beginPath(); ctx.moveTo(996, y - 5); ctx.lineTo(1244, y - 5); ctx.stroke();
    }
    if (y > 420) break;
  }
  if (shown.length === 0) text(ctx, 'The log is blank. The shores wait.', 996, y, 13, PALETTE.muted);
}

function drawAtlasPanel(ctx, state) {
  panel(ctx, 980, 448, 280, 192);
  text(ctx, 'ATLAS — THE SEVEN SHORES', 996, 472, 13, PALETTE.amber, 'bold');
  let y = 494;
  for (let i = 0; i < state.worlds.length; i++) {
    const w = state.worlds[i];
    let icon = '○', note = w.type;
    if (w.id === 'nadir' && !state.relic) { icon = '?'; note = 'locked'; }
    else if (w.state === 'sampled') { icon = '⚑'; note = w.type; }
    else if (w.state === 'charted') { icon = '✓'; note = w.type; }
    text(ctx, icon + ' ' + w.name, 996, y, 13, w.state === 'uncharted' ? PALETTE.muted : PALETTE.ink, 'bold');
    text(ctx, note, 1090, y, 12, PALETTE.muted);
    y += 18;
  }
  const open = CONTRACTS.find(function (c) { return !state.contracts[c.id]; });
  if (open) text(ctx, '◆ ' + open.name + ': ' + open.short + ' · ' + open.pay + ' cr', 996, 622, 12, PALETTE.amber, 'bold');
  else text(ctx, '◆ All contracts complete.', 996, 622, 12, PALETTE.teal, 'bold');
}

function drawSurfacePanel(ctx, state) {
  const sf = state.surface;
  panel(ctx, 980, 448, 280, 192);
  text(ctx, 'SURFACE — ' + sf.world.name.toUpperCase(), 996, 472, 13, PALETTE.amber, 'bold');
  let y = 494;
  for (let i = 0; i < sf.flags.length; i++) {
    const f = sf.flags[i];
    const mark = f.done ? '✓' : (sf.sampleFlag === f ? '◐ sampling…' : '○');
    text(ctx, mark + ' ' + f.label, 996, y, 13, f.done ? PALETTE.teal : PALETTE.ink, 'bold');
    y += 20;
  }
  const got = sf.flags.filter(function (f) { return f.done; }).length;
  const yieldName = sf.world.id === 'cindral' ? 'Old Charts' : sf.world.resourceName;
  text(ctx, yieldName + ' ' + got + '/' + sf.flags.length, 996, y + 8, 13, PALETTE.ink, 'bold');
  const flavourLines = wrapLogLine(sf.world.flavour, 38);
  for (let j = 0; j < flavourLines.length; j++) text(ctx, flavourLines[j], 996, y + 30 + j * 16, 12, PALETTE.muted);
  const open = CONTRACTS.find(function (c) { return !state.contracts[c.id]; });
  if (open) text(ctx, '◆ ' + open.name + ': ' + open.short + ' · ' + open.pay + ' cr', 996, 622, 12, PALETTE.amber, 'bold');
}

function drawMinimap(ctx, state) {
  panel(ctx, 20, 520, 240, 170);
  text(ctx, 'MERIDIAN DEEP — SECTOR CHART' + (state.minimapZoom === 2 ? ' · LOCAL' : ''), 32, 540, 11, PALETTE.amber, 'bold');
  const zoomed = state.minimapZoom === 2;
  const vx0 = zoomed ? state.ship.x - 500 : 0, vy0 = zoomed ? state.ship.y - 350 : 0;
  const vw = zoomed ? 1000 : MAP_W, vh = zoomed ? 700 : MAP_H;
  const sx = function (wx) { return 32 + ((wx - vx0) / vw) * 216; };
  const sy = function (wy) { return 548 + ((wy - vy0) / vh) * 128; };
  ctx.fillStyle = '#f5c95e';
  ctx.beginPath(); ctx.arc(sx(state.solenne.x), sy(state.solenne.y), 4, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < state.worlds.length; i++) {
    const w = state.worlds[i];
    ctx.fillStyle = w.state === 'uncharted' ? '#6a6470' : w.colors[1];
    ctx.beginPath(); ctx.arc(sx(w.x), sy(w.y), w.state === 'sampled' ? 5 : 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = PALETTE.amber;
  ctx.beginPath(); ctx.arc(sx(state.haven.x), sy(state.haven.y), 5, 0, Math.PI * 2); ctx.stroke();
  if (state.course) {
    ctx.strokeStyle = 'rgba(95,201,184,0.6)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(sx(state.ship.x), sy(state.ship.y));
    ctx.lineTo(sx(state.course.tx), sy(state.course.ty));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const sp = { x: sx(state.ship.x), y: sy(state.ship.y) };
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(sp.x, sp.y - 6); ctx.lineTo(sp.x + 5, sp.y + 5); ctx.lineTo(sp.x - 5, sp.y + 5);
  ctx.closePath(); ctx.fill();
}

function drawButtons(ctx, state) {
  for (let i = 0; i < BUTTON_RECTS.length; i++) {
    const b = BUTTON_RECTS[i];
    const active = (b.id === 'scan' && (state.keys['KeyE'] || state.scanHeld)) ||
      (b.id === 'land' && state.mode === 'surface');
    ctx.fillStyle = active ? 'rgba(95,201,184,0.35)' : 'rgba(24,17,34,0.9)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 5); ctx.fill();
    ctx.strokeStyle = active ? PALETTE.teal : PALETTE.panelBorder;
    ctx.lineWidth = 1; ctx.stroke();
    const label = b.id === 'land' ? (state.mode === 'surface' ? 'LAUNCH  [F]' : 'LAND  [F]') : b.label;
    text(ctx, label, b.x + b.w / 2, b.y + 19, 13, active ? PALETTE.teal : PALETTE.ink, 'bold', 'center');
  }
}

function currentPrompt(state) {
  if (state.mode === 'surface') {
    const sf = state.surface;
    if (sf.sampleFlag && sf.sampleProgress > 0) return 'Sampling ' + sf.sampleFlag.label + '… ' + Math.round(sf.sampleProgress * 100) + '%';
    if (sf.sampleFlag) return 'Hold E to sample ' + sf.sampleFlag.label + ' · A/D to drive · F to launch';
    return 'Drive with A/D · Hold E at a flag to sample · F to launch';
  }
  if (state.mode !== 'playing') return '';
  if (state.action) return state.action.label + ' ' + Math.round((state.action.t / state.action.dur) * 100) + '%';
  if (state.scanTarget && state.scanProgress > 0) {
    const w = state.scanTarget;
    if (w.id === 'ysolde') return 'Scooping Storm Gas… ' + Math.round(state.scanProgress * 100) + '%';
    if (w.id === 'nadir') return 'Surveying Nadir… ' + Math.round(state.scanProgress * 100) + '%';
    return 'Scanning ' + w.name + '… ' + Math.round(state.scanProgress * 100) + '%';
  }
  if (state.course) return 'Course to ' + state.course.targetName + ' — ' + state.course.cost + ' fuel · 1 Sol';
  if (state.scanTarget) {
    const w = state.scanTarget;
    if (w.id === 'nadir' && !state.relic) return 'Nadir will not answer without the Old Charts — find them on Cindral';
    if (w.id === 'ysolde') return 'Hold E to scoop Storm Gas… ' + Math.round(state.scanProgress * 100) + '%';
    if (w.id === 'nadir') return 'Hold E to survey Nadir… ' + Math.round(state.scanProgress * 100) + '%';
    return 'Hold E to scan ' + w.name + '… ' + Math.round(state.scanProgress * 100) + '%';
  }
  const near = nearestBody(state, state.ship.x, state.ship.y);
  if (near.kind === 'haven' && near.edge < 140) return 'Docked at Havenlight — press R to trade, refuel and repair';
  if (near.kind === 'world' && near.edge < 160) {
    const w = near.body;
    if (w.solid) return 'Press F to land on ' + w.name + (w.state === 'uncharted' ? ' (uncharted — scan first)' : '');
    if (w.id === 'ysolde') return 'Hold E to scoop Storm Gas from Ysolde';
    if (w.id === 'nadir') return 'Hold E to survey Nadir';
  }
  if (near.kind === 'world' && near.edge < 260) {
    const w = near.body;
    return 'Hold E to scan ' + w.name + (w.state === 'uncharted' ? ' — chart it for +20 cr' : '');
  }
  return 'Click a world to plot a course · W thrust · E scan · F land';
}

function drawPrompt(ctx, state) {
  const p = currentPrompt(state);
  if (!p) return;
  text(ctx, p, VIEW_W / 2, 640, 14, PALETTE.amber, 'bold', 'center');
}

function drawControlsStrip(ctx) {
  text(ctx, 'WASD / arrows — thrust · Click — set course · E — scan · F — land / launch · R — refuel at Havenlight · P — pause · H — help',
    VIEW_W / 2, 706, 12, PALETTE.muted, '', 'center');
}

function drawHUD(ctx, state) {
  drawTopBar(ctx, state);
  drawLogPanel(ctx, state);
  if (state.mode === 'surface') drawSurfacePanel(ctx, state);
  else drawAtlasPanel(ctx, state);
  drawMinimap(ctx, state);
  drawButtons(ctx, state);
  drawPrompt(ctx, state);
  drawControlsStrip(ctx);
}

/* --- overlays ---------------------------------------------------------------- */
function drawTitleBand(ctx, state) {
  const g = ctx.createLinearGradient(0, 60, 0, 330);
  g.addColorStop(0, 'rgba(13,9,20,0.82)');
  g.addColorStop(1, 'rgba(13,9,20,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 60, VIEW_W, 270);
  const pulse = state.frozen ? 0.95 : 0.7 + 0.3 * Math.sin(state.animT * 2);
  text(ctx, 'FARSHORE', VIEW_W / 2, 168, 64, PALETTE.amber, 'bold', 'center');
  text(ctx, 'Chart the Seven Shores', VIEW_W / 2, 208, 22, PALETTE.teal, 'bold', 'center');
  text(ctx, 'Fly the seed-ship. Land the rover. Bring the harvest home.', VIEW_W / 2, 240, 15, PALETTE.ink, '', 'center');
  ctx.globalAlpha = pulse;
  text(ctx, 'Press ENTER or click to begin', VIEW_W / 2, 276, 15, PALETTE.amber, 'bold', 'center');
  ctx.globalAlpha = 1;
  text(ctx, 'WASD thrust · Click to set a course · E scan · F land · R trade at Havenlight', VIEW_W / 2, 306, 13, PALETTE.muted, '', 'center');
}

function drawVictoryPanel(ctx, state) {
  ctx.fillStyle = 'rgba(13,9,20,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 360, 130, 560, 440);
  const v = state.victory;
  text(ctx, 'THE SEVEN SHORES, PLANTED', 640, 186, 32, PALETTE.amber, 'bold', 'center');
  text(ctx, 'The vault opens. Something will grow here.', 640, 216, 16, PALETTE.ink, '', 'center');
  const cols = [
    { label: 'WORLDS CHARTED', value: v.worlds + '/7' },
    { label: 'SAMPLES GATHERED', value: '' + v.samples },
    { label: 'CREDITS EARNED', value: '' + v.credits },
    { label: 'SOLS TAKEN', value: '' + v.sols }
  ];
  for (let i = 0; i < 4; i++) {
    const x = 420 + i * 140;
    text(ctx, cols[i].label, x, 268, 11, PALETTE.muted, 'bold', 'center');
    text(ctx, cols[i].value, x, 306, 30, PALETTE.ink, 'bold', 'center');
  }
  text(ctx, 'Old Charts recovered from Cindral  ✓', 640, 352, 14, PALETTE.teal, 'bold', 'center');
  text(ctx, 'Nadir surveyed — it answered  ✓', 640, 378, 14, PALETTE.teal, 'bold', 'center');
  text(ctx, 'Fuel remaining: ' + v.fuel, 640, 404, 14, PALETTE.ink, '', 'center');
  text(ctx, 'Sol ' + v.sols + ' — We brought the shores home. The vault opens.', 640, 430, 13, PALETTE.muted, '', 'center');
  const pulse = state.frozen ? 0.95 : 0.7 + 0.3 * Math.sin(state.animT * 2);
  ctx.globalAlpha = pulse;
  text(ctx, 'Press R to fly again', 640, 520, 14, PALETTE.amber, 'bold', 'center');
  ctx.globalAlpha = 1;
}

function drawDefeatPanel(ctx, state) {
  ctx.fillStyle = 'rgba(13,9,20,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 360, 170, 560, 360);
  const adrift = state.defeatKind === 'adrift';
  text(ctx, adrift ? 'ADRIFT' : 'BROKEN', 640, 232, 32, PALETTE.rose, 'bold', 'center');
  text(ctx, adrift
    ? 'The tanks are dry. We drift, and the vault keeps the seeds warm.'
    : 'The hull gave out. The vault is safe. The Shorekeeper will try again.',
    640, 266, 15, PALETTE.ink, '', 'center');
  text(ctx, 'Worlds charted: ' + chartedCount(state) + '/7   ·   Samples aboard: ' + state.samplesGathered +
    '   ·   Sol ' + state.sol, 640, 310, 14, PALETTE.muted, '', 'center');
  text(ctx, 'The shores are still out there.', 640, 340, 14, PALETTE.teal, '', 'center');
  const pulse = state.frozen ? 0.95 : 0.7 + 0.3 * Math.sin(state.animT * 2);
  ctx.globalAlpha = pulse;
  text(ctx, 'Press R to fly again', 640, 460, 14, PALETTE.amber, 'bold', 'center');
  ctx.globalAlpha = 1;
}

function drawPauseOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(13,9,20,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'Paused — the shores wait', 640, 330, 32, PALETTE.amber, 'bold', 'center');
  text(ctx, 'P to resume · H for help · R to restart', 640, 368, 15, PALETTE.ink, '', 'center');
}

function drawHelpOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(13,9,20,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 300, 90, 680, 540);
  text(ctx, 'HOW TO KEEP SHORE', 640, 140, 24, PALETTE.amber, 'bold', 'center');
  text(ctx, 'Chart all seven shores, recover the Old Charts from Cindral, survey Nadir, and bring it all home to Havenlight.',
    640, 168, 13, PALETTE.ink, '', 'center');
  const left = [
    ['W / ↑', 'thrust forward'], ['A / D or ← / →', 'turn the ship · drive the rover'],
    ['S / ↓', 'brake'], ['Shift', 'boost (burns fuel faster)'],
    ['E (hold)', 'scan · sample · scoop · survey'], ['F', 'land the rover · launch back']
  ];
  const right = [
    ['Click', 'plot an autopilot course'], ['R', 'trade at Havenlight · restart when done'],
    ['B', 'refine 2 Deep Ice into 5 fuel'], ['V', 'patch hull with 1 ore (+10)'],
    ['M', 'minimap zoom'], ['N', 'mute sound'], ['P / Esc', 'pause'], ['H', 'this help']
  ];
  let y = 210;
  for (let i = 0; i < left.length; i++) {
    text(ctx, left[i][0], 340, y, 14, PALETTE.amber, 'bold');
    text(ctx, left[i][1], 500, y, 14, PALETTE.ink);
    y += 30;
  }
  y = 210;
  for (let i = 0; i < right.length; i++) {
    text(ctx, right[i][0], 660, y, 14, PALETTE.amber, 'bold');
    text(ctx, right[i][1], 760, y, 14, PALETTE.ink);
    y += 30;
  }
  text(ctx, 'Fuel is the game: every leg costs its distance in leagues. Refuel at Havenlight, or refine ice from Ostra.',
    640, 470, 13, PALETTE.muted, '', 'center');
  text(ctx, 'After Sol 14 the season ends: fuel prices double and contracts stop paying — but you can still win.',
    640, 496, 13, PALETTE.muted, '', 'center');
  text(ctx, 'Press H or Esc to close', 640, 580, 14, PALETTE.amber, 'bold', 'center');
}

function drawTradePanel(ctx, state) {
  ctx.fillStyle = 'rgba(13,9,20,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 380, 110, 520, 480);
  text(ctx, 'HAVENLIGHT — TRADE', 640, 156, 22, PALETTE.amber, 'bold', 'center');
  text(ctx, 'Fuel ' + fuelPrice(state) + ' cr a unit  ·  Repair 3 cr a point  ·  Hold ' + cargoCount(state) + '/' + MAX_CARGO,
    640, 182, 13, PALETTE.muted, '', 'center');
  const rows = [
    { key: '1', label: 'Refuel to full', value: 'fuel ' + Math.floor(state.fuel) + ' → ' + state.fuelMax },
    { key: '2', label: 'Repair hull to full', value: 'hull ' + Math.floor(state.hull) + ' → ' + state.hullMax },
    { key: '3', label: 'Sell all cargo', value: cargoCount(state) + ' units aboard' },
    { key: '4', label: 'Long-Range Scanner — 50 cr', value: state.upgrades.scanner ? 'fitted ✓' : 'scan range +50%, 3s → 2s' },
    { key: '5', label: 'Reinforced Hull — 60 cr', value: state.upgrades.hull ? 'fitted ✓' : 'hull max 130, rock damage 3' },
    { key: '6', label: 'Efficient Drive — 70 cr', value: state.upgrades.drive ? 'fitted ✓' : 'leg cost −1 fuel' }
  ];
  let y = 224;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    ctx.fillStyle = 'rgba(242,234,217,0.06)';
    roundRect(ctx, 404, y - 18, 472, 34, 5); ctx.fill();
    text(ctx, '[' + r.key + ']', 420, y + 4, 14, PALETTE.amber, 'bold');
    text(ctx, r.label, 470, y + 4, 14, PALETTE.ink, 'bold');
    text(ctx, r.value, 856, y + 4, 12, PALETTE.muted, '', 'right');
    y += 44;
  }
  const open = CONTRACTS.find(function (c) { return !state.contracts[c.id]; });
  text(ctx, open ? '◆ ' + open.name + ': ' + open.need + ' — pays ' + open.pay + ' cr' : '◆ All contracts complete.',
    640, 512, 13, PALETTE.amber, 'bold', 'center');
  text(ctx, 'Credits: ' + state.credits + '   ·   R or Esc to close', 640, 544, 13, PALETTE.ink, '', 'center');
}

/* --- frame entry ----------------------------------------------------------- */
function drawGame(ctx, state) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (state.mode === 'surface') {
    drawSurface(ctx, state);
  } else {
    drawSpace(ctx, state);
  }
  drawHUD(ctx, state);
  if (state.mode === 'title') drawTitleBand(ctx, state);
  else if (state.mode === 'victory') drawVictoryPanel(ctx, state);
  else if (state.mode === 'defeat') drawDefeatPanel(ctx, state);
  else if (state.mode === 'paused') drawPauseOverlay(ctx, state);
  else if (state.mode === 'help') drawHelpOverlay(ctx, state);
  else if (state.mode === 'trade') drawTradePanel(ctx, state);
  /* Timed-action progress bar. */
  if (state.action) {
    const a = state.action;
    const w = 260, x = (VIEW_W - w) / 2, y = 600;
    ctx.fillStyle = 'rgba(24,17,34,0.9)';
    roundRect(ctx, x, y, w, 24, 5); ctx.fill();
    ctx.fillStyle = PALETTE.teal;
    roundRect(ctx, x + 3, y + 3, (w - 6) * clamp(a.t / a.dur, 0, 1), 18, 4); ctx.fill();
    text(ctx, a.label, VIEW_W / 2, y - 8, 13, PALETTE.teal, 'bold', 'center');
  }
}
