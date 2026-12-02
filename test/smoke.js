'use strict';
/* Headless smoke test for STEEL DOCTRINE.
   Stubs DOM + Canvas, loads game.js, drives: title -> build -> intro -> fight
   -> KO -> overlay, plus pause, edge clamping and an extreme build.
   Run: node test/smoke.js  (exit 1 on any failure) */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const log = [];
function ok(cond, label) { log.push((cond ? 'PASS ' : 'FAIL ') + label); if (!cond) process.exitCode = 1; }

// ---- DOM stubs ----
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
const keyHandlers = [];
global.addEventListener = (type, fn) => { if (type === 'keydown') keyHandlers.push(fn); };
let pendingFrame = null;
global.requestAnimationFrame = cb => { pendingFrame = cb; };

vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'game.js'), 'utf8'), { filename: 'game.js' });

const SD = global.SteelDoctrine;
const game = SD.game;
function runFrames(n) { for (let i = 0; i < n; i++) { const cb = pendingFrame; pendingFrame = null; cb(); } }
function key(code, isDown) {
  for (const fn of keyHandlers) fn({ code, preventDefault() {} });
  if (isDown) SD.press(code); else SD.release(code);
}

// ---- 1. boot ----
ok(game.mode === 'title', 'boots to title screen');
runFrames(5);
ok(true, 'renders title frames without throwing');

// ---- 2. build -> fight ----
SD.autoBuild('katana', 'vitality', 'sharpened');
ok(game.mode === 'fight' && game.player && game.enemy, 'autoBuild starts a fight');
ok(game.player.maxHp === 125, 'vitality talisman applied (hp 100 -> 125), got ' + game.player.maxHp);
runFrames(100);
ok(game.phase === 'fight', 'intro phase ends into fight phase, got ' + game.phase);

// ---- 3. combat: approach + attack until damage lands ----
SD.press('KeyD');
let dmgFrame = -1;
for (let i = 0; i < 900 && dmgFrame < 0; i++) {
  runFrames(1);
  if (i % 20 === 0) { SD.press('KeyJ'); }
  if (game.enemy.hp < game.enemy.maxHp) dmgFrame = i;
}
SD.release('KeyD');
ok(dmgFrame >= 0, 'player light attack dealt damage within 900 frames (frame ' + dmgFrame + ')');
ok(game.habits.light > 0, 'habit tracking counted light attacks: ' + game.habits.light);

// ---- 4. block / meter / special plumbing ----
SD.press('KeyL'); runFrames(30); SD.release('KeyL');
ok(true, 'block held 30 frames without throwing');
game.player.meter = 100;
SD.press('KeyU'); runFrames(5); SD.release('KeyU');
ok(game.player.meter === 0 || game.player.moveKind === 'special', 'special consumed meter / started');

// ---- 5. pause & resume via keyboard handler ----
key('KeyP', true);
ok(game.paused === true, 'P pauses the fight');
runFrames(10);
key('KeyP', true);
ok(game.paused === false, 'P resumes the fight');

// ---- 6. edge clamping: shove player to both walls ----
game.player.x = -500; runFrames(3);
ok(game.player.x >= 40, 'player clamped at left wall, x=' + game.player.x);
game.player.x = 5000; runFrames(3);
ok(game.player.x <= 920, 'player clamped at right wall, x=' + game.player.x);

// ---- 7. force a KO -> end phase -> result overlay ----
game.enemy.hp = 1; game.enemy.x = game.player.x + 50; game.enemy.state = 'idle';
for (let i = 0; i < 400 && game.phase !== 'end'; i++) { runFrames(1); if (i % 15 === 0) SD.press('KeyJ'); }
ok(game.phase === 'end', 'lethal hit triggers end phase');
runFrames(120);
ok(!elements['screen-overlay'].classList.contains('hidden'), 'result overlay shown after KO');
ok(game.wins === 1, 'win recorded (wins=' + game.wins + ')');

// ---- 8. extreme build: hammer + lifedrain/executioner vs final boss ----
game.ladderIdx = 4;
SD.autoBuild('hammer', 'lifedrain', 'executioner');
runFrames(100);
let frames = 0;
while (frames < 20000 && game.phase !== 'end') {
  // crude aggressive bot: walk toward enemy, alternate heavy/light, block sometimes
  const p = game.player, e = game.enemy;
  if (e.x > p.x) SD.press('KeyD'); else SD.press('KeyA');
  if (frames % 30 === 0) SD.press('KeyK');
  if (frames % 47 === 0) SD.press('KeyJ');
  if (frames % 200 === 0) SD.press('ShiftLeft');
  runFrames(1); frames++;
  SD.release('KeyA'); SD.release('KeyD');
}
ok(frames < 20000, 'extreme-build fight vs Grandmaster resolved in ' + frames + ' frames (phase=' + game.phase + ', php=' + Math.round(game.player.hp) + ', ehp=' + Math.round(game.enemy.hp) + ')');
runFrames(120);
ok(!elements['screen-overlay'].classList.contains('hidden'), 'overlay shown after boss fight');

// ---- 9. every school can start a move of each kind without throwing ----
for (const s of Object.keys(SD.SCHOOLS)) {
  SD.autoBuild(s, 'swift', 'feather');
  runFrames(90);
  for (const code of ['KeyJ', 'KeyK']) { SD.press(code); runFrames(40); }
  game.player.meter = 100; SD.press('KeyU'); runFrames(60);
}
ok(true, 'all 4 schools exercised light/heavy/special without throwing');

// ---- 10. regression: katana dashSlash must actually travel ----
SD.autoBuild('katana', 'adrenaline', 'swift');
runFrames(90);
game.player.x = 200; game.enemy.x = 880; game.player.meter = 100;
const x0 = game.player.x;
SD.press('KeyU'); runFrames(40);
ok(game.player.x - x0 > 100, 'dashSlash travelled ' + Math.round(game.player.x - x0) + 'px (expected > 100)');

fs.writeFileSync(path.join(__dirname, 'smoke.log'), log.join('\n') + '\n');
console.log(log.join('\n'));
console.log(process.exitCode ? 'SMOKE FAILED' : 'SMOKE OK');
