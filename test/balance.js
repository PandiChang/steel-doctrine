'use strict';
/* Balance probe: scripted player strategies vs each ladder duelist.
   Not a pass/fail gate — prints win rate / avg frames / avg player HP left
   so tuning changes are measured, not guessed. Run: node test/balance.js */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeCtx() {
  return new Proxy({}, {
    get(t, prop) {
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      if (typeof prop === 'string') return t[prop] !== undefined ? t[prop] : function () {};
      return undefined;
    },
    set(t, prop, v) { t[prop] = v; return true; }
  });
}
function makeEl(id) {
  const classes = new Set(id && id.startsWith('screen-') && id !== 'screen-title' ? ['hidden'] : []);
  return {
    id, children: [], style: {}, disabled: false, textContent: '', innerHTML: '',
    classList: {
      toggle(c, force) { if (force === undefined) force = !classes.has(c); force ? classes.add(c) : classes.delete(c); },
      add(c) { classes.add(c); }, remove(c) { classes.delete(c); }, contains(c) { return classes.has(c); }
    },
    appendChild(c) { this.children.push(c); },
    getContext() { return makeCtx(); },
    addEventListener() {}, onclick: null
  };
}
const elements = {};
global.window = globalThis;
global.document = {
  getElementById(id) { return elements[id] || (elements[id] = makeEl(id)); },
  createElement() { return makeEl(null); }
};
global.addEventListener = () => {};
let pendingFrame = null;
global.requestAnimationFrame = cb => { pendingFrame = cb; };
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'game.js'), 'utf8'), { filename: 'game.js' });
const SD = global.SteelDoctrine;
const game = SD.game;
function frame() { const cb = pendingFrame; pendingFrame = null; cb(); }
function frames(n) { for (let i = 0; i < n; i++) frame(); }

const STRATEGIES = {
  'heavy-spam': (t, p, e) => { if (t % 46 === 0) SD.press('KeyK'); },
  'light-spam': (t, p, e) => { if (t % 18 === 0) SD.press('KeyJ'); },
  'turtle':     (t, p, e) => { SD.press('KeyL'); if (t % 90 === 0) SD.press('KeyK'); },
  'jump-spam':  (t, p, e) => { if (t % 40 === 0) SD.press('Space'); if (t % 40 === 12) SD.press('KeyJ'); },
  'mixed':      (t, p, e) => {
    if (t % 55 === 0) SD.press('KeyJ');
    if (t % 55 === 20) SD.press('KeyJ');
    if (t % 55 === 38) SD.press('KeyK');
    if (p.meter >= 100) SD.press('KeyU');
  }
};

const SCHOOL = process.argv[2] || 'katana';
const RUNS = parseInt(process.argv[3] || '12', 10);
console.log('school=' + SCHOOL + ' runs/cell=' + RUNS);
const only = process.argv[4];
for (const name of Object.keys(STRATEGIES).filter(n => !only || n === only)) {
  const cells = [];
  for (let li = 0; li < SD.LADDER.length; li++) {
    let wins = 0, hpLeft = 0, len = 0;
    for (let r = 0; r < RUNS; r++) {
      SD.autoBuild(SCHOOL, 'vitality', 'sharpened');
      game.ladderIdx = li; SD.startFight(); // autoBuild resets to rung 1; pin rung
      frames(90);
      let t = 0;
      while (t < 99 * 60 + 200 && game.phase !== 'end') {
        const p = game.player, e = game.enemy;
        if (name !== 'turtle') {
          if (e.x > p.x + 46) SD.press('KeyD'); else SD.release('KeyD');
          if (e.x < p.x - 46) SD.press('KeyA'); else SD.release('KeyA');
        }
        STRATEGIES[name](t, p, e);
        frame(); t++;
        SD.release('KeyJ'); SD.release('KeyK'); SD.release('Space'); SD.release('KeyU');
        if (name !== 'turtle') SD.release('KeyL');
      }
      SD.release('KeyA'); SD.release('KeyD'); SD.release('KeyL');
      if (game.player.hp > 0) wins++;
      hpLeft += Math.max(0, game.player.hp) / game.player.maxHp;
      len += t;
    }
    cells.push('L' + (li + 1) + ' ' + Math.round(100 * wins / RUNS) + '% hp' + Math.round(100 * hpLeft / RUNS) + '% ' + Math.round(len / RUNS / 60) + 's');
  }
  console.log(name.padEnd(11), cells.join(' | '));
}
