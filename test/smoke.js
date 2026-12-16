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
function key(code, isDown, repeat) {
  for (const fn of keyHandlers) fn({ code, repeat: !!repeat, preventDefault() {} });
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
game.player.state = 'idle'; game.enemy.x = 880; game.enemy.ai.thinkT = 9999;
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


// ---- 11. round clock: timeout decides by HP fraction, tie loses ----
SD.autoBuild('katana', 'vitality', 'sharpened');
runFrames(100);
game.player.hp = game.player.maxHp; game.enemy.hp = 1; game.roundT = 2;
runFrames(5);
ok(game.timedOut === true && game.phase === 'end' && game.enemy.hp <= 0, 'timeout: higher HP fraction wins');
runFrames(120);
SD.autoBuild('katana', 'vitality', 'sharpened');
runFrames(100);
game.player.hp = game.player.maxHp / 2; game.enemy.hp = game.enemy.maxHp / 2; game.roundT = 2;
runFrames(5);
ok(game.timedOut === true && game.player.hp <= 0, 'timeout: tie ruled challenger loss');
runFrames(120);
ok(game.roundT === 0, 'round clock stops at zero, got ' + game.roundT);

// ---- 12. polish regressions (2026-12-16) ----
// facing locks mid-swing: crossing behind a swinging fighter dodges it
SD.autoBuild('katana', 'vitality', 'sharpened'); runFrames(100);
game.player.x = 400; game.enemy.x = 470; game.player.facing = 1;
SD.press('KeyJ'); runFrames(2); SD.release('KeyJ');
game.enemy.x = 330; // cross behind during startup
runFrames(3);
ok(game.player.facing === 1, 'facing locked during attack, facing=' + game.player.facing);
// holding block through blockstun must not re-arm the parry window
runFrames(40);
game.player.state = 'idle'; game.player.x = 300; game.enemy.x = 880; game.enemy.ai.thinkT = 9999;
SD.press('KeyL'); runFrames(3);
ok(game.frame - game.player.blockPressedFrame <= 9, 'fresh block press arms parry window');
game.player.state = 'blockstun'; game.player.stateT = 5; game.player.stunOverride = 1;
runFrames(4);
ok(game.player.state === 'block' && game.frame - game.player.blockPressedFrame > 9,
  'held block does not re-arm parry (age=' + (game.frame - game.player.blockPressedFrame) + ')');
SD.release('KeyL'); runFrames(5);
// flurry cannot teleport across the arena
SD.autoBuild('daggers', 'swift', 'feather'); runFrames(100);
game.player.x = 100; game.enemy.x = 880; game.player.meter = 100;
SD.press('KeyU'); runFrames(4); SD.release('KeyU');
ok(game.player.x <= 300, 'flurry long-range capped, x=' + Math.round(game.player.x));
// dash has a cooldown
runFrames(60);
game.player.state = 'idle'; game.player.x = 300; game.enemy.x = 880; game.enemy.ai.thinkT = 9999;
SD.press('ShiftLeft'); runFrames(2); SD.release('ShiftLeft');
ok(game.player.dashCd > 0, 'dash starts cooldown, cd=' + game.player.dashCd);
runFrames(16); // dash over, cooldown still running
SD.press('ShiftLeft'); runFrames(2); SD.release('ShiftLeft');
ok(game.player.state !== 'dash', 'second dash blocked by cooldown, state=' + game.player.state);
// AI reflex decides once per incoming attack
SD.autoBuild('katana', 'vitality', 'sharpened'); runFrames(100);
game.player.x = game.enemy.x - 60; game.enemy.state = 'idle';
SD.press('KeyJ'); runFrames(1); SD.release('KeyJ');
game.enemy.ai.seenAttackId = game.player.attackId; // pretend already decided: no block
runFrames(4);
ok(game.enemy.state !== 'block', 'AI does not re-roll reflex for same attack, state=' + game.enemy.state);
// timeout loser enters ko state
SD.autoBuild('katana', 'vitality', 'sharpened'); runFrames(100);
game.player.hp = game.player.maxHp; game.enemy.hp = 1; game.roundT = 2;
runFrames(5);
ok(game.enemy.state === 'ko', 'timeout loser in ko state, state=' + game.enemy.state);
// sound layer is headless-safe and M toggles mute
let sfxOk = true;
try { for (const n of ['swing','hit','heavyHit','block','parry','jump','dash','special','ko','ui','tick']) SD.sfx(n); }
catch (e) { sfxOk = false; }
ok(sfxOk, 'sfx() no-ops safely without AudioContext');
key('KeyM', true); const muted1 = SD.audio.muted;
key('KeyM', true);
ok(muted1 === true && SD.audio.muted === false, 'M toggles mute on/off');
key('KeyM', true); key('KeyM', true, true); key('KeyM', true, true);
ok(SD.audio.muted === true, 'holding M (key repeat) does not re-toggle mute');
key('KeyM', true);

fs.writeFileSync(path.join(__dirname, 'smoke.log'), log.join('\n') + '\n');
console.log(log.join('\n'));
console.log(process.exitCode ? 'SMOKE FAILED' : 'SMOKE OK');
