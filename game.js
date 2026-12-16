'use strict';
/* STEEL DOCTRINE — weapon-school build fighter.
   Pure Canvas 2D, no external assets, no network, no API keys.
   Build a loadout (school + 2 talismans), climb a 5-duelist ladder.
   The duelists study your habits and adapt between and during fights. */

// ---------------------------------------------------------------- data
const W = 960, H = 540, GROUND = 452, GRAV = 0.75, STAGE_MIN = 40, STAGE_MAX = 920;

// Each school is a full moveset: stats + light/heavy/special move data.
// startup/active/recover are frames at 60fps. range is px in front of fighter.
const SCHOOLS = {
  katana: {
    name: 'Katana', epithet: 'Iai Storm', color: '#e8e8f2', accent: '#8fd0ff',
    hp: 100, speed: 3.6, jumpVel: -13.5,
    desc: 'Blinding draw-cuts. A three-hit light chain and a dashing iaido special. Fragile but relentless.',
    light: { startup: 5, active: 4, recover: 9, dmg: 6, range: 74, kb: 2.2, chain: 3, chainWindow: 16 },
    heavy: { startup: 13, active: 5, recover: 20, dmg: 15, range: 82, kb: 6 },
    special: { type: 'dashSlash', dmg: 22, startup: 8, active: 10, recover: 16, range: 86, kb: 7 },
    specialName: 'Iaido: Crossing Moon'
  },
  hammer: {
    name: 'Warhammer', epithet: 'Mountain Breaker', color: '#d8b28a', accent: '#ff9d5c',
    hp: 118, speed: 2.5, jumpVel: -12,
    desc: 'Slow, armored swings that crush guard. Heavy attacks keep their armor frames — trade and win.',
    light: { startup: 9, active: 4, recover: 14, dmg: 8, range: 70, kb: 3.5, chain: 2, chainWindow: 14 },
    heavy: { startup: 19, active: 6, recover: 27, dmg: 21, range: 86, kb: 10, armor: true },
    special: { type: 'slam', dmg: 24, startup: 16, active: 8, recover: 24, range: 120, kb: 11 },
    specialName: 'Mountainfall Slam'
  },
  daggers: {
    name: 'Twin Daggers', epithet: 'Twin Fangs', color: '#b8f0c8', accent: '#5ce8a0',
    hp: 88, speed: 4.3, jumpVel: -14.5, doubleJump: true, critChance: 0.22, critMul: 1.6,
    desc: 'Fastest feet in the arena, double jump, and crits on every third heartbeat. Low health, high chaos.',
    light: { startup: 4, active: 3, recover: 7, dmg: 5, range: 60, kb: 1.6, chain: 4, chainWindow: 13 },
    heavy: { startup: 11, active: 4, recover: 17, dmg: 12, range: 66, kb: 4 },
    special: { type: 'flurry', dmg: 6, hits: 5, startup: 6, active: 26, recover: 14, range: 70, kb: 3 },
    specialName: 'Shadow Flurry'
  },
  spear: {
    name: 'Spear', epithet: 'Sky Piercer', color: '#f0d8a0', accent: '#ffd75c',
    hp: 108, speed: 3.1, jumpVel: -13,
    desc: 'Controls the mid-range with the longest reach in the game. Its dive special punishes from the sky.',
    light: { startup: 7, active: 4, recover: 11, dmg: 7, range: 108, kb: 2.6, chain: 2, chainWindow: 15 },
    heavy: { startup: 15, active: 5, recover: 21, dmg: 17, range: 118, kb: 7 },
    special: { type: 'dive', dmg: 20, startup: 10, active: 14, recover: 18, range: 96, kb: 8 },
    specialName: 'Falling Star Dive'
  }
};

const TALISMANS = {
  vitality:  { name: 'Jade Vitality',  desc: '+25 max health.', apply: b => { b.hpMul += 0.25; } },
  sharpened: { name: 'Whetstone Oath', desc: '+15% damage on every strike.', apply: b => { b.dmgMul += 0.15; } },
  swift:     { name: 'Wind Sandals',   desc: '+14% movement speed, longer dash.', apply: b => { b.speedMul += 0.14; b.dashMul += 0.25; } },
  lifedrain: { name: 'Crimson Siphon', desc: 'Heal 10% of damage you deal.', apply: b => { b.lifedrain += 0.10; } },
  ironskin:  { name: 'Iron Skin Sutra', desc: 'Take 15% less damage.', apply: b => { b.defMul -= 0.15; } },
  adrenaline:{ name: 'Adrenal Charm',  desc: 'Gain special meter 40% faster.', apply: b => { b.meterMul += 0.40; } },
  feather:   { name: 'Feather Fall',   desc: 'Floatier jump (+1 air dash for every school).', apply: b => { b.gravMul -= 0.22; b.airDash = true; } },
  executioner:{ name: 'Executioner\'s Seal', desc: '+30% damage to foes below 35% health.', apply: b => { b.execute += 0.30; } }
};

// The ladder: five duelists, escalating difficulty + distinct schools.
// adapt: how strongly this duelist counters your dominant habit.
const LADDER = [
  { name: 'Rookie Ren',   school: 'spear',   color: '#c9a86a', reaction: 26, aggression: 0.45, blockChance: 0.30, parryChance: 0.03, dmgMul: 0.85, hpMul: 0.9,  adapt: 0.25, quote: 'First time past the gate. Go easy on me?' },
  { name: 'Sister Bao',   school: 'daggers', color: '#7fd8a0', reaction: 21, aggression: 0.62, blockChance: 0.38, parryChance: 0.07, dmgMul: 0.95, hpMul: 1.0,  adapt: 0.45, quote: 'I counted your steps from the stands. All of them.' },
  { name: 'Old Ferran',   school: 'hammer',  color: '#c98a5c', reaction: 18, aggression: 0.5,  blockChance: 0.50, parryChance: 0.12,  dmgMul: 1.05, hpMul: 1.1,  adapt: 0.6,  quote: 'Forty years I have held this yard. Habits are heavy things.' },
  { name: 'The Listener', school: 'katana',  color: '#aab4e8', reaction: 14, aggression: 0.66, blockChance: 0.58, parryChance: 0.18, dmgMul: 1.1,  hpMul: 1.05, adapt: 0.8,  quote: 'You breathe before you strike. I only listen for that.' },
  { name: 'Grandmaster Wu', school: 'katana', color: '#f2c14e', reaction: 11, aggression: 0.74, blockChance: 0.66, parryChance: 0.25, dmgMul: 1.18, hpMul: 1.2, adapt: 1.0, quote: 'Show me a fighter with no habits, and I will show you a ghost.' }
];

// ---------------------------------------------------------------- state
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const game = {
  mode: 'title',        // title | build | fight | over
  paused: false,
  frame: 0,
  hitstop: 0,
  shake: 0,
  phase: 'intro',       // intro | fight | end
  phaseT: 0,
  roundT: 99 * 60,      // round clock in frames; timeout decides by HP fraction
  timedOut: false,
  ladderIdx: 0,
  player: null,
  enemy: null,
  particles: [],
  floaters: [],         // damage numbers / callouts
  // player habit tracking across the whole run — the ladder adapts to this
  habits: { light: 0, heavy: 0, block: 0, jump: 0, dash: 0, parry: 0 },
  build: null,          // { school, talismans:[a,b] }
  wins: 0
};

const keys = {};
const pressed = {};     // edge-triggered, consumed each frame
addEventListener('keydown', e => {
  if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code)) e.preventDefault();
  if (!keys[e.code]) pressed[e.code] = true;
  keys[e.code] = true;
  initAudio();
  if (e.repeat) return; // holding P/M/Enter must not re-toggle
  if (e.code === 'KeyM') audio.muted = !audio.muted;
  if ((e.code === 'KeyP' || e.code === 'Escape') && game.mode === 'fight') togglePause();
  if (e.code === 'Enter' && game.mode === 'title') { game.mode = 'build'; renderBuildCards(); showScreen('build'); }
  else if (e.code === 'Enter' && game.mode === 'build' && sel.school && sel.talismans.size === 2) confirmBuild();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; for (const k in pressed) delete pressed[k]; if (game.mode === 'fight' && game.phase === 'fight') { game.paused = true; showScreen('pause'); } });

function down(...codes) { return codes.some(c => keys[c]); }
function hit(...codes) { return codes.some(c => pressed[c]); }

// ---------------------------------------------------------------- build / fighters
function freshBuildMods() {
  return { hpMul: 1, dmgMul: 1, speedMul: 1, dashMul: 1, defMul: 1, meterMul: 1,
           gravMul: 1, lifedrain: 0, execute: 0, airDash: false };
}

function makeFighter(schoolKey, buildMods, isPlayer, x, facing) {
  const s = SCHOOLS[schoolKey];
  const maxHp = Math.round(s.hp * (buildMods ? buildMods.hpMul : 1));
  return {
    schoolKey, s, isPlayer,
    x, y: GROUND, vx: 0, vy: 0, facing,
    w: 34, h: 96,
    hp: maxHp, maxHp,
    meter: 0,
    state: 'idle',      // idle|attack|block|hitstun|blockstun|dash|ko
    stateT: 0,
    move: null,         // current move data
    moveKind: null,     // light|heavy|special
    moveHitDone: false, flurryHits: 0,
    chainCount: 0, chainT: 0,
    onGround: true, jumpsUsed: 0, airDashUsed: false,
    blockPressedFrame: -999, parried: false,
    attackId: 0, dashCd: 0, hpGhost: maxHp,
    flash: 0, walkT: 0,
    mods: buildMods || freshBuildMods(),
    ai: null            // filled for enemy
  };
}

function makeAI(def) {
  return {
    def, thinkT: 30, plan: 'approach', planT: 0,
    blockUntil: -1, seenAttackId: -1, seenWhiffId: -1, antiAirCd: 0
  };
}

function startFight() {
  const def = LADDER[game.ladderIdx];
  game.player = makeFighter(game.build.school, game.build.mods, true, 240, 1);
  const enemyMods = freshBuildMods(); enemyMods.dmgMul = def.dmgMul; enemyMods.hpMul = def.hpMul;
  game.enemy = makeFighter(def.school, enemyMods, false, 720, -1);
  game.enemy.ai = makeAI(def);
  game.phase = 'intro'; game.phaseT = 0; game.roundT = 99 * 60; game.timedOut = false;
  game.particles = []; game.floaters = []; game.hitstop = 0; game.shake = 0;
  game.mode = 'fight'; game.paused = false;
  showScreen(null);
}

function dominantHabit() {
  const h = game.habits;
  const entries = [['light', h.light], ['block', h.block], ['jump', h.jump], ['heavy', h.heavy], ['dash', h.dash]];
  entries.sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((a, e) => a + e[1], 0);
  if (total < 6) return null;
  return entries[0][1] / total > 0.34 ? entries[0][0] : null;
}

// ---------------------------------------------------------------- combat
function startMove(f, kind) {
  const mv = f.s[kind];
  f.state = 'attack'; f.stateT = 0; f.move = mv; f.moveKind = kind;
  f.moveHitDone = false; f.flurryHits = 0; f.parried = false; f.attackId++;
  sfx(kind === 'special' ? 'special' : 'swing');
  if (kind === 'special') {
    if (mv.type === 'dashSlash') { f.vx = f.facing * 13; }
    if (mv.type === 'dive') { f.vy = -9; f.vx = f.facing * 5.5; f.onGround = false; }
    if (mv.type === 'flurry') { // blink toward the opponent, but only from mid-range
      const foe = f.isPlayer ? game.enemy : game.player;
      const gap = Math.abs(foe.x - f.x);
      if (gap <= 300) f.x = clamp(foe.x - f.facing * 52, STAGE_MIN, STAGE_MAX);
      else f.x = clamp(f.x + f.facing * 180, STAGE_MIN, STAGE_MAX); // long range: dash-step, no free teleport
    }
  }
}

function movePhase(f) {
  const mv = f.move;
  if (f.stateT < mv.startup) return 'startup';
  if (f.stateT < mv.startup + mv.active) return 'active';
  return 'recover';
}

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

function gainMeter(f, amt) { f.meter = clamp(f.meter + amt * f.mods.meterMul, 0, 100); }

function applyHit(att, def, mv, kind) {
  const now = game.frame;
  if (def.state === 'ko' || def.hp <= 0) return; // never resurrect a finished fighter
  const blocking = def.state === 'block' || def.state === 'blockstun';
  // Parry: defender raised guard within the parry window right before impact.
  if (blocking && now - def.blockPressedFrame <= 9 && def.state !== 'blockstun') {
    def.parried = true; game.habits.parry += def.isPlayer ? 1 : 0;
    att.state = 'hitstun'; att.stateT = 0; att.move = null;
    att.stunOverride = 26;
    gainMeter(def, 22);
    spawnSparks(def.x + def.facing * 20, def.y - 60, '#ffe98a', 14);
    addFloater(def.x, def.y - 120, 'PARRY!', '#ffe98a'); sfx('parry');
    game.hitstop = Math.max(game.hitstop, 5);
    return;
  }
  let dmg = mv.dmg * att.mods.dmgMul;
  if (!blocking && att.s.critChance && Math.random() < att.s.critChance) {
    dmg *= att.s.critMul;
    addFloater(def.x, def.y - 128, 'CRIT', '#ff7d6b');
  }
  if (att.mods.execute && def.hp / def.maxHp < 0.35) dmg *= 1 + att.mods.execute;
  dmg *= def.mods.defMul;
  const armored = def.state === 'attack' && def.move && def.move.armor && movePhase(def) !== 'recover';
  let dealt = dmg;
  if (blocking) {
    const chipRate = kind === 'heavy' || kind === 'special' ? 0.25 : 0.1;
    dmg *= chipRate; dealt = dmg;
    def.hp = Math.max(0, def.hp - dmg);
    def.state = 'blockstun'; def.stateT = 0; def.stunOverride = kind === 'light' ? 8 : 15;
    def.vx = att.facing * mv.kb * 0.9;
    gainMeter(def, 6); gainMeter(att, 4);
    spawnSparks(def.x + def.facing * 18, def.y - 60, '#9fb4ff', 6);
    addFloater(def.x, def.y - 118, Math.round(dmg) + ' chip', '#9fb4ff'); sfx('block');
  } else if (armored) {
    dealt = dmg * 0.85; // armor prevents the stun, not most of the damage
    def.hp = Math.max(0, def.hp - dealt);
    gainMeter(def, 8); gainMeter(att, 6);
    addFloater(def.x, def.y - 118, Math.round(dealt) + '', '#ffb27d');
    spawnSparks(def.x, def.y - 60, '#ffb27d', 8);
    // armored defender does NOT get stunned — the trade favors the hammer
  } else {
    def.hp = Math.max(0, def.hp - dmg);
    def.state = 'hitstun'; def.stateT = 0; def.move = null;
    def.stunOverride = kind === 'light' ? 11 : 19;
    def.vx = att.facing * mv.kb;
    if (kind !== 'light') { def.vy = Math.min(def.vy, -2.5); def.onGround = false; }
    gainMeter(def, 9); gainMeter(att, 7);
    spawnSparks(def.x - att.facing * 10, def.y - 62, '#ff5c48', 10);
    addFloater(def.x, def.y - 118, Math.round(dmg) + '', '#ffffff');
    if (kind === 'light' && att.chainCount > 0) addFloater(att.x, att.y - 132, 'CHAIN x' + (att.chainCount + 1), att.s.accent);
    game.shake = Math.max(game.shake, kind === 'light' ? 2 : 5);
    game.hitstop = Math.max(game.hitstop, kind === 'light' ? 2 : 4); sfx(kind === 'light' ? 'hit' : 'heavyHit');
  }
  if (att.mods.lifedrain && dealt > 0) att.hp = Math.min(att.maxHp, att.hp + dealt * att.mods.lifedrain);
  if (def.hp <= 0) { sfx('ko'); def.state = 'ko'; def.stateT = 0; def.vx = att.facing * 6; def.vy = -5; def.onGround = false; }
}

function tryHit(att, def) {
  if (att.state === 'ko') return;
  const mv = att.move; if (!mv || movePhase(att) !== 'active') return;
  const isFlurry = mv.type === 'flurry';
  if (att.moveHitDone && !isFlurry) return;
  if (isFlurry && att.stateT % 5 !== 0) return;      // flurry ticks every 5 frames
  if (isFlurry && att.flurryHits >= mv.hits) return;
  const reach = mv.range;
  const dx = (def.x - att.x) * att.facing;
  const dy = Math.abs((def.y - 48) - (att.y - 48));
  if (dx > -14 && dx < reach + def.w && dy < (att.moveKind === 'light' ? 76 : 90)) { // heavies swat jump-ins
    att.moveHitDone = true; att.flurryHits++;
    applyHit(att, def, mv, att.moveKind);
  }
}

function updateFighter(f, foe) {
  f.stateT++;
  if (f.flash > 0) f.flash--;
  if (f.chainT > 0) { f.chainT--; if (f.chainT === 0) f.chainCount = 0; }

  // gravity & ground
  if (!f.onGround) {
    f.vy += GRAV * f.mods.gravMul;
    f.y += f.vy;
    if (f.y >= GROUND) {
      if (f.vy > 7) spawnSparks(f.x, GROUND - 2, 'rgba(200,190,170,.9)', 7); // landing dust
      f.y = GROUND; f.vy = 0; f.onGround = true; f.jumpsUsed = 0; f.airDashUsed = false;
    }
  }
  // horizontal drift (knockback / dash / special movement)
  if (f.state === 'hitstun' || f.state === 'blockstun' || f.state === 'ko' ||
      (f.state === 'attack' && f.move && (f.move.type === 'dashSlash' || f.move.type === 'dive'))) {
    f.x += f.vx;
    // dashSlash keeps its momentum so the iaido cut actually crosses the arena gap
    const decay = (f.state === 'attack' && f.move && f.move.type === 'dashSlash') ? 0.93 : (f.onGround ? 0.8 : 0.96);
    f.vx *= decay;
  }
  f.x = clamp(f.x, STAGE_MIN, STAGE_MAX);
  // body push: fighters cannot occupy the same spot while both grounded
  if (f.onGround && foe.onGround && Math.abs(f.x - foe.x) < 30 && f.state !== 'ko') {
    const push = (30 - Math.abs(f.x - foe.x)) / 2 * Math.sign(f.x - foe.x || 1);
    f.x = clamp(f.x + push, STAGE_MIN, STAGE_MAX);
  }
  // facing locks during attack/stun/dash: crossing over a swinging fighter dodges it
  if (f.state === 'idle' || f.state === 'block') f.facing = foe.x >= f.x ? 1 : -1;
  if (f.dashCd > 0) f.dashCd--;
  if (f.hpGhost > f.hp) f.hpGhost = Math.max(f.hp, f.hpGhost - 0.35); else f.hpGhost = f.hp;

  switch (f.state) {
    case 'hitstun': case 'blockstun':
      if (f.stateT >= (f.stunOverride || 12)) { f.state = 'idle'; f.stateT = 0; f.stunOverride = 0; }
      break;
    case 'attack': {
      const mv = f.move;
      if (f.stateT >= mv.startup + mv.active + mv.recover) {
        if (f.moveKind === 'light' && mv.chain && f.moveHitDone) {
          f.chainCount = Math.min(f.chainCount + 1, mv.chain);
          f.chainT = mv.chainWindow;
        } else f.chainCount = 0;
        f.state = 'idle'; f.stateT = 0; f.move = null;
      }
      break;
    }
    case 'dash':
      if (f.stateT >= 13) { f.state = 'idle'; f.stateT = 0; }
      break;
  }
}

// ---------------------------------------------------------------- player input
function updatePlayer(p, foe) {
  if (p.state === 'ko' || game.phase !== 'fight') return;
  const busy = p.state === 'attack' || p.state === 'hitstun' || p.state === 'blockstun' || p.state === 'dash';
  const wantBlock = down('KeyL', 'KeyS', 'ArrowDown');

  if (!busy) {
    if (wantBlock) {
      if (p.state !== 'block') {
        p.state = 'block';
        // parry window only on a fresh press — holding through blockstun must not re-arm it
        if (hit('KeyL', 'KeyS', 'ArrowDown')) { p.blockPressedFrame = game.frame; game.habits.block++; }
        else p.blockPressedFrame = game.frame - 60;
      }
    } else if (p.state === 'block') p.state = 'idle';

    if (p.state !== 'block') {
      let mv = 0;
      if (down('KeyA', 'ArrowLeft')) mv -= 1;
      if (down('KeyD', 'ArrowRight')) mv += 1;
      if (mv !== 0 && p.onGround) { p.x += mv * p.s.speed * p.mods.speedMul; p.walkT++; }
      else if (mv !== 0) { p.x += mv * p.s.speed * p.mods.speedMul * 0.7; }

      if (hit('KeyW', 'ArrowUp', 'Space')) {
        if (p.onGround) { p.vy = p.s.jumpVel; p.onGround = false; p.jumpsUsed = 1; game.habits.jump++; sfx('jump'); }
        else if (p.s.doubleJump && p.jumpsUsed < 2) { p.vy = p.s.jumpVel * 0.92; p.jumpsUsed = 2; game.habits.jump++; sfx('jump'); spawnSparks(p.x, p.y - 6, p.s.accent, 6); }
      }
      if (hit('ShiftLeft', 'ShiftRight')) {
        const canAir = (p.onGround || (p.mods.airDash && !p.airDashUsed) || p.s.doubleJump) && p.dashCd <= 0;
        if (canAir) {
          p.state = 'dash'; p.stateT = 0; p.dashCd = 26; sfx('dash');
          const dir = mv !== 0 ? mv : p.facing;
          p.vx = dir * 9.5 * p.mods.dashMul;
          if (!p.onGround) p.airDashUsed = true;
          game.habits.dash++;
          spawnTrail(p);
        }
      }
      if (p.state !== 'dash') {
        if (hit('KeyJ')) {
          if (p.chainT > 0 && p.chainCount >= (p.s.light.chain || 1)) { /* chain spent */ }
          else { startMove(p, 'light'); game.habits.light++; }
        } else if (hit('KeyK')) { startMove(p, 'heavy'); game.habits.heavy++; }
        else if (hit('KeyU') && p.meter >= 100) { p.meter = 0; startMove(p, 'special'); }
      }
    }
  } else if (p.state === 'block' && !wantBlock) {
    p.state = 'idle';
  }
  // dash movement
  if (p.state === 'dash') { p.x += p.vx; p.vx *= 0.86; spawnTrail(p); }
  p.x = clamp(p.x, STAGE_MIN, STAGE_MAX);
}

// ---------------------------------------------------------------- AI
function updateAI(e, foe) {
  if (e.state === 'ko' || game.phase !== 'fight') return;
  const ai = e.ai, def = ai.def;
  const busy = e.state === 'attack' || e.state === 'hitstun' || e.state === 'blockstun' || e.state === 'dash';
  const dist = Math.abs(foe.x - e.x);
  const habit = dominantHabit();
  const adapt = def.adapt;

  if (ai.antiAirCd > 0) ai.antiAirCd--;
  // Reflex block/parry: ONE decision per incoming attack, taken after a
  // reaction delay scaled by the duelist — fast lights are harder to read
  // than slow heavies, and probabilities mean what the ladder table says.
  const foeAttacking = foe.state === 'attack' && foe.move && movePhase(foe) === 'startup';
  if (!busy && e.state !== 'block' && foeAttacking && ai.seenAttackId !== foe.attackId &&
      foe.stateT >= Math.min(foe.move.startup - 1, Math.max(1, Math.round(def.reaction / 4))) &&
      dist < foe.move.range + 70) {
    ai.seenAttackId = foe.attackId;
    let blockP = def.blockChance, parryP = def.parryChance;
    if (habit === 'light' && foe.moveKind === 'light') { parryP += 0.22 * adapt; blockP += 0.1 * adapt; }
    if (habit === 'heavy' && foe.moveKind === 'heavy') { parryP += 0.18 * adapt; blockP += 0.15 * adapt; }
    const holdUntil = game.frame + (foe.move.startup - foe.stateT) + foe.move.active + 5;
    if (Math.random() < parryP) { // timed guard = parry attempt
      e.state = 'block'; e.blockPressedFrame = game.frame; ai.blockUntil = holdUntil;
    } else if (Math.random() < blockP) {
      e.state = 'block'; e.blockPressedFrame = game.frame - 20; ai.blockUntil = holdUntil; // held guard
    }
  }
  // Whiff punish: a missed swing in range is an invitation, once per swing.
  if (!busy && e.state !== 'block' && foe.state === 'attack' && foe.move &&
      movePhase(foe) === 'recover' && !foe.moveHitDone && ai.seenWhiffId !== foe.attackId &&
      dist < e.s.heavy.range + 26) {
    ai.seenWhiffId = foe.attackId;
    if (Math.random() < 0.25 + 0.55 * def.aggression + (habit === 'heavy' ? 0.15 * adapt : 0)) {
      startMove(e, foe.moveKind === 'light' ? 'light' : 'heavy'); return;
    }
  }
  // Anti-air: swat jump-ins on the way down, on a cooldown so it stays fair.
  if (!busy && e.state !== 'block' && !foe.onGround && foe.vy > -2 && dist < 150 && ai.antiAirCd <= 0) {
    ai.antiAirCd = 70;
    if (Math.random() < (habit === 'jump' ? 0.45 + 0.4 * adapt : 0.3)) { startMove(e, 'heavy'); return; }
  }
  if (busy) { if (e.state === 'dash') { e.x += e.vx; e.vx *= 0.86; } return; }
  if (e.state === 'block') {
    if (game.frame >= ai.blockUntil && Math.random() < 0.5) e.state = 'idle'; else return;
  }

  ai.thinkT--;
  if (ai.thinkT > 0) {
    // keep walking toward plan target between decisions
    if (ai.plan === 'approach' && dist > e.s.light.range * 0.8) e.x += Math.sign(foe.x - e.x) * e.s.speed * 0.92;
    if (ai.plan === 'retreat' && dist < 190) e.x -= Math.sign(foe.x - e.x) * e.s.speed * 0.8;
    e.x = clamp(e.x, STAGE_MIN, STAGE_MAX);
    return;
  }
  ai.thinkT = def.reaction + Math.floor(Math.random() * 8);

  // ---- decision (habit-adapted) ----
  let aggro = def.aggression;
  if (habit === 'dash') aggro += 0.1 * adapt;                       // punish predictable entries
  const r = Math.random();

  // anti-air: habitual jumpers get swatted
  if (!foe.onGround && dist < 130 && habit === 'jump' && Math.random() < 0.35 + 0.4 * adapt) {
    startMove(e, 'heavy'); return;
  }
  // punish habitual blockers with heavy chip pressure
  if ((foe.state === 'block' || habit === 'block') && dist < e.s.heavy.range + 10 && Math.random() < 0.3 + 0.35 * adapt) {
    startMove(e, 'heavy'); return;
  }
  if (e.meter >= 100 && dist < 240 && Math.random() < 0.75) { e.meter = 0; startMove(e, 'special'); return; }

  if (dist <= e.s.light.range + 8) {
    if (r < aggro) startMove(e, Math.random() < 0.68 ? 'light' : 'heavy');
    else if (r < aggro + 0.18) { e.state = 'dash'; e.stateT = 0; e.vx = -e.facing * 8; } // backdash
    else ai.plan = 'retreat';
  } else if (dist < 260) {
    if (r < aggro * 0.55) { // jump-in or dash-in
      if (Math.random() < 0.5 && e.onGround) { e.vy = e.s.jumpVel; e.onGround = false; e.x += e.facing * 40; }
      else { e.state = 'dash'; e.stateT = 0; e.vx = e.facing * 9; }
    } else ai.plan = 'approach';
  } else {
    ai.plan = r < 0.8 ? 'approach' : 'retreat';
  }
  e.x = clamp(e.x, STAGE_MIN, STAGE_MAX);
}

// ---------------------------------------------------------------- sound
// Synthesized WebAudio SFX + a sparse taiko pulse. No assets, no network.
// Starts only after a user gesture (browser autoplay policy); M mutes.
const audio = { ctx: null, muted: false, lastBeat: -1 };
function initAudio() {
  if (typeof AudioContext === 'undefined') return;
  if (!audio.ctx) { try { audio.ctx = new AudioContext(); } catch (e) { audio.ctx = null; } }
  if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
}
addEventListener('pointerdown', initAudio);
function tone(freq, dur, type, vol, slideTo) {
  if (!audio.ctx || audio.muted) return;
  const t = audio.ctx.currentTime;
  const o = audio.ctx.createOscillator(), g = audio.ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(audio.ctx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, freq) {
  if (!audio.ctx || audio.muted) return;
  const t = audio.ctx.currentTime, n = Math.floor(audio.ctx.sampleRate * dur);
  const buf = audio.ctx.createBuffer(1, n, audio.ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = audio.ctx.createBufferSource(); src.buffer = buf;
  const f = audio.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = audio.ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(audio.ctx.destination); src.start(t);
}
function sfx(name) {
  if (!audio.ctx || audio.muted) return;
  switch (name) {
    case 'swing': noise(0.09, 0.10, 1800); break;
    case 'hit': noise(0.08, 0.22, 700); tone(160, 0.09, 'triangle', 0.18, 70); break;
    case 'heavyHit': noise(0.16, 0.32, 420); tone(110, 0.2, 'triangle', 0.3, 45); break;
    case 'block': tone(520, 0.07, 'square', 0.06, 380); noise(0.05, 0.08, 2600); break;
    case 'parry': tone(1180, 0.22, 'sine', 0.16, 1560); tone(590, 0.18, 'sine', 0.1); break;
    case 'jump': tone(300, 0.12, 'sine', 0.05, 520); break;
    case 'dash': noise(0.14, 0.12, 1100); break;
    case 'special': tone(220, 0.3, 'sawtooth', 0.08, 880); noise(0.25, 0.14, 900); break;
    case 'ko': tone(90, 0.7, 'triangle', 0.35, 38); noise(0.4, 0.25, 300); break;
    case 'ui': tone(660, 0.06, 'sine', 0.07); break;
    case 'tick': tone(980, 0.05, 'square', 0.05); break;
    case 'beat': tone(72, 0.28, 'sine', 0.16, 48); break;
    case 'beatHi': noise(0.05, 0.05, 3200); break;
  }
}
function musicStep() {
  if (!audio.ctx || audio.muted || game.mode !== 'fight' || game.paused) return;
  const beat = Math.floor(game.frame / 30); // 120bpm eighth-note grid at 60fps
  if (beat === audio.lastBeat) return;
  audio.lastBeat = beat;
  const pattern = [1, 0, 0, 2, 0, 0, 1, 0, 1, 0, 2, 0, 0, 2, 0, 0];
  const v = pattern[beat % 16];
  if (v === 1) sfx('beat'); else if (v === 2) sfx('beatHi');
}

// ---------------------------------------------------------------- fx
function spawnSparks(x, y, color, n) {
  if (game.particles.length > 220) return;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 4;
    game.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, life: 14 + Math.random() * 10, color, size: 2 + Math.random() * 2 });
  }
}
function spawnTrail(f) {
  game.particles.push({ x: f.x, y: f.y - 48, vx: 0, vy: 0, life: 10, color: f.s.accent, size: 16, ghost: true });
}
function addFloater(x, y, text, color) { if (game.floaters.length < 24) game.floaters.push({ x, y, text, color, life: 42 }); }

// ---------------------------------------------------------------- rendering
const ARENA_SKIES = [ // one dusk per rung: dawn gate -> grandmaster night
  ['#2a3558', '#4a4470', '#1c1a30'], ['#233a4a', '#3d5a5e', '#16242a'],
  ['#3d2c3a', '#5e3d4a', '#241722'], ['#1d2447', '#353a6e', '#12142b'],
  ['#141126', '#2c1e4a', '#0d0a1c']
];
function drawBackground() {
  const sky = ARENA_SKIES[clamp(game.ladderIdx, 0, ARENA_SKIES.length - 1)];
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, sky[0]); g.addColorStop(0.6, sky[1]); g.addColorStop(1, sky[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // stars (deterministic scatter, twinkle by frame)
  for (let i = 0; i < 70; i++) {
    const sx = (i * 137.5) % W, sy = (i * 89.3) % 240;
    ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(game.frame / 50 + i));
    ctx.fillStyle = '#dfe6ff'; ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // distant pagoda silhouettes
  ctx.fillStyle = 'rgba(10,12,26,.75)';
  for (const [x, w, h] of [[60, 90, 150], [760, 110, 190], [380, 70, 110]]) {
    ctx.fillRect(x, GROUND - h, w, h);
    ctx.beginPath(); ctx.moveTo(x - 12, GROUND - h); ctx.lineTo(x + w / 2, GROUND - h - 26); ctx.lineTo(x + w + 12, GROUND - h); ctx.fill();
    ctx.fillStyle = 'rgba(255,190,90,.8)';
    for (let wy = GROUND - h + 24; wy < GROUND - 18; wy += 30) ctx.fillRect(x + w / 2 - 4, wy, 8, 10);
    ctx.fillStyle = 'rgba(10,12,26,.75)';
  }
  // torii gate framing the yard
  ctx.fillStyle = 'rgba(122,44,40,.85)';
  ctx.fillRect(196, 168, 14, GROUND - 168); ctx.fillRect(750, 168, 14, GROUND - 168);
  ctx.fillRect(160, 146, 640, 16); ctx.fillRect(196, 196, 568, 10);
  ctx.fillRect(472, 146, 16, 60);
  // war banners in the duelist's color
  const banner = LADDER[clamp(game.ladderIdx, 0, LADDER.length - 1)].color;
  for (const bx of [236, 700]) {
    const sway = Math.sin(game.frame / 34 + bx) * 4;
    ctx.fillStyle = banner; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.moveTo(bx, 206); ctx.lineTo(bx + 30, 206);
    ctx.lineTo(bx + 30 + sway, 300); ctx.lineTo(bx + sway, 300); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.beginPath(); ctx.arc(bx + 15 + sway / 2, 248, 8, 0, 7); ctx.fill();
  }
  // moon
  ctx.fillStyle = '#f5ead0'; ctx.beginPath(); ctx.arc(830, 84, 30, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(245,234,208,.12)'; ctx.beginPath(); ctx.arc(830, 84, 52, 0, 7); ctx.fill();
  // arena floor: planks + center emblem
  ctx.fillStyle = '#3a3350'; ctx.fillRect(0, GROUND, W, H - GROUND);
  ctx.fillStyle = '#574a75'; ctx.fillRect(0, GROUND, W, 4);
  ctx.strokeStyle = 'rgba(255,255,255,.06)';
  for (let x = 20; x < W; x += 60) { ctx.beginPath(); ctx.moveTo(x, GROUND + 6); ctx.lineTo(x - 18, H); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(242,193,78,.35)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(W / 2, GROUND + 34, 150, 22, 0, 0, 7); ctx.stroke();
  ctx.lineWidth = 1;
  // lanterns
  for (const x of [120, 480, 840]) {
    const ly = 130 + Math.sin(game.frame / 40 + x) * 3;
    ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.moveTo(x, ly - 26); ctx.lineTo(x, ly - 7); ctx.stroke();
    ctx.fillStyle = '#ff9d5c'; ctx.beginPath(); ctx.arc(x, ly, 7, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,157,92,.15)'; ctx.beginPath(); ctx.arc(x, ly, 20, 0, 7); ctx.fill();
  }
  // drifting petals / ash
  ctx.fillStyle = 'rgba(255,214,224,.5)';
  for (let i = 0; i < 22; i++) {
    const px = ((i * 173 + game.frame * (0.4 + (i % 5) * 0.12)) % (W + 40)) - 20;
    const py = (i * 61 + game.frame * 0.35) % GROUND;
    ctx.fillRect(px + Math.sin(game.frame / 26 + i) * 6, py, 3, 2);
  }
}

function drawFighter(f) {
  const x = f.x, baseY = f.y, dir = f.facing;
  const accent = f.s.accent;
  const flash = (f.state === 'hitstun' && f.stateT < 4) || f.flash > 0;
  const body = flash ? '#ffffff' : (f.isPlayer ? '#dfe6ff' : LADDER[game.ladderIdx].color);
  ctx.save();
  ctx.translate(x, baseY);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(0, 4, 26 * (1 - (GROUND - f.y) / 500), 6, 0, 0, 7); ctx.fill();
  ctx.scale(dir, 1);
  if (f.state === 'ko') ctx.rotate(-Math.min(1, f.stateT / 26) * 1.25); // crumple fall
  const bob = (f.state === 'idle' && f.onGround) ? Math.sin(game.frame / 16 + (f.isPlayer ? 0 : 2)) * 1.6 : 0;
  const crouch = (f.state === 'block' ? 6 : 0) + bob;
  const hipY = -46 + crouch + (f.state === 'ko' ? 34 : 0);
  const runPhase = (f.state === 'idle' && f.onGround) ? Math.sin(f.walkT / 4) * 3 : 0;
  ctx.lineWidth = 7; ctx.lineCap = 'round';
  // legs
  ctx.strokeStyle = flash ? '#fff' : '#2c3050';
  ctx.beginPath();
  if (f.state === 'ko') { ctx.moveTo(0, hipY); ctx.lineTo(-20, -2); ctx.moveTo(0, hipY); ctx.lineTo(16, -6); }
  else if (!f.onGround) { ctx.moveTo(0, hipY); ctx.lineTo(-8, -22); ctx.lineTo(-14, -6); ctx.moveTo(0, hipY); ctx.lineTo(10, -20); ctx.lineTo(20, -10); }
  else { ctx.moveTo(0, hipY); ctx.lineTo(-9 + runPhase, 0); ctx.moveTo(0, hipY); ctx.lineTo(9 - runPhase, 0); }
  ctx.stroke();
  // torso
  ctx.strokeStyle = body; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(0, hipY); ctx.lineTo(3, hipY - 34); ctx.stroke();
  // sash fluttering behind
  ctx.strokeStyle = accent; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, hipY - 8);
  ctx.quadraticCurveTo(-16, hipY - 4 + Math.sin(game.frame / 9) * 3, -26, hipY + 6 + Math.sin(game.frame / 7) * 4);
  ctx.stroke();
  // head
  ctx.fillStyle = flash ? '#fff' : '#e8c39a';
  ctx.beginPath(); ctx.arc(5, hipY - 46, 10, 0, 7); ctx.fill();
  ctx.fillStyle = accent; ctx.fillRect(-4, hipY - 56, 18, 5); // headband
  // weapon arm + weapon, posed by state
  const shX = 3, shY = hipY - 30;
  let handX = 20, handY = shY + 8;
  if (f.state === 'attack' && f.move) {
    const ph = movePhase(f);
    const ext = ph === 'startup' ? 0.3 : ph === 'active' ? 1 : 0.55;
    handX = 14 + f.move.range * 0.55 * ext; handY = shY - 6 + (f.moveKind === 'heavy' ? 10 * ext : 0);
  } else if (f.state === 'block') { handX = 12; handY = shY + 2; }
  ctx.strokeStyle = body; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(shX, shY); ctx.lineTo(handX, handY); ctx.stroke();
  drawWeapon(f, handX, handY);
  // guard shield shimmer
  if (f.state === 'block' || f.state === 'blockstun') {
    ctx.strokeStyle = f.parried ? '#ffe98a' : 'rgba(140,170,255,.75)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(20, -52, 30, -1.1, 1.1); ctx.stroke();
  }
  ctx.restore();
}

function drawWeapon(f, hx, hy) {
  const accent = f.s.accent;
  ctx.lineWidth = 4; ctx.strokeStyle = '#c9ccd8'; ctx.fillStyle = '#c9ccd8';
  const attacking = f.state === 'attack';
  switch (f.schoolKey) {
    case 'katana':
      ctx.beginPath(); ctx.moveTo(hx - 8, hy + 4); ctx.lineTo(hx + 46, hy - 10); ctx.stroke();
      if (attacking && movePhase(f) === 'active') { ctx.strokeStyle = accent; ctx.beginPath(); ctx.arc(hx + 16, hy - 6, 52, -0.7, 0.5); ctx.stroke(); }
      break;
    case 'hammer':
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 26, hy - 14); ctx.stroke();
      ctx.fillStyle = '#8a6a4a'; ctx.fillRect(hx + 18, hy - 30, 26, 22);
      if (attacking && movePhase(f) === 'active') { ctx.strokeStyle = accent; ctx.beginPath(); ctx.arc(hx + 20, hy - 8, 46, -0.4, 0.9); ctx.stroke(); }
      break;
    case 'daggers':
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 22, hy - 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx - 4, hy + 12); ctx.lineTo(hx + 14, hy + 18); ctx.stroke();
      if (attacking && movePhase(f) === 'active') { ctx.strokeStyle = accent; ctx.beginPath(); ctx.arc(hx + 8, hy + 4, 30, -0.8, 0.8); ctx.stroke(); }
      break;
    case 'spear':
      ctx.beginPath(); ctx.moveTo(hx - 22, hy + 8); ctx.lineTo(hx + 62, hy - 6); ctx.stroke();
      ctx.fillStyle = accent; ctx.beginPath(); ctx.moveTo(hx + 62, hy - 6); ctx.lineTo(hx + 50, hy - 12); ctx.lineTo(hx + 52, hy + 1); ctx.fill();
      break;
  }
}

function drawHUD() {
  const p = game.player, e = game.enemy;
  bar(24, 18, 400, p, '#5ce88a', true);
  bar(W - 424, 18, 400, e, '#ff7d6b', false);
  ctx.font = '700 15px "Segoe UI", sans-serif'; ctx.fillStyle = '#fff';
  ctx.textAlign = 'left'; ctx.fillText('YOU · ' + p.s.name, 24, 58);
  ctx.textAlign = 'right'; ctx.fillText(LADDER[game.ladderIdx].name + ' · ' + e.s.name, W - 24, 58);
  ctx.textAlign = 'center'; ctx.fillStyle = '#f2c14e';
  ctx.font = '700 13px "Segoe UI", sans-serif';
  ctx.fillText('LADDER ' + (game.ladderIdx + 1) + ' / ' + LADDER.length, W / 2, 30);
  ctx.font = '700 22px "Segoe UI", sans-serif';
  ctx.fillStyle = game.roundT <= 10 * 60 ? '#ff7d6b' : '#fff';
  ctx.fillText(String(Math.ceil(game.roundT / 60)), W / 2, 76);
  // habit readout — shows the player what the ladder sees
  const habit = dominantHabit();
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '12px "Segoe UI", sans-serif';
  ctx.fillStyle = habit ? '#ffb27d' : 'rgba(255,255,255,.55)';
  ctx.fillText(habit ? '⚠ The ladder has noticed: you lean on ' + habit.toUpperCase() : 'The ladder is still studying you…', W / 2, 48);
  if (p.meter >= 100 && game.phase === 'fight') {
    ctx.textAlign = 'left'; ctx.fillStyle = Math.floor(game.frame / 14) % 2 ? '#ffe98a' : '#f2c14e';
    ctx.font = '700 13px "Segoe UI", sans-serif';
    ctx.fillText('U — ' + p.s.specialName.toUpperCase() + ' READY', 24, 78);
  }
  if (audio.muted) { ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.font = '12px "Segoe UI", sans-serif'; ctx.fillText('muted (M)', W - 24, 78); }
  if (game.phase === 'intro') {
    ctx.fillStyle = 'rgba(5,6,14,.45)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#f2c14e'; ctx.font = '700 44px "Segoe UI", sans-serif';
    ctx.fillText(LADDER[game.ladderIdx].name, W / 2, 220);
    ctx.fillStyle = '#9fb4ff'; ctx.font = '700 15px "Segoe UI", sans-serif';
    ctx.fillText(SCHOOLS[LADDER[game.ladderIdx].school].name + ' · ' + SCHOOLS[LADDER[game.ladderIdx].school].epithet, W / 2, 246);
    ctx.fillStyle = '#e8e6df'; ctx.font = 'italic 17px "Segoe UI", sans-serif';
    ctx.fillText('“' + LADDER[game.ladderIdx].quote + '”', W / 2, 274);
    ctx.font = '700 30px "Segoe UI", sans-serif';
    ctx.fillText(game.phaseT < 50 ? 'READY…' : 'FIGHT!', W / 2, 320);
  }
  if (game.phase === 'end') {
    ctx.fillStyle = '#f2c14e'; ctx.font = '700 52px "Segoe UI", sans-serif';
    ctx.fillText(game.timedOut ? 'TIME UP' : (game.player.hp > 0 && game.enemy.hp <= 0 ? 'K.O. — YOU WIN' : 'K.O.'), W / 2, 240);
  }
}
function bar(x, y, w, f, color, leftAlign) {
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(x - 2, y - 2, w + 4, 20);
  ctx.fillStyle = '#3a2030'; ctx.fillRect(x, y, w, 16);
  const ghostw = w * clamp(f.hpGhost / f.maxHp, 0, 1); // white damage ghost drains behind
  ctx.fillStyle = 'rgba(255,240,220,.75)';
  if (leftAlign) ctx.fillRect(x, y, ghostw, 16); else ctx.fillRect(x + w - ghostw, y, ghostw, 16);
  const hpw = w * clamp(f.hp / f.maxHp, 0, 1);
  ctx.fillStyle = (f.hp / f.maxHp < 0.25 && Math.floor(game.frame / 12) % 2 === 0) ? '#ff5c48' : color;
  if (leftAlign) ctx.fillRect(x, y, hpw, 16); else ctx.fillRect(x + w - hpw, y, hpw, 16);
  // meter under hp
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(x - 2, y + 19, w + 4, 9);
  ctx.fillStyle = f.meter >= 100 ? '#ffe98a' : '#7d6bff';
  const mw = w * f.meter / 100;
  if (leftAlign) ctx.fillRect(x, y + 21, mw, 5); else ctx.fillRect(x + w - mw, y + 21, mw, 5);
}

// ---------------------------------------------------------------- screens / UI
const screens = { title: 'screen-title', build: 'screen-build', overlay: 'screen-overlay', pause: 'screen-pause' };
function showScreen(name) {
  for (const k in screens) document.getElementById(screens[k]).classList.toggle('hidden', k !== name);
  if (name === 'pause') document.getElementById('screen-pause').classList.remove('hidden');
}
function togglePause() {
  if (game.mode !== 'fight' || game.phase === 'end') return;
  game.paused = !game.paused;
  if (game.paused) showScreen('pause'); else showScreen(null);
}

const sel = { school: null, talismans: new Set() };
function renderBuildCards() {
  const sg = document.getElementById('school-grid'); sg.innerHTML = '';
  for (const key in SCHOOLS) {
    const s = SCHOOLS[key];
    const b = document.createElement('button'); b.className = 'card' + (sel.school === key ? ' selected' : '');
    b.innerHTML = '<h4><span class="school-color" style="background:' + s.accent + '"></span>' + s.name +
      ' · <i>' + s.epithet + '</i></h4><p>' + s.desc + '</p>' +
      '<span class="stat">HP ' + s.hp + ' · SPD ' + s.speed + '<br>Special: ' + s.specialName + '</span>';
    b.onclick = () => { sel.school = key; renderBuildCards(); };
    sg.appendChild(b);
  }
  const tg = document.getElementById('talisman-grid'); tg.innerHTML = '';
  for (const key in TALISMANS) {
    const t = TALISMANS[key];
    const b = document.createElement('button'); b.className = 'card' + (sel.talismans.has(key) ? ' selected' : '');
    b.innerHTML = '<h4>' + t.name + '</h4><p>' + t.desc + '</p>';
    b.onclick = () => {
      if (sel.talismans.has(key)) sel.talismans.delete(key);
      else if (sel.talismans.size < 2) sel.talismans.add(key);
      renderBuildCards();
    };
    tg.appendChild(b);
  }
  const ready = sel.school && sel.talismans.size === 2;
  document.getElementById('btn-fight').disabled = !ready;
  document.getElementById('build-summary').textContent = ready
    ? 'Build: ' + SCHOOLS[sel.school].name + ' + ' + [...sel.talismans].map(k => TALISMANS[k].name).join(' + ') + ' — press Enter or BEGIN'
    : 'Pick a school and exactly two talismans (' + sel.talismans.size + '/2 chosen).';
}
function confirmBuild() {
  const mods = freshBuildMods();
  for (const k of sel.talismans) TALISMANS[k].apply(mods);
  game.build = { school: sel.school, talismans: [...sel.talismans], mods };
  game.habits = { light: 0, heavy: 0, block: 0, jump: 0, dash: 0, parry: 0 };
  game.ladderIdx = 0; game.wins = 0;
  startFight();
}
function showOverlay(title, text, mainLabel, mainFn) {
  document.getElementById('overlay-title').textContent = title;
  document.getElementById('overlay-text').textContent = text;
  const btn = document.getElementById('btn-overlay-main');
  btn.textContent = mainLabel; btn.onclick = mainFn;
  showScreen('overlay');
}
function onFightEnd(playerWon) {
  if (playerWon) {
    game.wins++;
    if (game.ladderIdx >= LADDER.length - 1) {
      showOverlay('GRANDMASTER DEFEATED', 'You climbed the whole ladder. The yard is yours — until the next fighter with no habits arrives.\nRun stats — light ' + game.habits.light + ' · heavy ' + game.habits.heavy + ' · blocks ' + game.habits.block + ' · jumps ' + game.habits.jump + ' · parries ' + game.habits.parry,
        'NEW RUN', () => { game.mode = 'build'; renderBuildCards(); showScreen('build'); });
    } else {
      const next = LADDER[game.ladderIdx + 1];
      showOverlay('DUEL WON', LADDER[game.ladderIdx].name + ' falls. Next: ' + next.name + ' (' + SCHOOLS[next.school].name + ').\n“' + next.quote + '”',
        'NEXT DUEL', () => { game.ladderIdx++; startFight(); });
    }
  } else {
    showOverlay('DEFEATED', LADDER[game.ladderIdx].name + ' read you like a scroll.\nYour loudest habit this run: ' + (dominantHabit() || 'none yet — mix it up anyway') + '.\nRetry the duel, or re-forge your build and start the ladder over.',
      'RETRY DUEL', () => startFight());
  }
}

document.getElementById('btn-start').onclick = () => { game.mode = 'build'; renderBuildCards(); showScreen('build'); };
document.getElementById('btn-fight').onclick = confirmBuild;
document.getElementById('btn-back-title').onclick = () => { game.mode = 'title'; showScreen('title'); };
document.getElementById('btn-overlay-build').onclick = () => { game.mode = 'build'; renderBuildCards(); showScreen('build'); };
document.getElementById('btn-resume').onclick = togglePause;
document.getElementById('btn-quit-build').onclick = () => { game.paused = false; game.mode = 'build'; renderBuildCards(); showScreen('build'); };

// ---------------------------------------------------------------- main loop
function step() {
  game.frame++;
  musicStep();
  if (game.mode === 'fight' && !game.paused) {
    if (game.hitstop > 0) { game.hitstop--; }
    else {
      if (game.phase === 'intro') { game.phaseT++; if (game.phaseT >= 80) { game.phase = 'fight'; game.phaseT = 0; } }
      else if (game.phase === 'fight') {
        updatePlayer(game.player, game.enemy);
        updateAI(game.enemy, game.player);
        updateFighter(game.player, game.enemy);
        updateFighter(game.enemy, game.player);
        tryHit(game.player, game.enemy);
        tryHit(game.enemy, game.player);
        if (game.phase === 'fight' && game.roundT > 0) {
          game.roundT--;
          if (game.roundT <= 10 * 60 && game.roundT % 60 === 0 && game.roundT > 0) sfx('tick');
        }
        if (game.player.hp <= 0 || game.enemy.hp <= 0) { game.phase = 'end'; game.phaseT = 0; }
        else if (game.roundT <= 0) {
          game.timedOut = true; game.phase = 'end'; game.phaseT = 0;
          // timeout: higher HP fraction wins; a tie is a challenger loss
          const loser = game.player.hp / game.player.maxHp > game.enemy.hp / game.enemy.maxHp ? game.enemy : game.player;
          loser.hp = 0; loser.state = 'ko'; loser.stateT = 0; sfx('ko');
        }
      } else if (game.phase === 'end') {
        updateFighter(game.player, game.enemy);
        updateFighter(game.enemy, game.player);
        game.phaseT++;
        if (game.phaseT === 80) onFightEnd(game.player.hp > 0);
      }
    }
    // unconditional stage clamp every frame (intro/hitstop/ko included)
    if (game.player) game.player.x = clamp(game.player.x, STAGE_MIN, STAGE_MAX);
    if (game.enemy) game.enemy.x = clamp(game.enemy.x, STAGE_MIN, STAGE_MAX);
    for (const pt of game.particles) { pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.15; pt.life--; }
    game.particles = game.particles.filter(p => p.life > 0);
    for (const fl of game.floaters) { fl.y -= 0.7; fl.life--; }
    game.floaters = game.floaters.filter(f => f.life > 0);
    if (game.shake > 0) game.shake *= 0.85; if (game.shake < 0.3) game.shake = 0;
  }
  // render
  ctx.save();
  if (game.shake > 0) ctx.translate((Math.random() - 0.5) * game.shake * 2, (Math.random() - 0.5) * game.shake * 2);
  drawBackground();
  if (game.player && game.enemy) {
    drawFighter(game.enemy);
    drawFighter(game.player);
    for (const pt of game.particles) {
      ctx.globalAlpha = clamp(pt.life / 16, 0, 1);
      ctx.fillStyle = pt.color;
      if (pt.ghost) { ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, 7); ctx.fill(); }
      else ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
    ctx.font = '700 15px "Segoe UI", sans-serif'; ctx.textAlign = 'center';
    for (const fl of game.floaters) { ctx.globalAlpha = clamp(fl.life / 30, 0, 1); ctx.fillStyle = fl.color; ctx.fillText(fl.text, fl.x, fl.y); }
    ctx.globalAlpha = 1;
    drawHUD();
  }
  ctx.restore();
  for (const k in pressed) delete pressed[k];
  requestAnimationFrame(step);
}
showScreen('title');
requestAnimationFrame(step);

// Debug/test hook: lets the smoke test drive a full fight headlessly.
window.SteelDoctrine = {
  game, SCHOOLS, TALISMANS, LADDER, audio, sfx,
  autoBuild(school, t1, t2) { sel.school = school; sel.talismans = new Set([t1, t2]); confirmBuild(); },
  startFight,
  press(code) { keys[code] = true; pressed[code] = true; },
  release(code) { keys[code] = false; },
  step
};
