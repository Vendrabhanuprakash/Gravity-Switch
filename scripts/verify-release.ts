import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CHAPTER_META,
  computeUnlockedSkins,
  getDailyChallengeInfo,
  getTipForLevel,
  ROBOT_SKINS,
  SECTOR_LOGS,
} from '../src/game/content';
import { LEVELS } from '../src/game/levels';
import {
  flushPlaygamaStorage,
  GAME_VERSION,
  initPlaygamaBridge,
  sendPlaygamaLifecycle,
  showPlaygamaInterstitialAtBreak,
  showPlaygamaRewarded,
} from '../src/game/playgamaAdapter';
import {
  createExternalBridgeAdapter,
  ProgressionStore,
  sanitizeSaveData,
} from '../src/game/saveAdapter';

async function main() {
  let passed = 0;
  const check = async (name: string, fn: () => void | Promise<void>) => {
    await fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  };

  // 1. Assisted vs competitive record separation & sequential progression
  await check('Assisted run unlocks next level without overwriting competitive records', async () => {
    const store = new ProgressionStore();
    await store.init();

    // Standard run on L1 sets competitive record
    const std = await store.recordCompletion({
      levelId: 1,
      crystalsCollected: 2,
      totalCrystals: 3,
      elapsed: 10.5,
      starsEarned: 2,
      score: 1400,
      assisted: false,
    });
    assert.equal(std.unlockedNext, true);
    assert.equal(std.data.unlockedLevel, 2);
    assert.equal(std.data.levels[1].bestScore, 1400);
    assert.equal(std.data.levels[1].stars, 2);
    assert.equal(std.data.levels[1].bestTime, 10.5);

    // Assisted run with higher score & faster time MUST NOT overwrite competitive bests
    const ast = await store.recordCompletion({
      levelId: 1,
      crystalsCollected: 3,
      totalCrystals: 3,
      elapsed: 6.2,
      starsEarned: 3,
      score: 2100,
      assisted: true,
    });
    assert.equal(ast.data.levels[1].bestScore, 1400);
    assert.equal(ast.data.levels[1].stars, 2);
    assert.equal(ast.data.levels[1].bestTime, 10.5);
    assert.equal(ast.data.levels[1].assistedCompleted, true);
    assert.equal(ast.data.levels[1].assistedBestScore, 2100);
    assert.equal(ast.data.levels[1].assistedBestTime, 6.2);

    // recordAttempt must preserve assisted fields
    await store.recordAttempt(1, 3);
    const snap = store.getSnapshot();
    assert.equal(snap.levels[1].assistedCompleted, true);
    assert.equal(snap.levels[1].assistedBestScore, 2100);
    assert.equal(snap.levels[1].assistedBestTime, 6.2);

    // Assisted run on frontier L2 unlocks L3
    const ast2 = await store.recordCompletion({
      levelId: 2,
      crystalsCollected: 2,
      totalCrystals: 4,
      elapsed: 12,
      starsEarned: 1,
      score: 1000,
      assisted: true,
    });
    assert.equal(ast2.data.unlockedLevel, 3);
    assert.equal(ast2.data.levels[2].completed, false);
    assert.equal(ast2.data.levels[2].assistedCompleted, true);

    // Practice Daily Room clear on L17 MUST NOT skip campaign progression from L3 -> L18
    const practice = await store.recordCompletion({
      levelId: 17,
      crystalsCollected: 3,
      totalCrystals: 5,
      elapsed: 20,
      starsEarned: 2,
      score: 1200,
      deaths: 0,
      assisted: false,
    });
    assert.equal(practice.data.unlockedLevel, 3);
    assert.equal(practice.unlockedNext, false);
    assert.equal(practice.data.levels[17].flawless, true);
    assert.equal(practice.data.levels[2].flawless, false);
  });

  // 2. Cosmetic robot skin unlock milestones & deduplication
  await check('Cosmetic robot skins unlock once at exact milestones with zero duplicates', async () => {
    assert.deepEqual(
      computeUnlockedSkins({
        completedLevels: 0,
        totalStars: 0,
        totalCrystals: 0,
        clearedFinalLevel: false,
      }),
      ['standard']
    );
    assert.deepEqual(
      computeUnlockedSkins({
        completedLevels: 5,
        totalStars: 10,
        totalCrystals: 12,
        clearedFinalLevel: false,
      }),
      ['standard', 'solar']
    );
    assert.deepEqual(
      computeUnlockedSkins({
        completedLevels: 6,
        totalStars: 30,
        totalCrystals: 60,
        clearedFinalLevel: false,
      }),
      ['standard', 'solar', 'cobalt']
    );
    assert.deepEqual(
      computeUnlockedSkins({
        completedLevels: 20,
        totalStars: 60,
        totalCrystals: 87,
        clearedChapter2: true,
        clearedFinalLevel: false,
      }),
      ['standard', 'solar', 'cobalt', 'emerald']
    );
    assert.deepEqual(
      computeUnlockedSkins({
        completedLevels: 50,
        totalStars: 120,
        totalCrystals: 150,
        clearedChapter2: true,
        clearedFinalLevel: false,
      }),
      ['standard', 'solar', 'cobalt', 'emerald', 'crimson']
    );
    assert.deepEqual(
      computeUnlockedSkins({
        completedLevels: 100,
        totalStars: 300,
        totalCrystals: 327,
        clearedChapter2: true,
        clearedFinalLevel: true,
      }),
      ['standard', 'solar', 'cobalt', 'emerald', 'crimson', 'nova']
    );

    const store = new ProgressionStore();
    await store.init();
    for (let id = 1; id <= 4; id++) {
      await store.recordCompletion({
        levelId: id,
        crystalsCollected: 1,
        totalCrystals: 3,
        elapsed: 10,
        starsEarned: 1,
        score: 750,
      });
    }
    const fifth = await store.recordCompletion({
      levelId: 5,
      crystalsCollected: 1,
      totalCrystals: 3,
      elapsed: 10,
      starsEarned: 1,
      score: 750,
    });
    assert.deepEqual(fifth.newlyUnlockedSkins, ['solar']);

    // Replaying level 5 does NOT re-award 'solar'
    const replay = await store.recordCompletion({
      levelId: 5,
      crystalsCollected: 3,
      totalCrystals: 3,
      elapsed: 8,
      starsEarned: 3,
      score: 1900,
    });
    assert.deepEqual(replay.newlyUnlockedSkins, []);

    // Cannot equip locked skin
    const lockedAttempt = await store.selectSkin('emerald');
    assert.equal(lockedAttempt.selectedSkin, 'standard');

    // Can equip unlocked skin
    const unlockedEquip = await store.selectSkin('solar');
    assert.equal(unlockedEquip.selectedSkin, 'solar');

    // All skins have distinct non-empty palettes
    const ids = new Set(ROBOT_SKINS.map((s) => s.id));
    assert.equal(ids.size, ROBOT_SKINS.length);
  });

  // 3. Corrupted save recovery & failing external bridge storage resilience
  await check('Corrupted save and failing bridge storage recover cleanly without crashing', async () => {
    const sanitized = sanitizeSaveData({
      unlockedLevel: 999,
      selectedSkin: 'nonexistent' as unknown as 'standard',
      unlockedSkins: ['standard', 'standard', 'invalid' as unknown as 'solar'],
      settings: {
        volume: 99,
        controlOpacity: 0.05,
        reducedMotion: true,
        assistMode: true,
      } as unknown as ReturnType<typeof sanitizeSaveData>['settings'],
    });
    assert.equal(sanitized.unlockedLevel, 100);
    assert.equal(sanitized.selectedSkin, 'standard');
    assert.deepEqual(sanitized.unlockedSkins, ['standard']);
    assert.equal(sanitized.settings.volume, 1);
    assert.equal(sanitized.settings.controlOpacity, 0.4);
    assert.equal(sanitized.settings.reducedMotion, true);
    assert.equal(sanitized.settings.assistMode, true);

    // v1 -> v2 migration preserves levels 1..20 & unlocks level 21 when L20 cleared
    const migrated = sanitizeSaveData({
      version: 1,
      unlockedLevel: 20,
      levels: {
        1: { completed: true, stars: 3, bestCrystals: 3, totalCrystals: 3, bestTime: 6, bestScore: 2000, attempts: 1, flawless: true },
        20: { completed: true, stars: 2, bestCrystals: 4, totalCrystals: 6, bestTime: 22, bestScore: 1600, attempts: 3 },
      },
    });
    assert.equal(migrated.version, 2);
    assert.equal(migrated.unlockedLevel, 21);
    assert.equal(migrated.levels[1].stars, 3);
    assert.equal(migrated.levels[20].completed, true);
    assert.ok(migrated.unlockedSkins.includes('emerald'));

    let flushedCount = 0;
    const badStorage = createExternalBridgeAdapter({
      async get() {
        return '{invalid json';
      },
      async set() {
        throw new Error('Quota exceeded');
      },
      async delete() {
        throw new Error('Offline');
      },
      async flush() {
        flushedCount += 1;
        throw new Error('Flush transient error');
      },
    });
    assert.equal(await badStorage.load(), null);
    await badStorage.save(sanitized); // must not throw
    await badStorage.clear(); // must not throw
    await badStorage.flush?.(); // must not throw
    assert.equal(flushedCount, 1);
  });

  // 4. Deterministic daily room, 10-chapter metadata & content coverage
  await check('Daily room is deterministic, 10 chapters cover L1-L100, & all levels have tips', () => {
    const d1 = getDailyChallengeInfo(new Date('2026-04-15T00:00:00Z'), LEVELS.length);
    const d2 = getDailyChallengeInfo(new Date('2026-04-15T23:59:59Z'), LEVELS.length);
    assert.deepEqual(d1, d2);
    assert.ok(d1.levelId >= 1 && d1.levelId <= LEVELS.length);

    assert.equal(LEVELS.length, 100);
    assert.equal(CHAPTER_META.length, 10);
    const covered = new Set<number>();
    for (const ch of CHAPTER_META) {
      for (let id = ch.minLevel; id <= ch.maxLevel; id++) covered.add(id);
    }
    assert.equal(covered.size, LEVELS.length);

    for (const lvl of LEVELS) {
      const tip = getTipForLevel(lvl.id, lvl.objective);
      assert.ok(typeof tip === 'string' && tip.length > 15, `Missing tip for level ${lvl.id}`);
    }
    assert.ok(
      SECTOR_LOGS[1] &&
        SECTOR_LOGS[11] &&
        SECTOR_LOGS[21] &&
        SECTOR_LOGS[31] &&
        SECTOR_LOGS[41] &&
        SECTOR_LOGS[51] &&
        SECTOR_LOGS[61] &&
        SECTOR_LOGS[71] &&
        SECTOR_LOGS[81] &&
        SECTOR_LOGS[91] &&
        SECTOR_LOGS[100]
    );
  });

  // 5. Playgama Bridge v2.5.3 standalone behavior (never fakes connection or ads)
  await check('Playgama adapter degrades honestly in non-browser/standalone mode', async () => {
    const res = await initPlaygamaBridge();
    assert.equal(res.status.connected, false);
    assert.equal(res.status.sdkVersion, '2.5.3');
    assert.equal(res.status.platformId, 'standalone');
    assert.equal(res.status.storageAvailable, false);
    assert.equal(res.status.rewardedSupported, false);
    assert.equal(res.status.interstitialSupported, false);
    assert.equal(res.saveAdapter, null);
    assert.equal(GAME_VERSION, '2.0.0');
    assert.equal(showPlaygamaInterstitialAtBreak(), false);
    assert.equal(showPlaygamaRewarded(() => {}), false);
    sendPlaygamaLifecycle('gameplay_started');
    sendPlaygamaLifecycle('level_paused');
    sendPlaygamaLifecycle('level_resumed');
    sendPlaygamaLifecycle('gameplay_stopped');
    await flushPlaygamaStorage();
  });

  // 6. Dist relative paths, self-contained Bridge runtime, license notices & zero remote fonts
  await check('Production dist is self-contained with relative paths & Playgama runtime', () => {
    const distDir = path.resolve('dist');
    assert.ok(fs.existsSync(distDir), 'dist/ directory must exist (run build first)');
    const html = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
    assert.ok(html.includes('./assets/'), 'dist/index.html must use relative ./assets/ URLs');
    assert.ok(html.includes('./playgama-bridge.js'), 'dist/index.html must load local ./playgama-bridge.js');
    assert.ok(html.includes('100 handcrafted'), 'dist/index.html description must reflect 100 levels');
    assert.ok(!html.includes('fonts.googleapis.com'), 'dist/index.html must not request external Google Fonts');
    assert.ok(!html.includes('src="/assets/'), 'dist/index.html must not use absolute /assets/ URLs');
    assert.ok(!html.includes('href="/assets/'), 'dist/index.html must not use absolute /assets/ URLs');

    assert.ok(fs.existsSync(path.join(distDir, 'playgama-bridge.js')), 'dist/playgama-bridge.js must exist');
    assert.ok(fs.existsSync(path.join(distDir, 'THIRD_PARTY_NOTICES.txt')), 'dist/THIRD_PARTY_NOTICES.txt must exist');

    const cfgPath = path.join(distDir, 'playgama-bridge-config.json');
    assert.ok(fs.existsSync(cfgPath), 'dist/playgama-bridge-config.json must exist');
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    assert.equal(cfg.$schema, 'https://bridge.playgama.com/v1/stable/schema.json');
    assert.equal(cfg.sendAnalyticsEvents, true);
    assert.deepEqual(cfg.platforms, {});
    assert.equal(cfg.advertisement?.interstitial?.preloadOnStart, false);
    assert.equal(cfg.advertisement?.rewarded?.preloadOnStart, false);
  });

  console.log(`\nALL RELEASE CHECKS PASSED (${passed}/${passed}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
