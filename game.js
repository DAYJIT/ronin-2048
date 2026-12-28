/* =========================================================
   RONIN // 2048 — Portal & Play Store Production Engine
   Original brand, SDK lifecycle, Rewarded Power-Ups (Slice,
   Ascend, Second Wind), Daily Challenge, Score Card PNG Share
   ========================================================= */

(function () {
  'use strict';

  const SIZE = 4;
  const MAX_UNDO = 12;
  const MAX_RECORDS = 10;

  const STORAGE_KEY = 'ronin_2048_state_v1';
  const BEST_KEY = 'ronin_2048_best_v1';
  const RECORDS_KEY = 'ronin_2048_records_v1';
  const STATS_KEY = 'ronin_2048_stats_v1';
  const SETTINGS_KEY = 'ronin_2048_settings_v1';
  const DAILY_KEY = 'ronin_2048_daily_v1';

  const RANK_LIST = [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096];

  const RANK_META = {
    2: { name: 'RONIN', jp: '浪', color: '#38bdf8', title: 'WANDERING RONIN' },
    4: { name: 'BAMBOO', jp: '竹', color: '#34d399', title: 'BAMBOO ADEPT' },
    8: { name: 'FOX', jp: '狐', color: '#fbbf24', title: 'SHRINE SEEKER' },
    16: { name: 'MAPLE', jp: '楓', color: '#fb923c', title: 'AUTUMN BLADE' },
    32: { name: 'WIND', jp: '風', color: '#22d3ee', title: 'WIND WALKER' },
    64: { name: 'SAKURA', jp: '桜', color: '#f472b6', title: 'SAKURA DUELIST' },
    128: { name: 'STORM', jp: '雷', color: '#a78bfa', title: 'STORM SAMURAI' },
    256: { name: 'EMBER', jp: '焔', color: '#ff3b5c', title: 'CRIMSON WARLORD' },
    512: { name: 'KATANA', jp: '刀', color: '#67e8f9', title: 'MASTER OF STEEL' },
    1024: { name: 'SHOGUN', jp: '将', color: '#fde047', title: 'SHOGUN OF NEON' },
    2048: { name: 'PHANTOM', jp: '鬼', color: '#ffd166', title: 'NEON PHANTOM' },
    4096: { name: 'KAMI', jp: '神', color: '#f43f9e', title: 'ASCENDED KAMI' },
    8192: { name: 'ETERNAL', jp: '永', color: '#ffffff', title: 'ETERNAL LEGEND' }
  };

  const getMeta = (val) => RANK_META[val] || RANK_META[8192];

  const DIRS = {
    left: { dr: 0, dc: -1 },
    right: { dr: 0, dc: 1 },
    up: { dr: -1, dc: 0 },
    down: { dr: 1, dc: 0 }
  };

  const DEFAULT_SETTINGS = {
    stance: 'crimson',
    musicEnabled: true,
    musicVolume: 0.42,
    musicTrack: 'rave',
    sfxEnabled: true,
    sfxVolume: 0.65,
    duelEnabled: true,
    duelIntensity: 'normal',
    duelSfx: true,
    fxEnabled: true,
    spawnMode: 'classic'
  };

  const DEFAULT_STATS = {
    gamesPlayed: 0,
    winsCount: 0,
    totalMoves: 0,
    allTimeBest: 0,
    allTimePeakTile: 2,
    unlockedRanks: [2]
  };

  const DEFAULT_DAILY = {
    lastDate: '',
    todayBest: 0,
    streak: 0,
    streakDate: ''
  };

  // Seeded PRNG (Mulberry32) for deterministic Daily Challenge
  function todayKey() {
    const d = new Date();
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  }
  function hashSeed(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function createRng(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // DOM Cache
  const el = {
    startScreen: document.getElementById('start-screen'),
    gameApp: document.getElementById('game-app'),
    moonWrap: document.getElementById('moon-wrap'),
    toast: document.getElementById('toast'),

    startBest: document.getElementById('start-best'),
    startStreak: document.getElementById('start-streak'),
    startSoundBtn: document.getElementById('start-sound-btn'),
    startAudioLabel: document.getElementById('start-audio-label'),
    startContinueBtn: document.getElementById('start-continue-btn'),
    startContinueMeta: document.getElementById('start-continue-meta'),
    startNewBtn: document.getElementById('start-new-btn'),
    startDailyBtn: document.getElementById('start-daily-btn'),
    startDailyBadge: document.getElementById('start-daily-badge'),
    startRecordsBtn: document.getElementById('start-records-btn'),
    startRankingBtn: document.getElementById('start-ranking-btn'),
    startSettingsBtn: document.getElementById('start-settings-btn'),
    startOptionsBtn: document.getElementById('start-options-btn'),

    homeBtn: document.getElementById('home-btn'),
    menuBtn: document.getElementById('menu-btn'),
    modeIndicator: document.getElementById('mode-indicator'),
    recordsBtn: document.getElementById('records-btn'),
    rankingBtn: document.getElementById('ranking-btn'),
    settingsBtn: document.getElementById('settings-btn'),
    undoBtn: document.getElementById('undo-btn'),
    undoCount: document.getElementById('undo-count'),
    musicBtn: document.getElementById('music-btn'),
    hudEq: document.getElementById('hud-eq'),
    soundBtn: document.getElementById('sound-btn'),
    soundIconOn: document.getElementById('sound-icon-on'),
    soundIconOff: document.getElementById('sound-icon-off'),
    newGameBtn: document.getElementById('new-game-btn'),

    board: document.getElementById('board'),
    boardFrame: document.getElementById('board-frame'),
    tileLayer: document.getElementById('tile-layer'),
    score: document.getElementById('score'),
    bestLabel: document.getElementById('best-label'),
    bestScore: document.getElementById('best-score'),
    scoreDelta: document.getElementById('score-delta'),
    moveCount: document.getElementById('move-count'),
    highestRank: document.getElementById('highest-rank'),
    progressFill: document.getElementById('progress-fill'),
    progressLabel: document.getElementById('progress-label'),
    comboPill: document.getElementById('combo-pill'),
    comboValue: document.getElementById('combo-value'),

    pwrSliceBtn: document.getElementById('pwr-slice-btn'),
    pwrSliceBadge: document.getElementById('pwr-slice-badge'),
    pwrAscendBtn: document.getElementById('pwr-ascend-btn'),
    pwrAscendBadge: document.getElementById('pwr-ascend-badge'),
    pwrShareBtn: document.getElementById('pwr-share-btn'),
    targetingBanner: document.getElementById('targeting-banner'),
    targetingText: document.getElementById('targeting-text'),
    targetingCancelBtn: document.getElementById('targeting-cancel-btn'),

    overlay: document.getElementById('board-overlay'),
    overlayKanji: document.getElementById('overlay-kanji'),
    overlayTitle: document.getElementById('overlay-title'),
    overlaySub: document.getElementById('overlay-sub'),
    overlayScore: document.getElementById('overlay-score'),
    overlayMax: document.getElementById('overlay-max'),
    overlayMoves: document.getElementById('overlay-moves'),
    overlayContinueBtn: document.getElementById('overlay-continue-btn'),
    overlayReviveBtn: document.getElementById('overlay-revive-btn'),
    overlayUndoBtn: document.getElementById('overlay-undo-btn'),
    overlayShareBtn: document.getElementById('overlay-share-btn'),
    overlayRestartBtn: document.getElementById('overlay-restart-btn'),
    overlayMenuBtn: document.getElementById('overlay-menu-btn'),

    recordsModal: document.getElementById('records-modal'),
    recBest: document.getElementById('rec-best'),
    recPeak: document.getElementById('rec-peak'),
    recDaily: document.getElementById('rec-daily'),
    recWins: document.getElementById('rec-wins'),
    recordsTbody: document.getElementById('records-tbody'),

    rankingModal: document.getElementById('ranking-modal'),
    masteryTitle: document.getElementById('mastery-title'),
    masteryFill: document.getElementById('mastery-fill'),
    masteryCount: document.getElementById('mastery-count'),
    rankGrid: document.getElementById('rank-grid'),

    settingsModal: document.getElementById('settings-modal'),
    musicTrackBtns: Array.from(document.querySelectorAll('#music-track-group .seg-btn')),
    setMusicToggle: document.getElementById('set-music-toggle'),
    setMusicVol: document.getElementById('set-music-vol'),
    setMusicVolVal: document.getElementById('set-music-vol-val'),
    setSfxToggle: document.getElementById('set-sfx-toggle'),
    setSfxVol: document.getElementById('set-sfx-vol'),
    setSfxVolVal: document.getElementById('set-sfx-vol-val'),
    setDuelToggle: document.getElementById('set-duel-toggle'),
    duelIntensityBtns: Array.from(document.querySelectorAll('#duel-intensity-group .seg-btn')),
    setDuelSfxToggle: document.getElementById('set-duel-sfx-toggle'),
    setFxToggle: document.getElementById('set-fx-toggle'),
    platformEnvLabel: document.getElementById('platform-env-label'),
    resetDataBtn: document.getElementById('reset-data-btn'),

    optionsModal: document.getElementById('options-modal'),
    stanceCards: Array.from(document.querySelectorAll('.stance-card')),
    spawnModeBtns: Array.from(document.querySelectorAll('#spawn-mode-group .seg-btn')),
    optionsPlayBtn: document.getElementById('options-play-btn'),
    optionsToSettingsBtn: document.getElementById('options-to-settings-btn')
  };

  // Systems
  const platform = window.RoninPlatform;
  const audio = new window.SamuraiAudio();
  const fx = new window.AtmosphereFX(
    document.getElementById('bg-canvas'),
    document.getElementById('fx-canvas')
  );
  const duel = new window.SamuraiDuel(document.getElementById('duel-canvas'), {
    onClash: (big) => audio.playSwordClash(big),
    onSlash: () => audio.playSwordWhoosh(),
    onDash: () => audio.playSwordWhoosh()
  });

  platform.onPauseAudio = (paused) => audio.setSystemPaused(paused);
  audio.onBeat = (strength) => {
    duel.pulseBeat(strength);
    if (el.moonWrap) {
      el.moonWrap.style.transform = `translateX(-50%) scale(${1 + strength * 0.022})`;
      setTimeout(() => { el.moonWrap.style.transform = 'translateX(-50%) scale(1)'; }, 90);
    }
  };

  // Persistent Data
  let settings = loadSettings();
  let stats = loadStats();
  let records = loadRecords();
  let daily = loadDaily();
  let bestScore = loadBestScore();

  // Game State
  let view = 'menu';
  let nextTileId = 1;
  let tiles = [];
  let tileDomMap = new Map();
  let score = 0;
  let moves = 0;
  let won = false;
  let keepPlaying = false;
  let gameOver = false;
  let runRecorded = false;
  let currentMode = settings.spawnMode; // 'classic' | 'ronin' | 'daily'
  let dailyRng = null;
  let sliceCharges = 1;
  let ascendCharges = 1;
  let reviveUsed = false;
  let targetingMode = null; // null | 'slice' | 'ascend'
  let history = [];
  let pendingFinish = null;
  let pendingCleanup = null;
  let resetArmed = false;
  let toastTimer = null;

  /* ---------------- Toast ---------------- */
  function showToast(msg, ms = 2200) {
    el.toast.textContent = msg;
    el.toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.toast.hidden = true; }, ms);
  }

  /* ---------------- Storage Helpers ---------------- */
  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) ?? fallback : fallback;
    } catch (_) { return fallback; }
  }
  function saveJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
  }

  function loadSettings() { return { ...DEFAULT_SETTINGS, ...loadJSON(SETTINGS_KEY, {}) }; }
  function saveSettings() { saveJSON(SETTINGS_KEY, settings); }
  function loadStats() {
    const s = loadJSON(STATS_KEY, {});
    return { ...DEFAULT_STATS, ...s, unlockedRanks: Array.isArray(s.unlockedRanks) ? s.unlockedRanks : [2] };
  }
  function saveStats() { saveJSON(STATS_KEY, stats); }
  function loadRecords() {
    const r = loadJSON(RECORDS_KEY, []);
    return Array.isArray(r) ? r : [];
  }
  function saveRecords() { saveJSON(RECORDS_KEY, records); }
  function loadDaily() {
    const d = { ...DEFAULT_DAILY, ...loadJSON(DAILY_KEY, {}) };
    if (d.lastDate !== todayKey()) {
      d.lastDate = todayKey();
      d.todayBest = 0;
    }
    return d;
  }
  function saveDaily() { saveJSON(DAILY_KEY, daily); }
  function loadBestScore() {
    try {
      const v = parseInt(localStorage.getItem(BEST_KEY) || '0', 10);
      return Number.isFinite(v) ? v : 0;
    } catch (_) { return 0; }
  }

  function saveGameState() {
    try { localStorage.setItem(BEST_KEY, String(bestScore)); } catch (_) {}
    saveJSON(STORAGE_KEY, {
      tiles: tiles.map((t) => ({ id: t.id, r: t.r, c: t.c, value: t.value })),
      score, moves, won, keepPlaying, gameOver, runRecorded, currentMode,
      sliceCharges, ascendCharges, reviveUsed, nextTileId,
      history: history.slice(-MAX_UNDO)
    });
  }

  function loadGameState() {
    const data = loadJSON(STORAGE_KEY, null);
    if (!data || !Array.isArray(data.tiles) || data.tiles.length === 0) return false;
    tiles = data.tiles.map((t) => ({ id: t.id, r: t.r, c: t.c, value: t.value, isNew: false, mergedFrom: false }));
    score = Number(data.score) || 0;
    moves = Number(data.moves) || 0;
    won = Boolean(data.won);
    keepPlaying = Boolean(data.keepPlaying);
    gameOver = Boolean(data.gameOver);
    runRecorded = Boolean(data.runRecorded);
    currentMode = ['classic', 'ronin', 'daily'].includes(data.currentMode) ? data.currentMode : 'classic';
    sliceCharges = Number.isFinite(data.sliceCharges) ? data.sliceCharges : 1;
    ascendCharges = Number.isFinite(data.ascendCharges) ? data.ascendCharges : 1;
    reviveUsed = Boolean(data.reviveUsed);
    nextTileId = Math.max(Number(data.nextTileId) || 1, ...tiles.map((t) => t.id + 1));
    history = Array.isArray(data.history) ? data.history.slice(-MAX_UNDO) : [];
    if (currentMode === 'daily') dailyRng = createRng(hashSeed(todayKey() + '-' + moves));
    return true;
  }

  /* ---------------- Settings & Audio Sync ---------------- */
  function modeLabel(m) {
    if (m === 'daily') return `DAILY // ${todayKey().slice(5)}`;
    if (m === 'ronin') return 'RONIN BLITZ // 4×4';
    return 'CLASSIC // 4×4';
  }

  function applyAllSettings() {
    document.documentElement.setAttribute('data-stance', settings.stance);
    fx.setStance(settings.stance);
    fx.setSparksEnabled(settings.fxEnabled);
    duel.setStance(settings.stance);
    duel.setEnabled(settings.duelEnabled);
    duel.setIntensity(settings.duelIntensity);
    audio.configure(settings);

    el.musicTrackBtns.forEach((b) => b.classList.toggle('active', b.dataset.track === settings.musicTrack));
    el.duelIntensityBtns.forEach((b) => b.classList.toggle('active', b.dataset.intensity === settings.duelIntensity));
    el.spawnModeBtns.forEach((b) => b.classList.toggle('active', b.dataset.mode === settings.spawnMode));
    el.stanceCards.forEach((b) => b.classList.toggle('active', b.dataset.stance === settings.stance));

    const syncToggle = (btn, on) => { btn.setAttribute('aria-pressed', String(on)); btn.textContent = on ? 'ON' : 'OFF'; };
    syncToggle(el.setMusicToggle, settings.musicEnabled);
    syncToggle(el.setSfxToggle, settings.sfxEnabled);
    syncToggle(el.setDuelToggle, settings.duelEnabled);
    syncToggle(el.setDuelSfxToggle, settings.duelSfx);
    syncToggle(el.setFxToggle, settings.fxEnabled);

    const mPct = Math.round(settings.musicVolume * 100);
    const sPct = Math.round(settings.sfxVolume * 100);
    el.setMusicVol.value = String(mPct);
    el.setMusicVolVal.textContent = `${mPct}%`;
    el.setSfxVol.value = String(sPct);
    el.setSfxVolVal.textContent = `${sPct}%`;
    el.platformEnvLabel.textContent = `Platform: ${platform.getEnvironmentLabel()}`;
    el.modeIndicator.textContent = modeLabel(currentMode);
    el.bestLabel.textContent = currentMode === 'daily' ? 'DAILY BEST' : 'LEGEND';

    updateAudioIndicators();
  }

  function updateAudioIndicators() {
    el.soundIconOn.toggleAttribute('hidden', !settings.sfxEnabled);
    el.soundIconOff.toggleAttribute('hidden', settings.sfxEnabled);
    el.soundBtn.setAttribute('aria-pressed', String(settings.sfxEnabled));

    el.musicBtn.setAttribute('aria-pressed', String(settings.musicEnabled));
    const musicPlaying = Boolean(audio.isPlayingMusic && settings.musicEnabled && !audio.systemPaused);
    el.hudEq.classList.toggle('playing', musicPlaying);

    const startEq = el.startSoundBtn.querySelector('.eq-bars');
    if (startEq) startEq.classList.toggle('playing', musicPlaying);

    const trackLabel = settings.musicTrack === 'rave' ? 'BLADE RAVE' : settings.musicTrack === 'duel' ? 'MIDNIGHT DUEL' : 'SILENT WIND';
    if (!settings.musicEnabled) el.startAudioLabel.textContent = 'MUSIC: MUTED';
    else if (!audio.ctx || audio.ctx.state !== 'running') el.startAudioLabel.textContent = `${trackLabel} · TAP TO IGNITE`;
    else el.startAudioLabel.textContent = `${trackLabel} · ON`;
  }

  /* ---------------- View Navigation ---------------- */
  function showStartScreen() {
    exitTargeting();
    closeAllModals();
    platform.gameplayStop();
    view = 'menu';
    document.body.classList.add('view-menu');
    el.startScreen.hidden = false;
    el.gameApp.hidden = true;
    duel.setMode('menu');
    refreshStartScreen();
  }

  function enterGame(mode = 'continue') {
    audio.unlock();
    updateAudioIndicators();
    closeAllModals();
    view = 'playing';
    document.body.classList.remove('view-menu');
    el.startScreen.hidden = true;
    el.gameApp.hidden = false;
    duel.setMode('playing');

    if (mode === 'daily') {
      startNewGame('daily');
    } else if (mode === 'new') {
      startNewGame(settings.spawnMode);
    } else {
      renderAll(false);
      updateHUD(0, 0);
      if (won && !keepPlaying) showOverlay('win');
      else if (gameOver) showOverlay('gameover');
      else hideOverlay();
    }
    platform.gameplayStart();
    requestAnimationFrame(() => { repositionAll(); fx.resize(); });
  }

  function refreshStartScreen() {
    el.startBest.textContent = bestScore.toLocaleString();
    el.startStreak.textContent = `${daily.streak}🔥`;
    el.startDailyBadge.textContent = daily.todayBest > 0 ? `${daily.todayBest}` : 'TODAY';
    const hasActiveRun = tiles.length > 0 && moves > 0 && !gameOver;
    el.startContinueBtn.hidden = !hasActiveRun;
    if (hasActiveRun) {
      el.startContinueMeta.textContent = `${score.toLocaleString()} PTS`;
    }
    updateAudioIndicators();
  }

  function openModal(id) {
    exitTargeting();
    closeAllModals();
    const m = document.getElementById(id);
    if (!m) return;
    if (id === 'records-modal') renderRecordsModal();
    if (id === 'ranking-modal') renderRankingModal();
    m.hidden = false;
  }

  function closeAllModals() {
    [el.recordsModal, el.rankingModal, el.settingsModal, el.optionsModal].forEach((m) => { if (m) m.hidden = true; });
    resetArmed = false;
    el.resetDataBtn.classList.remove('armed');
    el.resetDataBtn.textContent = 'RESET ALL RECORDS & SAVE';
  }

  function anyModalOpen() {
    return [el.recordsModal, el.rankingModal, el.settingsModal, el.optionsModal].some((m) => !m.hidden);
  }

  /* ---------------- Power-Ups (Slice, Ascend, Revive) ---------------- */
  function updatePowerupUI() {
    el.pwrSliceBadge.textContent = sliceCharges > 0 ? String(sliceCharges) : 'AD';
    el.pwrSliceBadge.classList.toggle('ad-tag', sliceCharges <= 0);
    el.pwrSliceBtn.classList.toggle('active', targetingMode === 'slice');

    el.pwrAscendBadge.textContent = ascendCharges > 0 ? String(ascendCharges) : 'AD';
    el.pwrAscendBadge.classList.toggle('ad-tag', ascendCharges <= 0);
    el.pwrAscendBtn.classList.toggle('active', targetingMode === 'ascend');
  }

  function exitTargeting() {
    targetingMode = null;
    el.board.classList.remove('targeting-slice', 'targeting-ascend');
    el.targetingBanner.hidden = true;
    tileDomMap.forEach((node) => node.classList.remove('ascend-valid'));
    updatePowerupUI();
  }

  async function activateSlice() {
    if (view !== 'playing' || gameOver || (won && !keepPlaying)) return;
    if (targetingMode === 'slice') { exitTargeting(); return; }
    if (tiles.length <= 1) { showToast('NEED MORE TILES TO SLICE'); return; }

    if (sliceCharges <= 0) {
      const earned = await platform.showRewarded('slice');
      if (!earned) { showToast('AD CANCELLED'); return; }
      sliceCharges += 1;
      saveGameState();
      showToast('⚔ +1 KATANA SLICE EARNED');
    }

    targetingMode = 'slice';
    el.board.classList.remove('targeting-ascend');
    el.board.classList.add('targeting-slice');
    el.targetingText.textContent = 'TAP A TILE TO SLICE IT';
    el.targetingBanner.hidden = false;
    updatePowerupUI();
  }

  async function activateAscend() {
    if (view !== 'playing' || gameOver || (won && !keepPlaying)) return;
    if (targetingMode === 'ascend') { exitTargeting(); return; }
    const eligible = tiles.filter((t) => t.value <= 512);
    if (eligible.length === 0) { showToast('NO TILE ≤ 512 TO ASCEND'); return; }

    if (ascendCharges <= 0) {
      const earned = await platform.showRewarded('ascend');
      if (!earned) { showToast('AD CANCELLED'); return; }
      ascendCharges += 1;
      saveGameState();
      showToast('▲ +1 ASCEND CHARGE EARNED');
    }

    targetingMode = 'ascend';
    el.board.classList.remove('targeting-slice');
    el.board.classList.add('targeting-ascend');
    tiles.forEach((t) => {
      const node = tileDomMap.get(t.id);
      if (node) node.classList.toggle('ascend-valid', t.value <= 512);
    });
    el.targetingText.textContent = 'TAP A TILE (≤ 512) TO DOUBLE';
    el.targetingBanner.hidden = false;
    updatePowerupUI();
  }

  function applyTileTarget(tileId) {
    const idx = tiles.findIndex((t) => t.id === tileId);
    if (idx === -1) return;
    const t = tiles[idx];
    const center = cellCenterInFx(t.r, t.c);

    if (targetingMode === 'slice') {
      if (tiles.length <= 1) { exitTargeting(); return; }
      history.push(snapshot());
      if (history.length > MAX_UNDO) history.shift();
      tiles.splice(idx, 1);
      sliceCharges = Math.max(0, sliceCharges - 1);
      fx.triggerSliceFX(center.x, center.y, getMeta(t.value).color);
      duel.triggerSpecialClash(1);
      audio.playKatanaSlice();
      exitTargeting();
      renderAll(false);
      updateHUD(0, 0);
      saveGameState();
      platform.track('powerup_used', { type: 'slice', value: t.value });
      showToast(`⚔ SLICED ${t.value}`);
    } else if (targetingMode === 'ascend') {
      if (t.value > 512) { showToast('SELECT A TILE ≤ 512'); return; }
      history.push(snapshot());
      if (history.length > MAX_UNDO) history.shift();
      t.value *= 2;
      t.mergedFrom = true;
      ascendCharges = Math.max(0, ascendCharges - 1);
      unlockRank(t.value);
      fx.triggerMergeFX(center.x, center.y, t.value, getMeta(t.value).color);
      duel.triggerSpecialClash(1);
      audio.playAscend();
      exitTargeting();
      renderAll(true);
      updateHUD(0, 1);
      saveStats();
      saveGameState();
      platform.track('powerup_used', { type: 'ascend', value: t.value });
      showToast(`▲ ASCENDED TO ${t.value}`);
    }
  }

  async function triggerRevive() {
    if (reviveUsed) return;
    const earned = await platform.showRewarded('revive');
    if (!earned) { showToast('REVIVE CANCELLED'); return; }
    reviveUsed = true;
    gameOver = false;
    // Slice up to 3 lowest tiles
    const sorted = [...tiles].sort((a, b) => a.value - b.value);
    const toRemove = new Set(sorted.slice(0, 3).map((t) => t.id));
    sorted.slice(0, 3).forEach((t) => {
      const c = cellCenterInFx(t.r, t.c);
      fx.triggerSliceFX(c.x, c.y, '#fbbf24');
    });
    tiles = tiles.filter((t) => !toRemove.has(t.id));
    hideOverlay();
    renderAll(false);
    updateHUD(0, 0);
    duel.triggerSpecialClash(2);
    audio.playKatanaSlice();
    platform.gameplayStart();
    platform.track('powerup_used', { type: 'revive' });
    saveGameState();
    showToast('⚡ SECOND WIND — 3 TILES CLEARED');
  }

  /* ---------------- Share Score Card PNG ---------------- */
  async function shareScoreCard() {
    const peak = maxTileValue();
    const meta = getMeta(peak);
    const c = document.createElement('canvas');
    c.width = 720;
    c.height = 900;
    const ctx = c.getContext('2d');

    // Dark obsidian neon sky
    const bg = ctx.createRadialGradient(360, 260, 40, 360, 450, 620);
    bg.addColorStop(0, '#301028');
    bg.addColorStop(0.55, '#0f0a1d');
    bg.addColorStop(1, '#04040a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 720, 900);

    // Blood moon
    const moon = ctx.createLinearGradient(0, 120, 0, 460);
    moon.addColorStop(0, '#fff2cc');
    moon.addColorStop(0.55, '#ff5b5b');
    moon.addColorStop(1, '#a01538');
    ctx.fillStyle = moon;
    ctx.shadowColor = '#ff2e55';
    ctx.shadowBlur = 45;
    ctx.beginPath();
    ctx.arc(360, 290, 155, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Frame border
    ctx.strokeStyle = '#ff2e55';
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, 664, 844);

    // Title
    ctx.fillStyle = '#ffd166';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('浪人  ·  SHADOW OF THE NEON MOON', 360, 96);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 62px Georgia, serif';
    ctx.fillText('RONIN 2048', 360, 520);

    // Score
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText('HONOR SCORE', 360, 595);
    ctx.fillStyle = '#ffd166';
    ctx.font = '900 68px system-ui, sans-serif';
    ctx.fillText(score.toLocaleString(), 360, 668);

    // Peak & Moves pills
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(90, 710, 250, 92);
    ctx.fillRect(380, 710, 250, 92);
    ctx.strokeStyle = meta.color;
    ctx.lineWidth = 2;
    ctx.strokeRect(90, 710, 250, 92);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.strokeRect(380, 710, 250, 92);

    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText('PEAK SEAL', 215, 742);
    ctx.fillText('MOVES', 505, 742);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 32px system-ui, sans-serif';
    ctx.fillText(`${peak} ${meta.jp}`, 215, 782);
    ctx.fillText(String(moves), 505, 782);

    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(`${meta.name}  ·  ${modeLabel(currentMode)}  ·  ${todayKey()}`, 360, 845);

    platform.track('share_score', { score, peak });

    try {
      const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
      const file = new File([blob], `ronin-2048-${score}.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'Ronin 2048',
          text: `I scored ${score.toLocaleString()} (${peak} ${meta.name}) in Ronin 2048!`,
          files: [file]
        });
        showToast('★ SCORE CARD SHARED');
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ronin-2048-${score}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('★ SCORE CARD SAVED');
    } catch (_) {
      showToast('SHARE CANCELLED');
    }
  }

  /* ---------------- Records & Ranking ---------------- */
  function recordCurrentRun() {
    if (runRecorded || score <= 0 || moves <= 0) return;
    runRecorded = true;
    const peak = maxTileValue();
    records.push({
      score, maxTile: peak, moves,
      mode: currentMode === 'daily' ? 'DAILY' : currentMode === 'ronin' ? 'BLITZ' : 'CLASSIC',
      date: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    });
    records.sort((a, b) => b.score - a.score || b.maxTile - a.maxTile);
    records = records.slice(0, MAX_RECORDS);
    saveRecords();

    if (currentMode === 'daily') {
      if (score > daily.todayBest) daily.todayBest = score;
      if (daily.streakDate !== todayKey()) {
        daily.streak += 1;
        daily.streakDate = todayKey();
      }
      saveDaily();
    }
    if (score > stats.allTimeBest) stats.allTimeBest = score;
    if (peak > stats.allTimePeakTile) stats.allTimePeakTile = peak;
    saveStats();
  }

  function unlockRank(val) {
    if (!stats.unlockedRanks.includes(val)) {
      stats.unlockedRanks.push(val);
      stats.unlockedRanks.sort((a, b) => a - b);
    }
    if (val > stats.allTimePeakTile) stats.allTimePeakTile = val;
  }

  function renderRecordsModal() {
    el.recBest.textContent = Math.max(bestScore, stats.allTimeBest).toLocaleString();
    el.recPeak.textContent = `${stats.allTimePeakTile} ${getMeta(stats.allTimePeakTile).jp}`;
    el.recDaily.textContent = daily.todayBest.toLocaleString();
    el.recWins.textContent = `${stats.winsCount} / ${stats.gamesPlayed}`;

    if (records.length === 0) {
      el.recordsTbody.innerHTML = '<tr class="leaderboard-empty"><td colspan="6">No duels recorded yet. Forge your legend!</td></tr>';
      return;
    }
    el.recordsTbody.innerHTML = records.map((r, i) => {
      const cls = i === 0 ? 'lb-rank-1' : i === 1 ? 'lb-rank-2' : i === 2 ? 'lb-rank-3' : '';
      return `<tr><td class="${cls}">#${i + 1}</td><td><strong>${r.score.toLocaleString()}</strong></td><td>${r.maxTile} ${getMeta(r.maxTile).jp}</td><td>${r.moves}</td><td>${r.mode}</td><td>${r.date}</td></tr>`;
    }).join('');
  }

  function renderRankingModal() {
    const unlockedCount = RANK_LIST.filter((v) => stats.unlockedRanks.includes(v)).length;
    el.masteryTitle.textContent = getMeta(stats.allTimePeakTile || 2).title;
    el.masteryFill.style.width = `${Math.round((unlockedCount / RANK_LIST.length) * 100)}%`;
    el.masteryCount.textContent = `${unlockedCount} / ${RANK_LIST.length} UNLOCKED`;
    el.rankGrid.innerHTML = RANK_LIST.map((val) => {
      const meta = getMeta(val);
      const unlocked = stats.unlockedRanks.includes(val);
      return `<div class="rank-chip ${tileClassForValue(val)} ${unlocked ? '' : 'locked'}">
        <div class="rank-chip-left">
          <span class="rank-chip-num">${val}</span>
          <span class="rank-chip-name">${meta.name}</span>
          <span class="rank-chip-state">${unlocked ? '✓ UNLOCKED' : 'LOCKED'}</span>
        </div>
        <span class="rank-chip-jp">${meta.jp}</span>
      </div>`;
    }).join('');
  }

  /* ---------------- Geometry ---------------- */
  function getCellMetrics() {
    const style = getComputedStyle(el.board);
    const pad = parseFloat(style.paddingLeft) || 12;
    const gridStyle = getComputedStyle(el.board.querySelector('.grid-cells'));
    const gap = parseFloat(gridStyle.columnGap) || 10;
    const cellSize = (el.tileLayer.clientWidth - gap * (SIZE - 1)) / SIZE;
    return { pad, gap, cellSize };
  }
  function cellToXY(r, c) {
    const { gap, cellSize } = getCellMetrics();
    return { x: c * (cellSize + gap), y: r * (cellSize + gap) };
  }
  function cellCenterInFx(r, c) {
    const { pad, gap, cellSize } = getCellMetrics();
    return { x: pad + c * (cellSize + gap) + cellSize / 2, y: pad + r * (cellSize + gap) + cellSize / 2 };
  }

  /* ---------------- Core 2048 Logic ---------------- */
  function rand() {
    return currentMode === 'daily' && dailyRng ? dailyRng() : Math.random();
  }
  function buildGrid(list) {
    const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
    for (const t of list) grid[t.r][t.c] = t;
    return grid;
  }
  function getEmptyCells(list) {
    const occupied = new Set(list.map((t) => `${t.r},${t.c}`));
    const empties = [];
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (!occupied.has(`${r},${c}`)) empties.push({ r, c });
    return empties;
  }
  function spawnRandomTile() {
    const empties = getEmptyCells(tiles);
    if (empties.length === 0) return null;
    const spot = empties[Math.floor(rand() * empties.length)];
    const chanceTwo = currentMode === 'ronin' ? 0.75 : 0.9;
    const value = rand() < chanceTwo ? 2 : 4;
    const tile = { id: nextTileId++, r: spot.r, c: spot.c, value, isNew: true, mergedFrom: false };
    tiles.push(tile);
    unlockRank(value);
    return tile;
  }
  function hasMovesAvailable(list) {
    if (list.length < SIZE * SIZE) return true;
    const grid = buildGrid(list);
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const val = grid[r][c].value;
        if (r + 1 < SIZE && grid[r + 1][c].value === val) return true;
        if (c + 1 < SIZE && grid[r][c + 1].value === val) return true;
      }
    }
    return false;
  }
  function maxTileValue() { return tiles.reduce((m, t) => (t.value > m ? t.value : m), 2); }
  function snapshot() {
    return {
      tiles: tiles.map((t) => ({ id: t.id, r: t.r, c: t.c, value: t.value })),
      score, moves, won, keepPlaying, gameOver, sliceCharges, ascendCharges
    };
  }

  async function startNewGame(modeOverride) {
    if (score > 0 && moves > 0 && !runRecorded) recordCurrentRun();
    if (pendingCleanup) { clearTimeout(pendingCleanup); pendingCleanup = null; pendingFinish = null; }
    exitTargeting();

    // Optional interstitial ad on portals only between finished games
    if (moves >= 10 && gameOver) {
      await platform.showInterstitial();
    }

    currentMode = modeOverride || settings.spawnMode;
    dailyRng = currentMode === 'daily' ? createRng(hashSeed(todayKey())) : null;
    el.modeIndicator.textContent = modeLabel(currentMode);
    el.bestLabel.textContent = currentMode === 'daily' ? 'DAILY BEST' : 'LEGEND';

    tiles = [];
    clearTileDom();
    score = 0;
    moves = 0;
    won = false;
    keepPlaying = false;
    gameOver = false;
    runRecorded = false;
    sliceCharges = 1;
    ascendCharges = 1;
    reviveUsed = false;
    history = [];

    stats.gamesPlayed += 1;
    saveStats();

    spawnRandomTile();
    spawnRandomTile();
    hideOverlay();
    renderAll(true);
    updateHUD(0, 0);
    saveGameState();
    duel.triggerSpecialClash(1);
    audio.playTaiko(0.22, 96);
    platform.gameplayStart();
    platform.track('game_start', { mode: currentMode });
  }

  function undoMove() {
    if (history.length === 0) return;
    exitTargeting();
    if (pendingCleanup) { clearTimeout(pendingCleanup); pendingCleanup = null; pendingFinish = null; }
    const prev = history.pop();
    tiles = prev.tiles.map((t) => ({ id: t.id, r: t.r, c: t.c, value: t.value, isNew: false, mergedFrom: false }));
    score = prev.score;
    moves = prev.moves;
    won = prev.won;
    keepPlaying = prev.keepPlaying;
    gameOver = prev.gameOver;
    if (Number.isFinite(prev.sliceCharges)) sliceCharges = prev.sliceCharges;
    if (Number.isFinite(prev.ascendCharges)) ascendCharges = prev.ascendCharges;
    clearTileDom();
    hideOverlay();
    renderAll(true);
    updateHUD(0, 0);
    saveGameState();
    audio.playUndo();
  }

  function move(dir) {
    if (view !== 'playing' || anyModalOpen() || targetingMode) return;
    if (gameOver || (won && !keepPlaying) || !DIRS[dir]) return;

    audio.unlock();
    updateAudioIndicators();

    if (pendingCleanup) {
      clearTimeout(pendingCleanup);
      pendingCleanup = null;
      if (pendingFinish) { const fn = pendingFinish; pendingFinish = null; fn(true); }
      if (gameOver || (won && !keepPlaying)) return;
    }

    const { dr, dc } = DIRS[dir];
    const grid = buildGrid(tiles);
    const mergedFlags = Array.from({ length: SIZE }, () => Array(SIZE).fill(false));
    const rOrder = dr === 1 ? [3, 2, 1, 0] : [0, 1, 2, 3];
    const cOrder = dc === 1 ? [3, 2, 1, 0] : [0, 1, 2, 3];

    let moved = false;
    let gainedScore = 0;
    let merges = [];
    let maxMerged = 0;
    const prevSnap = snapshot();
    const survivingTiles = [];
    const slidingOutTiles = [];

    for (const r of rOrder) {
      for (const c of cOrder) {
        const tile = grid[r][c];
        if (!tile) continue;
        let nr = r, nc = c;
        while (true) {
          const tr = nr + dr, tc = nc + dc;
          if (tr < 0 || tr >= SIZE || tc < 0 || tc >= SIZE) break;
          if (grid[tr][tc] === null) { nr = tr; nc = tc; } else break;
        }
        const nextR = nr + dr, nextC = nc + dc;
        const target = nextR >= 0 && nextR < SIZE && nextC >= 0 && nextC < SIZE ? grid[nextR][nextC] : null;
        if (target && target.value === tile.value && !mergedFlags[nextR][nextC]) {
          moved = true;
          grid[r][c] = null;
          mergedFlags[nextR][nextC] = true;
          const newVal = tile.value * 2;
          gainedScore += newVal;
          if (newVal > maxMerged) maxMerged = newVal;
          unlockRank(newVal);
          tile.r = nextR; tile.c = nextC;
          slidingOutTiles.push(tile, target);
          const mergedTile = { id: nextTileId++, r: nextR, c: nextC, value: newVal, isNew: false, mergedFrom: true };
          grid[nextR][nextC] = mergedTile;
          const idx = survivingTiles.indexOf(target);
          if (idx !== -1) survivingTiles.splice(idx, 1);
          survivingTiles.push(mergedTile);
          merges.push({ r: nextR, c: nextC, value: newVal });
        } else {
          if (nr !== r || nc !== c) { moved = true; grid[r][c] = null; grid[nr][nc] = tile; tile.r = nr; tile.c = nc; }
          tile.isNew = false; tile.mergedFrom = false;
          survivingTiles.push(tile);
        }
      }
    }

    if (!moved) { audio.playBlocked(); return; }

    history.push(prevSnap);
    if (history.length > MAX_UNDO) history.shift();
    tiles = survivingTiles;
    score += gainedScore;
    if (currentMode === 'daily' && score > daily.todayBest) { daily.todayBest = score; saveDaily(); }
    if (score > bestScore) bestScore = score;
    if (score > stats.allTimeBest) stats.allTimeBest = score;
    moves += 1;
    stats.totalMoves += 1;

    fx.triggerGuidingWind(dir);

    for (const st of slidingOutTiles) {
      const node = tileDomMap.get(st.id);
      if (node) { node.classList.add('merged-source'); positionTileNode(node, st.r, st.c); }
    }
    for (const t of tiles) {
      if (!t.mergedFrom) { const node = tileDomMap.get(t.id); if (node) positionTileNode(node, t.r, t.c); }
    }

    if (merges.length > 0) {
      audio.playMerge(maxMerged, merges.length);
      if (maxMerged >= 64) duel.triggerSpecialClash(maxMerged >= 256 ? 2 : 1);
      if (maxMerged >= 512) platform.happyTime();
    } else {
      audio.playSlide();
    }

    const finishMove = (instant = false) => {
      pendingCleanup = null;
      pendingFinish = null;
      if (instant) {
        clearTileDom();
        for (const t of tiles) {
          const node = createTileNode({ ...t, isNew: false, mergedFrom: false });
          el.tileLayer.appendChild(node); tileDomMap.set(t.id, node);
        }
      } else {
        for (const st of slidingOutTiles) {
          const node = tileDomMap.get(st.id);
          if (node) { node.remove(); tileDomMap.delete(st.id); }
        }
        for (const t of tiles) {
          if (t.mergedFrom) {
            const node = createTileNode(t);
            el.tileLayer.appendChild(node); tileDomMap.set(t.id, node);
            const center = cellCenterInFx(t.r, t.c);
            fx.triggerMergeFX(center.x, center.y, t.value, getMeta(t.value).color);
          }
        }
      }
      if (settings.fxEnabled && maxMerged >= 128) {
        el.boardFrame.classList.remove('shake'); void el.boardFrame.offsetWidth; el.boardFrame.classList.add('shake');
      }
      const spawned = spawnRandomTile();
      if (spawned) {
        const node = createTileNode(instant ? { ...spawned, isNew: false } : spawned);
        el.tileLayer.appendChild(node); tileDomMap.set(spawned.id, node);
      }
      updateHUD(gainedScore, merges.length);

      if (!won && maxTileValue() >= 2048) {
        won = true;
        stats.winsCount += 1;
        recordCurrentRun();
        audio.playVictory();
        duel.triggerSpecialClash(2);
        platform.happyTime();
        platform.gameplayStop();
        showOverlay('win');
      } else if (!hasMovesAvailable(tiles)) {
        gameOver = true;
        recordCurrentRun();
        audio.playGameOver();
        platform.gameplayStop();
        platform.track('game_over', { score, peak: maxTileValue(), moves });
        showOverlay('gameover');
      }
      saveStats();
      saveGameState();
    };

    pendingFinish = finishMove;
    pendingCleanup = setTimeout(() => finishMove(false), 115);
  }

  /* ---------------- Rendering ---------------- */
  function clearTileDom() { el.tileLayer.innerHTML = ''; tileDomMap.clear(); }
  function tileClassForValue(val) { return val <= 2048 ? `tile-${val}` : 'tile-super'; }
  function positionTileNode(node, r, c) {
    const { x, y } = cellToXY(r, c);
    node.style.setProperty('--tx', `${x}px`);
    node.style.setProperty('--ty', `${y}px`);
  }
  function createTileNode(tile) {
    const meta = getMeta(tile.value);
    const node = document.createElement('div');
    node.className = `tile ${tileClassForValue(tile.value)}`;
    if (tile.isNew) node.classList.add('tile-new');
    if (tile.mergedFrom) node.classList.add('tile-merged');
    node.dataset.id = String(tile.id);
    positionTileNode(node, tile.r, tile.c);
    const lenClass = tile.value >= 10000 ? 'len-5' : tile.value >= 1000 ? 'len-4' : tile.value >= 100 ? 'len-3' : '';
    node.innerHTML = `<div class="tile-inner">
      <span class="tile-watermark" aria-hidden="true">${meta.jp}</span>
      <span class="tile-kanji-top">${meta.jp}</span>
      <span class="tile-num ${lenClass}">${tile.value}</span>
      <span class="tile-rank">${meta.name}</span>
    </div>`;
    node.addEventListener('click', (e) => {
      if (targetingMode) {
        e.stopPropagation();
        applyTileTarget(tile.id);
      }
    });
    return node;
  }
  function renderAll(withAnim = false) {
    clearTileDom();
    for (const t of tiles) {
      const node = createTileNode(withAnim ? t : { ...t, isNew: false, mergedFrom: false });
      el.tileLayer.appendChild(node); tileDomMap.set(t.id, node);
    }
  }
  function repositionAll() {
    for (const t of tiles) { const node = tileDomMap.get(t.id); if (node) positionTileNode(node, t.r, t.c); }
  }
  function updateHUD(gainedScore, mergeCount) {
    el.score.textContent = score.toLocaleString();
    el.bestScore.textContent = (currentMode === 'daily' ? daily.todayBest : bestScore).toLocaleString();
    el.moveCount.textContent = moves.toLocaleString();
    const maxVal = maxTileValue();
    el.highestRank.textContent = getMeta(maxVal).name;
    const pct = Math.min(100, Math.max(6, (Math.log2(maxVal) / Math.log2(2048)) * 100));
    el.progressFill.style.width = `${pct}%`;
    el.progressLabel.textContent = maxVal >= 2048 ? `${maxVal} / 4096` : `${maxVal} / 2048`;
    if (gainedScore > 0) {
      el.scoreDelta.textContent = `+${gainedScore}`;
      el.scoreDelta.classList.remove('animate'); void el.scoreDelta.offsetWidth; el.scoreDelta.classList.add('animate');
    }
    if (mergeCount >= 2) { el.comboValue.textContent = `${mergeCount}×`; el.comboPill.classList.add('hot'); }
    else if (mergeCount === 1) { el.comboValue.textContent = '1×'; el.comboPill.classList.remove('hot'); }
    else { el.comboValue.textContent = '—'; el.comboPill.classList.remove('hot'); }
    el.undoCount.textContent = String(history.length);
    el.undoBtn.disabled = history.length === 0;
    updatePowerupUI();
  }
  function showOverlay(mode) {
    el.overlayScore.textContent = score.toLocaleString();
    el.overlayMax.textContent = String(maxTileValue());
    el.overlayMoves.textContent = moves.toLocaleString();
    if (mode === 'win') {
      el.overlayKanji.textContent = '鬼';
      el.overlayTitle.textContent = 'PHANTOM AWAKENS';
      el.overlaySub.textContent = 'You forged the mythical 2048 seal beneath the neon moon.';
      el.overlayContinueBtn.hidden = false;
      el.overlayReviveBtn.hidden = true;
      el.overlayUndoBtn.hidden = true;
    } else {
      el.overlayKanji.textContent = '終';
      el.overlayTitle.textContent = 'FALL OF THE BLADE';
      el.overlaySub.textContent = reviveUsed ? 'No strikes remain. Share your run or rise again.' : 'No strikes remain. Use Second Wind to slice 3 tiles!';
      el.overlayContinueBtn.hidden = true;
      el.overlayReviveBtn.hidden = reviveUsed;
      el.overlayUndoBtn.hidden = history.length === 0;
    }
    el.overlay.hidden = false;
  }
  function hideOverlay() { el.overlay.hidden = true; }

  /* ---------------- Event Listeners ---------------- */
  el.startContinueBtn.addEventListener('click', () => enterGame('continue'));
  el.startNewBtn.addEventListener('click', () => enterGame('new'));
  el.startDailyBtn.addEventListener('click', () => enterGame('daily'));
  el.startRecordsBtn.addEventListener('click', () => openModal('records-modal'));
  el.startRankingBtn.addEventListener('click', () => openModal('ranking-modal'));
  el.startSettingsBtn.addEventListener('click', () => openModal('settings-modal'));
  el.startOptionsBtn.addEventListener('click', () => openModal('options-modal'));

  el.startSoundBtn.addEventListener('click', () => {
    if (!audio.ctx || audio.ctx.state !== 'running') {
      settings.musicEnabled = true; audio.configure(settings); audio.unlock(); saveSettings();
    } else {
      settings.musicEnabled = audio.toggleMusic(); saveSettings();
    }
    updateAudioIndicators();
  });

  el.homeBtn.addEventListener('click', showStartScreen);
  el.menuBtn.addEventListener('click', showStartScreen);
  el.recordsBtn.addEventListener('click', () => openModal('records-modal'));
  el.rankingBtn.addEventListener('click', () => openModal('ranking-modal'));
  el.settingsBtn.addEventListener('click', () => openModal('settings-modal'));
  el.undoBtn.addEventListener('click', undoMove);
  el.newGameBtn.addEventListener('click', () => { audio.unlock(); startNewGame(currentMode === 'daily' ? 'daily' : settings.spawnMode); });

  el.pwrSliceBtn.addEventListener('click', activateSlice);
  el.pwrAscendBtn.addEventListener('click', activateAscend);
  el.pwrShareBtn.addEventListener('click', shareScoreCard);
  el.targetingCancelBtn.addEventListener('click', exitTargeting);

  el.musicBtn.addEventListener('click', () => {
    if (!audio.ctx || audio.ctx.state !== 'running') { settings.musicEnabled = true; audio.configure(settings); audio.unlock(); }
    else settings.musicEnabled = audio.toggleMusic();
    saveSettings(); applyAllSettings();
  });
  el.soundBtn.addEventListener('click', () => { settings.sfxEnabled = audio.toggleSfx(); saveSettings(); applyAllSettings(); });

  el.overlayContinueBtn.addEventListener('click', () => { keepPlaying = true; hideOverlay(); saveGameState(); platform.gameplayStart(); audio.playKoto(783.99, 0.2, 0.55); });
  el.overlayReviveBtn.addEventListener('click', triggerRevive);
  el.overlayUndoBtn.addEventListener('click', undoMove);
  el.overlayShareBtn.addEventListener('click', shareScoreCard);
  el.overlayRestartBtn.addEventListener('click', () => startNewGame(currentMode === 'daily' ? 'daily' : settings.spawnMode));
  el.overlayMenuBtn.addEventListener('click', showStartScreen);

  document.querySelectorAll('.modal-close').forEach((btn) => btn.addEventListener('click', closeAllModals));
  [el.recordsModal, el.rankingModal, el.settingsModal, el.optionsModal].forEach((b) => b.addEventListener('click', (e) => { if (e.target === b) closeAllModals(); }));

  el.musicTrackBtns.forEach((btn) => btn.addEventListener('click', () => { settings.musicTrack = btn.dataset.track; settings.musicEnabled = true; audio.configure(settings); audio.unlock(); saveSettings(); applyAllSettings(); }));
  el.setMusicToggle.addEventListener('click', () => { settings.musicEnabled = !settings.musicEnabled; if (settings.musicEnabled) audio.unlock(); audio.configure(settings); saveSettings(); applyAllSettings(); });
  el.setMusicVol.addEventListener('input', () => { settings.musicVolume = Number(el.setMusicVol.value) / 100; audio.configure(settings); saveSettings(); el.setMusicVolVal.textContent = `${el.setMusicVol.value}%`; });
  el.setSfxToggle.addEventListener('click', () => { settings.sfxEnabled = !settings.sfxEnabled; audio.configure(settings); saveSettings(); applyAllSettings(); });
  el.setSfxVol.addEventListener('input', () => { settings.sfxVolume = Number(el.setSfxVol.value) / 100; audio.configure(settings); saveSettings(); el.setSfxVolVal.textContent = `${el.setSfxVol.value}%`; });
  el.setDuelToggle.addEventListener('click', () => { settings.duelEnabled = !settings.duelEnabled; saveSettings(); applyAllSettings(); });
  el.duelIntensityBtns.forEach((btn) => btn.addEventListener('click', () => { settings.duelIntensity = btn.dataset.intensity; saveSettings(); applyAllSettings(); if (settings.duelEnabled) duel.triggerSpecialClash(1); }));
  el.setDuelSfxToggle.addEventListener('click', () => { settings.duelSfx = !settings.duelSfx; audio.configure(settings); saveSettings(); applyAllSettings(); });
  el.setFxToggle.addEventListener('click', () => { settings.fxEnabled = !settings.fxEnabled; saveSettings(); applyAllSettings(); });

  el.resetDataBtn.addEventListener('click', () => {
    if (!resetArmed) { resetArmed = true; el.resetDataBtn.classList.add('armed'); el.resetDataBtn.textContent = 'CLICK AGAIN TO CONFIRM RESET'; return; }
    records = []; stats = { ...DEFAULT_STATS, unlockedRanks: [2] }; daily = { ...DEFAULT_DAILY, lastDate: todayKey() };
    bestScore = 0; history = []; score = 0; moves = 0; tiles = [];
    [STORAGE_KEY, BEST_KEY, RECORDS_KEY, STATS_KEY, DAILY_KEY].forEach((k) => localStorage.removeItem(k));
    resetArmed = false; el.resetDataBtn.classList.remove('armed'); el.resetDataBtn.textContent = 'RECORDS CLEARED';
    refreshStartScreen();
    if (view === 'playing') startNewGame();
  });

  el.stanceCards.forEach((card) => card.addEventListener('click', () => {
    settings.stance = card.dataset.stance; saveSettings(); applyAllSettings();
    audio.playKoto(settings.stance === 'wind' ? 659.25 : settings.stance === 'sakura' ? 587.33 : 523.25, 0.18, 0.38);
  }));
  el.spawnModeBtns.forEach((btn) => btn.addEventListener('click', () => { settings.spawnMode = btn.dataset.mode; saveSettings(); applyAllSettings(); }));
  el.optionsPlayBtn.addEventListener('click', () => enterGame(tiles.length === 0 || gameOver ? 'new' : 'continue'));
  el.optionsToSettingsBtn.addEventListener('click', () => openModal('settings-modal'));

  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
    if (key === 'escape') {
      if (targetingMode) exitTargeting();
      else if (anyModalOpen()) closeAllModals();
      else if (view === 'playing') showStartScreen();
      return;
    }
    if (key === 'b') { settings.musicEnabled = audio.toggleMusic(); saveSettings(); applyAllSettings(); return; }
    if (key === 'm') { settings.sfxEnabled = audio.toggleSfx(); saveSettings(); applyAllSettings(); return; }
    if (key === 'enter' && view === 'menu' && !anyModalOpen()) { enterGame(tiles.length > 0 && moves > 0 && !gameOver ? 'continue' : 'new'); return; }
    if (view !== 'playing' || anyModalOpen()) return;
    if (key === 'z' || key === 'backspace') { e.preventDefault(); undoMove(); return; }
    if (key === 'r') { startNewGame(currentMode === 'daily' ? 'daily' : settings.spawnMode); return; }
    const map = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down' };
    if (map[key]) move(map[key]);
  });

  // Swipe gestures on board
  let pointerStart = null;
  el.board.addEventListener('pointerdown', (e) => { if (targetingMode || e.target.closest('button')) return; pointerStart = { x: e.clientX, y: e.clientY }; });
  el.board.addEventListener('pointerup', (e) => {
    if (!pointerStart) return;
    const dx = e.clientX - pointerStart.x, dy = e.clientY - pointerStart.y;
    pointerStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
    else move(dy > 0 ? 'down' : 'up');
  });
  el.board.addEventListener('pointercancel', () => { pointerStart = null; });

  window.addEventListener('resize', () => { if (view === 'playing') repositionAll(); fx.resize(); duel.resize(); });

  // Auto-pause audio when tab/app is minimized (Mandatory for Poki, CrazyGames & Play Store!)
  document.addEventListener('visibilitychange', () => {
    audio.setSystemPaused(document.hidden);
    updateAudioIndicators();
  });

  document.addEventListener('pointerdown', (e) => {
    if (e.target && e.target.closest('#start-sound-btn, #music-btn')) return;
    if (settings.musicEnabled && (!audio.ctx || audio.ctx.state !== 'running')) {
      audio.unlock();
      setTimeout(updateAudioIndicators, 80);
    }
  });

  // Register Service Worker for offline PWA / Play Store TWA (safe skip on file://)
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  /* ---------------- Boot ---------------- */
  platform.init().then(() => {
    el.platformEnvLabel.textContent = `Platform: ${platform.getEnvironmentLabel()}`;
  });
  loadGameState();
  applyAllSettings();
  showStartScreen();
})();
