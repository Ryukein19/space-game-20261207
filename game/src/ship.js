/* ship.js — ship physics (thrust, rotate, drag, boost), autopilot, hazards, scanning. */

/* Leg cost: distance in leagues x 1 fuel, -1 with Efficient Drive, minimum 1. */
function legCost(state, tx, ty) {
  const d = dist(state.ship.x, state.ship.y, tx, ty);
  let cost = Math.ceil(d / LEAGUE_PX);
  if (state.upgrades.drive) cost -= 1;
  return Math.max(1, cost);
}

/* Plot an autopilot course. Burns the leg cost up front; refuses what we cannot afford. */
function plotCourseTo(state, tx, ty, targetId, targetName) {
  const cost = legCost(state, tx, ty);
  if (state.fuel < cost) {
    addLog(state, 'Not enough fuel for that leg — ' + cost + ' needed, ' + Math.floor(state.fuel) + ' aboard.');
    return false;
  }
  state.fuel -= cost;
  state.sol = Math.min(state.sol + 1, 99);
  state.course = { tx: tx, ty: ty, targetId: targetId || null, targetName: targetName || 'open space', cost: cost };
  addLog(state, 'Course set for ' + state.course.targetName + ' — ' + cost + ' fuel, 1 Sol.');
  playBlip(440, 0.08);
  return true;
}

function cancelCourse(state) {
  if (state.course) { state.course = null; addLog(state, 'Course cancelled. We hold position.'); }
}

function stepShip(state, dt) {
  const s = state.ship;
  const keys = state.keys;
  const thrusting = keys['KeyW'] || keys['ArrowUp'];
  const braking = keys['KeyS'] || keys['ArrowDown'];
  const boosting = keys['ShiftLeft'] || keys['ShiftRight'];
  const turning = (keys['KeyA'] || keys['ArrowLeft'] ? -1 : 0) + (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0);

  /* Autopilot steers itself; manual keys cancel it. */
  if (state.course) {
    if (thrusting || turning !== 0) { cancelCourse(state); }
    else {
      const targetAngle = angleTo(s.x, s.y, state.course.tx, state.course.ty);
      const diff = wrapAngle(targetAngle - s.angle);
      s.angle += clamp(diff, -2.4 * dt, 2.4 * dt);
      const d = dist(s.x, s.y, state.course.tx, state.course.ty);
      const speed = Math.sqrt(s.vx * s.vx + s.vy * s.vy);
      const arrive = state.course.targetId ? 46 : 30;
      if (d < arrive) {
        const name = state.course.targetName;
        state.course = null;
        s.vx = 0; s.vy = 0;
        if (name !== 'open space') addLog(state, 'Arrived at ' + name + '. The shore waits below.');
        onArrive(state, name);
      } else {
        const accel = d < 160 ? 90 : 170;
        s.vx += Math.cos(s.angle) * accel * dt;
        s.vy += Math.sin(s.angle) * accel * dt;
        s.thrusting = true;
      }
    }
  }

  if (!state.course) {
    if (turning !== 0) s.angle += turning * 2.6 * dt;
    if (thrusting) {
      const accel = boosting ? 224 : 140;
      s.vx += Math.cos(s.angle) * accel * dt;
      s.vy += Math.sin(s.angle) * accel * dt;
      s.thrusting = true; s.boosting = !!boosting;
      state.fuelBurnAcc = (state.fuelBurnAcc || 0) + dt * (boosting ? 1.0 : 0.5);
      if (state.fuelBurnAcc >= 1) {
        state.fuel = Math.max(0, state.fuel - Math.floor(state.fuelBurnAcc));
        state.fuelBurnAcc -= Math.floor(state.fuelBurnAcc);
      }
    } else {
      s.thrusting = false; s.boosting = false;
    }
    if (braking) { s.vx *= Math.max(0, 1 - 2.2 * dt); s.vy *= Math.max(0, 1 - 2.2 * dt); }
  }

  /* Gentle drag: the ship coasts to a stop like a boat. */
  s.vx *= Math.max(0, 1 - 0.35 * dt);
  s.vy *= Math.max(0, 1 - 0.35 * dt);
  const spd = Math.sqrt(s.vx * s.vx + s.vy * s.vy);
  const maxSpd = boosting ? 340 : 260;
  if (spd > maxSpd) { s.vx *= maxSpd / spd; s.vy *= maxSpd / spd; }
  s.x = clamp(s.x + s.vx * dt, 40, MAP_W - 40);
  s.y = clamp(s.y + s.vy * dt, 40, MAP_H - 40);

  stepAsteroids(state, dt);
  stepGusts(state, dt);
  stepScan(state, dt);
  checkDefeat(state);
}

function onArrive(state, name) {
  if (name === 'Havenlight Station') {
    checkContracts(state);
    checkVictory(state);
  }
}

/* Asteroid drift + collision: 6 hull (3 with Reinforced Hull). */
function stepAsteroids(state, dt) {
  for (let i = 0; i < state.asteroids.length; i++) {
    const a = state.asteroids[i];
    a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.vr * dt;
    a.hitCooldown = Math.max(0, a.hitCooldown - dt);
    if (a.x < 20 || a.x > MAP_W - 20) a.vx *= -1;
    if (a.y < 20 || a.y > MAP_H - 20) a.vy *= -1;
    if (a.hitCooldown <= 0 && state.mode === 'playing') {
      const d = dist(a.x, a.y, state.ship.x, state.ship.y);
      if (d < a.r + 18) {
        const dmg = state.upgrades.hull ? 3 : 6;
        state.hull = Math.max(0, state.hull - dmg);
        a.hitCooldown = 1.5;
        a.vx = (state.ship.x - a.x) * 0.4; a.vy = (state.ship.y - a.y) * 0.4;
        addLog(state, 'Clipped a rock. Hull ' + Math.round(state.hull) + '. The vault holds.');
        playBlip(180, 0.2);
        checkDefeat(state);
      }
    }
  }
}

/* Solar wind gusts near Solenne push the ship and cost 2 fuel if fought. */
function stepGusts(state, dt) {
  const dStar = dist(state.ship.x, state.ship.y, state.solenne.x, state.solenne.y);
  state.gustCooldown = Math.max(0, (state.gustCooldown || 0) - dt);
  if (dStar < 260 && state.mode === 'playing') {
    const push = angleTo(state.solenne.x, state.solenne.y, state.ship.x, state.ship.y);
    state.ship.vx += Math.cos(push) * 60 * dt;
    state.ship.vy += Math.sin(push) * 60 * dt;
    if (state.gustCooldown <= 0) {
      state.gustCooldown = 3;
      state.fuel = Math.max(0, state.fuel - 2);
      addLog(state, 'A solar gust caught us near Solenne. 2 fuel spent fighting it.');
    }
  }
}

/* Hold E near a world to scan it; hold E at Ysolde to scoop, at Nadir to survey. */
function stepScan(state, dt) {
  const scanning = state.keys['KeyE'] || state.scanHeld;
  state.scanTarget = null;
  if (!scanning || state.action) { state.scanProgress = 0; return; }
  const w = nearestWorld(state, state.ship.x, state.ship.y, scanRange(state));
  if (!w) { state.scanProgress = 0; return; }
  if (w.id === 'nadir' && !state.relic) {
    state.scanTarget = w; state.scanProgress = 0;
    return;
  }
  state.scanTarget = w;
  const dur = w.id === 'ysolde' ? SCOOP_TIME : (w.id === 'nadir' ? SURVEY_TIME : scanTime(state));
  state.scanProgress += dt / dur;
  if (state.scanProgress >= 1) {
    state.scanProgress = 0;
    if (w.id === 'ysolde') scoopGas(state);
    else if (w.id === 'nadir') surveyNadir(state);
    else chartWorld(state, w);
  }
}
