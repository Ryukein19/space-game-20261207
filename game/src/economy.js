/* economy.js — fuel, hull, credits, cargo, prices, refining, contracts, upgrades. */

function cargoCount(state) {
  let n = 0;
  for (const k in state.cargo) n += state.cargo[k];
  return n;
}

function fuelPrice(state) { return state.sol > SEASON_SOLS ? 4 : 2; }
function repairPrice() { return 3; }

function dockedAtHaven(state) {
  return dist(state.ship.x, state.ship.y, state.haven.x, state.haven.y) < 170;
}

/* Sell everything in the hold at Havenlight. */
function sellCargo(state) {
  if (!dockedAtHaven(state)) { addLog(state, 'Nothing to sell out here — the buyers are at Havenlight.'); return 0; }
  let earned = 0, sold = 0;
  for (const k in state.cargo) {
    if (state.cargo[k] > 0 && SELL_PRICES[k]) {
      earned += state.cargo[k] * SELL_PRICES[k];
      sold += state.cargo[k];
      state.cargo[k] = 0;
    }
  }
  if (sold === 0) { addLog(state, 'The hold is empty. Nothing to sell at Havenlight.'); return 0; }
  state.credits += earned; state.creditsEarned += earned;
  addLog(state, 'Sold ' + sold + ' units at Havenlight. +' + earned + ' cr.');
  playBlip(740, 0.12);
  checkContracts(state);
  return earned;
}

/* Refuel at Havenlight: buy fuel until full or credits run out. */
function refuelAtStation(state) {
  if (!dockedAtHaven(state)) { addLog(state, 'Refuel only at Havenlight — fly home first.'); return; }
  const price = fuelPrice(state);
  const room = state.fuelMax - state.fuel;
  if (room <= 0) { addLog(state, 'The tanks are already full.'); return; }
  const afford = Math.floor(state.credits / price);
  const buy = Math.min(room, afford);
  if (buy <= 0) { addLog(state, 'Not enough credits for fuel — ' + price + ' cr a unit at Havenlight.'); return; }
  state.fuel += buy; state.credits -= buy * price;
  addLog(state, 'Took on ' + buy + ' fuel at Havenlight. -' + (buy * price) + ' cr.');
  playBlip(600, 0.1);
}

/* Repair hull at Havenlight. */
function repairAtStation(state) {
  if (!dockedAtHaven(state)) { addLog(state, 'Repairs only at Havenlight — fly home first.'); return; }
  const missing = state.hullMax - state.hull;
  if (missing <= 0) { addLog(state, 'The hull is sound. Nothing to repair.'); return; }
  const afford = Math.floor(state.credits / repairPrice());
  const fix = Math.min(missing, afford);
  if (fix <= 0) { addLog(state, 'Not enough credits for repairs — 3 cr a point at Havenlight.'); return; }
  state.hull += fix; state.credits -= fix * repairPrice();
  addLog(state, 'Patched ' + fix + ' hull at Havenlight. -' + (fix * repairPrice()) + ' cr.');
  playBlip(560, 0.1);
}

/* Refine Deep Ice into fuel anywhere: 2 ice -> 5 fuel, takes REFINE_TIME. */
function refineIce(state) {
  if (state.action) return;
  if (state.cargo.ice < 2) { addLog(state, 'Need 2 Deep Ice to refine fuel. Ostra holds the ice.'); return; }
  if (state.fuel >= state.fuelMax) { addLog(state, 'The tanks are already full.'); return; }
  state.action = {
    kind: 'refine', label: 'Refining Deep Ice…', t: 0, dur: REFINE_TIME,
    onDone: function (s) {
      s.cargo.ice -= 2;
      s.fuel = Math.min(s.fuelMax, s.fuel + 5);
      addLog(s, 'Refined 2 Deep Ice into 5 fuel. The tanks sigh.');
      playBlip(500, 0.12);
    }
  };
}

/* Repair hull with ore anywhere: 1 ore -> +10 hull, takes ORE_REPAIR_TIME. */
function repairWithOre(state) {
  if (state.action) return;
  const oreKey = state.cargo.basalt > 0 ? 'basalt' : (state.cargo.glass > 0 ? 'glass' : null);
  if (!oreKey) { addLog(state, 'No ore aboard to patch the hull with. Basalt or glass will do.'); return; }
  if (state.hull >= state.hullMax) { addLog(state, 'The hull is sound. Nothing to patch.'); return; }
  state.action = {
    kind: 'oreRepair', label: 'Patching hull with ore…', t: 0, dur: ORE_REPAIR_TIME,
    onDone: function (s) {
      s.cargo[oreKey] -= 1;
      s.hull = Math.min(s.hullMax, s.hull + 10);
      addLog(s, 'Patched the hull with 1 ' + RESOURCE_NAMES[oreKey] + '. +10 hull.');
      playBlip(540, 0.12);
    }
  };
}

/* Buy an upgrade at Havenlight. */
function buyUpgrade(state, id) {
  if (!dockedAtHaven(state)) { addLog(state, 'Upgrades are fitted at Havenlight only.'); return; }
  const up = UPGRADES.find(function (u) { return u.id === id; });
  if (!up || state.upgrades[id]) return;
  if (state.credits < up.cost) { addLog(state, 'Not enough credits for the ' + up.name + ' — ' + up.cost + ' cr.'); return; }
  state.credits -= up.cost;
  state.upgrades[id] = true;
  if (id === 'hull') { state.hullMax = 130; state.hull = Math.min(state.hull + 30, 130); }
  addLog(state, 'Fitted the ' + up.name + '. -' + up.cost + ' cr.');
  playBlip(800, 0.15);
}

/* Contract completion is checked whenever cargo or the relic changes at home. */
function checkContracts(state) {
  if (!state.contracts.harvest && state.cargo.kelp >= 6 && dockedAtHaven(state)) {
    state.contracts.harvest = true;
    if (state.sol <= SEASON_SOLS) {
      state.credits += 60; state.creditsEarned += 60;
      addLog(state, 'First Harvest complete. The vault crew will eat this winter. +60 cr.');
    } else {
      addLog(state, 'First Harvest done, but the season has passed — no payout now.');
    }
    playBlip(880, 0.2);
  }
  if (!state.contracts.charts && state.relic && dockedAtHaven(state)) {
    state.contracts.charts = true;
    if (state.sol <= SEASON_SOLS) {
      state.credits += 80; state.creditsEarned += 80;
      addLog(state, 'Old Charts recovered from Cindral. They name the hollow. +80 cr.');
    } else {
      addLog(state, 'Old Charts home, but the season has passed — no payout now.');
    }
    playBlip(880, 0.2);
    checkVictory(state);
  }
}

/* Win: 7/7 charted, Old Charts aboard, Nadir surveyed, home at Havenlight. */
function checkVictory(state) {
  if (state.mode === 'victory' || state.mode === 'defeat') return;
  if (chartedCount(state) === 7 && state.relic && state.nadirSurveyed && dockedAtHaven(state)) {
    state.mode = 'victory';
    state.victory = {
      worlds: 7, samples: state.samplesGathered,
      credits: state.creditsEarned, sols: state.sol, fuel: Math.round(state.fuel)
    };
    addLog(state, 'We brought the shores home. The vault opens. Something will grow here.');
    playBlip(990, 0.3);
  }
}

/* Lose: fuel dry away from home, or hull zero. */
function checkDefeat(state) {
  if (state.mode === 'victory' || state.mode === 'defeat') return;
  if (state.fuel <= 0 && !dockedAtHaven(state)) {
    state.mode = 'defeat'; state.defeatKind = 'adrift';
    addLog(state, 'The tanks are dry. We drift, and the vault keeps the seeds warm.');
  } else if (state.hull <= 0) {
    state.mode = 'defeat'; state.defeatKind = 'broken';
    addLog(state, 'The hull gave out. The vault is safe. The Shorekeeper will try again.');
  }
}
