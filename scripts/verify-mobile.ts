import {
  AdaptiveQualityTracker,
  getViewportMetrics,
  PointerInputTracker,
} from '../src/game/mobile';
import { calculateLevelScore, createDefaultSaveData, sanitizeSaveData } from '../src/game/saveAdapter';
import { ARENA_HEIGHT, ARENA_WIDTH, ControlSize, TOTAL_LEVELS } from '../src/game/types';
import { LEVELS } from '../src/game/levels';

function assert(cond: boolean, msg: string): void {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

const VIEWPORTS: Array<[number, number, boolean]> = [
  [360, 640, true],   // Compact portrait phone
  [390, 844, true],   // Modern portrait phone
  [412, 915, true],   // Large Android portrait phone
  [640, 360, true],   // Compact landscape phone
  [844, 390, true],   // Modern notched landscape phone
  [1024, 768, true],  // Tablet (touch)
  [1920, 1080, false] // Desktop FHD (keyboard)
];

const SIZES: ControlSize[] = ['compact', 'standard', 'large'];

console.log('=== RESPONSIVE VIEWPORT AUDIT (SIMULATED MATH) ===');
console.log('Viewport   | Touch | Size     | Move | Flip | Arena Draw Box       | Top Clr | Bot Clr | Rotate');
console.log('-----------+-------+----------+------+------+----------------------+---------+---------+-------');

for (const [vw, vh, touch] of VIEWPORTS) {
  for (const sz of SIZES) {
    const m = getViewportMetrics(vw, vh, touch, sz);
    const padTop = Math.min(vh * 0.22, m.insets.top);
    const padBot = Math.min(vh * 0.32, m.insets.bottom);
    const padLeft = Math.min(vw * 0.14, m.insets.left);
    const padRight = Math.min(vw * 0.14, m.insets.right);
    const availW = Math.max(1, vw - padLeft - padRight);
    const availH = Math.max(1, vh - padTop - padBot);
    const scale = Math.min(availW / ARENA_WIDTH, availH / ARENA_HEIGHT);
    const drawW = ARENA_WIDTH * scale;
    const drawH = ARENA_HEIGHT * scale;
    const offsetX = padLeft + (availW - drawW) / 2;
    const offsetY = padTop + (availH - drawH) / 2;
    const topClr = Math.round(offsetY);
    const botClr = Math.round(vh - (offsetY + drawH));

    // Verify invariants
    assert(m.moveBtnSize >= 48, `${vw}x${vh} ${sz} move button < 48px (${m.moveBtnSize})`);
    assert(m.flipBtnSize >= 54, `${vw}x${vh} ${sz} flip button < 54px (${m.flipBtnSize})`);
    assert(drawW <= vw + 0.5 && drawH <= vh + 0.5, `${vw}x${vh} ${sz} arena cropped!`);
    assert(offsetX >= -0.5 && offsetY >= -0.5, `${vw}x${vh} ${sz} negative offset!`);
    if (touch) {
      const totalBtnW = m.moveBtnSize * 2 + m.btnGap + m.flipBtnSize;
      assert(totalBtnW <= vw, `${vw}x${vh} ${sz} buttons overflow horizontally (${totalBtnW} > ${vw})`);
      if (m.isPortrait) {
        assert(topClr >= 48, `${vw}x${vh} ${sz} portrait top bar overlaps arena (topClr=${topClr})`);
        assert(botClr >= m.flipBtnSize + 12, `${vw}x${vh} ${sz} portrait controls overlap arena (botClr=${botClr}, flip=${m.flipBtnSize})`);
      }
    }

    if (sz === 'standard') {
      console.log(
        `${String(vw + 'x' + vh).padEnd(10)} | ${String(touch ? 'yes' : 'no').padEnd(5)} | ${sz.padEnd(8)} | ${String(m.moveBtnSize + 'px').padEnd(4)} | ${String(m.flipBtnSize + 'px').padEnd(4)} | ${String(`${Math.round(drawW)}x${Math.round(drawH)}@${Math.round(offsetX)},${Math.round(offsetY)}`).padEnd(20)} | ${String(topClr + 'px').padEnd(7)} | ${String(botClr + 'px').padEnd(7)} | ${m.shouldSuggestRotate ? 'hint' : 'ok'}`
      );
    }
  }
}

console.log('\n=== MULTI-TOUCH POINTER TRACKER TESTS ===');
const pt = new PointerInputTracker();
assert(pt.press('left', 1) === true, 'first left press activates');
assert(pt.press('left', 2) === false, 'second finger on left does not double-trigger');
assert(pt.press('flip', 3) === true, 'simultaneous flip activates while holding left');
assert(pt.isActive('left') && pt.isActive('flip'), 'left + flip active simultaneously');
assert(pt.release('left', 1) === false, 'releasing first finger keeps left active');
assert(pt.release('flip', 3) === true, 'releasing flip clears flip');
assert(pt.isActive('left') && !pt.isActive('flip'), 'left stays held after flip release');
const cleared = pt.releaseAll();
assert(cleared.leftReleased && !cleared.rightReleased && !cleared.flipReleased, 'releaseAll reports active left cleared');
assert(!pt.isActive('left') && !pt.isActive('right') && !pt.isActive('flip'), 'all pointers idle after releaseAll');
assert(pt.release('left', 99) === false, 'releasing unknown pointer is safe no-op');
console.log('PASS: Simultaneous input, multi-pointer capture, cancel & orientation reset');

console.log('\n=== ADAPTIVE QUALITY TRACKER HYSTERESIS TESTS ===');
const qt = new AdaptiveQualityTracker();
assert(qt.getTier() === 'high', 'starts on high quality');
// Warmup ignores initial spikes
for (let i = 0; i < 40; i++) qt.sample(40);
assert(qt.getTier() === 'high', 'warmup guard prevents premature downgrade');
// Sustained ~35 FPS drops high -> medium -> low
let droppedMed = false;
let droppedLow = false;
for (let i = 0; i < 200; i++) {
  qt.sample(32);
  if (qt.getTier() === 'medium') droppedMed = true;
  if (qt.getTier() === 'low') droppedLow = true;
}
assert(droppedMed && droppedLow && qt.getTier() === 'low', 'sustained slow frames downgrade to low');
assert(qt.getPreset().maxDpr === 1.0 && qt.getPreset().dustCount === 0, 'low tier caps DPR to 1.0 and skips dust');
// Sustained 60 FPS recovers low -> medium -> high
for (let i = 0; i < 650; i++) qt.sample(16.6);
assert(qt.getTier() === 'high', 'sustained 60 FPS recovers back to high');
console.log(`PASS: Warmup guard, downgrade & recovery verified (${qt.getTierChangeCount()} transitions)`);

console.log('\n=== SETTINGS, SANITIZATION & LEVEL PARITY TESTS ===');
assert(LEVELS.length === TOTAL_LEVELS, `TOTAL_LEVELS (${TOTAL_LEVELS}) matches LEVELS.length (${LEVELS.length})`);
const def = createDefaultSaveData();
assert(def.settings.controlSize === 'standard', 'default controlSize is standard');
assert(def.settings.controlOpacity === 0.85, 'default controlOpacity is 0.85');
assert(def.settings.leftHanded === false, 'default leftHanded is false');
assert(def.settings.vibrationEnabled === true, 'default vibrationEnabled is true');
const clamped = sanitizeSaveData({
  unlockedLevel: 999,
  settings: {
    soundEnabled: true,
    volume: 5,
    touchControls: 'always',
    controlSize: 'invalid' as ControlSize,
    controlOpacity: 0.05,
    leftHanded: true,
    vibrationEnabled: false,
    screenShake: false,
    reducedMotion: false,
    assistMode: false,
    showHints: true,
    autoRetry: true,
  },
});
assert(clamped.unlockedLevel === TOTAL_LEVELS, 'unlockedLevel clamped to TOTAL_LEVELS');
assert(clamped.settings.controlSize === 'standard', 'invalid controlSize falls back to standard');
assert(clamped.settings.controlOpacity === 0.4, 'controlOpacity clamped to 0.4 minimum');
assert(clamped.settings.leftHanded === true && clamped.settings.vibrationEnabled === false, 'boolean prefs preserved');
const score = calculateLevelScore({ crystalsCollected: 4, totalCrystals: 4, parTime: 18, elapsed: 10, deaths: 0 });
assert(score.stars === 3 && score.noDeath === 300 && score.perfect === 400, '3-star & flawless scoring rules intact');
console.log('PASS: Save defaults, clamping, TOTAL_LEVELS parity & scoring rules intact');
console.log('\nALL MOBILE UX & PERFORMANCE UNIT CHECKS PASSED.');
