/* log.js — the Shorekeeper's log: entries, Sol stamps, wrapping. */

function addLog(state, text, sol) {
  state.log.unshift({ sol: sol || state.sol, text: text });
  if (state.log.length > 40) state.log.length = 40;
}

/* Wrap a log line to ~42 characters per visual line, at most 2 lines. */
function wrapLogLine(text, maxChars) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if ((cur + ' ' + w).trim().length > maxChars && cur.length > 0) {
      lines.push(cur);
      cur = w;
    } else {
      cur = (cur + ' ' + w).trim();
    }
    if (lines.length >= 2) break;
  }
  if (lines.length < 2 && cur.length > 0) lines.push(cur);
  return lines;
}

function objectiveLine(state) {
  const charts = state.relic ? '1/1' : '0/1';
  const nadir = state.nadirSurveyed ? 'surveyed' : 'unsurveyed';
  return 'Chart the Seven Shores — ' + chartedCount(state) + '/7 charted · Old Charts ' +
    charts + ' · Nadir ' + nadir;
}
