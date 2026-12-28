/* =========================================================
   RONIN // 2048 — Live Background Samurai Duel Engine
   Articulated Canvas 2D duelists with flowing scarves,
   dash afterimages, glowing katana arcs, parries, hitstop,
   and spark explosions.
   ========================================================= */

(function (window) {
  'use strict';

  const STANCE_DUEL_COLORS = {
    crimson: {
      leftGlow: '#22d3ee',
      leftBlade: '#a5f3fc',
      leftScarf: '#38bdf8',
      rightGlow: '#ff2e55',
      rightBlade: '#ffb3c1',
      rightScarf: '#ff3b5c',
      clash: '#ffd166'
    },
    wind: {
      leftGlow: '#34d399',
      leftBlade: '#a7f3d0',
      leftScarf: '#34d399',
      rightGlow: '#22d3ee',
      rightBlade: '#e0f2fe',
      rightScarf: '#67e8f9',
      clash: '#e0f2fe'
    },
    sakura: {
      leftGlow: '#f9a8d4',
      leftBlade: '#ffe4f2',
      leftScarf: '#f472b6',
      rightGlow: '#a855f7',
      rightBlade: '#e9d5ff',
      rightScarf: '#c084fc',
      clash: '#fde68a'
    }
  };

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function createFighter(side, startX) {
    return {
      side, // -1 left (Ghost), +1 right (Rival)
      x: startX,
      y: 0, // offset above ground line (<= 0)
      vx: 0,
      vy: 0,
      facing: side === -1 ? 1 : -1,
      pose: 'guard', // 'guard' | 'crouch' | 'dash' | 'slash_high' | 'slash_low' | 'parry' | 'leap' | 'recover'
      poseTime: 0,
      swordAngle: side === -1 ? -0.55 : -2.55,
      targetSwordAngle: side === -1 ? -0.55 : -2.55,
      armRaise: 0,
      lean: 0.14,
      squash: 0,
      trail: [], // blade tip trail points
      afterimages: [],
      scarf: Array.from({ length: 10 }, () => ({ x: startX, y: 0 })),
      eyeFlash: 0
    };
  }

  class SamuraiDuel {
    constructor(canvas, callbacks = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.callbacks = callbacks; // { onClash, onSlash, onDash }

      this.stance = 'crimson';
      this.enabled = true;
      this.intensity = 'normal'; // 'normal' | 'intense'
      this.mode = 'menu'; // 'menu' (center stage wide!) | 'playing' (flanking edges + crossing behind board!)

      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.groundY = this.h * 0.84;

      this.left = createFighter(-1, this.w * 0.36);
      this.right = createFighter(1, this.w * 0.64);

      this.sparks = [];
      this.rings = [];
      this.slashArcs = [];
      this.afterglow = 0;
      this.hitstop = 0;
      this.beatPulse = 0;

      // Choreography state machine
      this.phase = 'standoff';
      this.phaseTimer = 1.2;
      this.comboCount = 0;
      this.maxCombo = 3;
      this.attacker = 'left';

      this.lastTime = 0;
      this.rafId = null;

      this.resize = this.resize.bind(this);
      this.loop = this.loop.bind(this);
      window.addEventListener('resize', this.resize);
      this.resize();
      this.resetPositions();
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame(this.loop);
    }

    setStance(stance) {
      if (STANCE_DUEL_COLORS[stance]) this.stance = stance;
    }

    setEnabled(val) {
      this.enabled = Boolean(val);
      if (!this.enabled) {
        this.ctx.clearRect(0, 0, this.w, this.h);
      }
    }

    setIntensity(level) {
      this.intensity = level === 'intense' ? 'intense' : 'normal';
    }

    setMode(mode) {
      this.mode = mode === 'playing' ? 'playing' : 'menu';
      this.updateGroundY();
    }

    updateGroundY() {
      if (this.mode === 'menu') {
        this.groundY = Math.min(this.h - 215, this.h * 0.69);
      } else {
        this.groundY = Math.min(this.h - 46, this.h * 0.855);
      }
    }

    pulseBeat(strength = 1) {
      this.beatPulse = Math.max(this.beatPulse, strength);
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.canvas.width = Math.floor(this.w * dpr);
      this.canvas.height = Math.floor(this.h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.updateGroundY();
      this.scale = clamp(Math.min(this.w / 1080, this.h / 720), 0.62, 1.24);
    }

    resetPositions() {
      const center = this.w * 0.5;
      const spread = Math.min(220, this.w * 0.24);
      this.left.x = center - spread;
      this.right.x = center + spread;
      this.left.y = 0;
      this.right.y = 0;
      this.left.scarf.forEach((p) => {
        p.x = this.left.x;
        p.y = this.groundY - 70 * this.scale;
      });
      this.right.scarf.forEach((p) => {
        p.x = this.right.x;
        p.y = this.groundY - 70 * this.scale;
      });
    }

    /** External trigger from 2048 big merges */
    triggerSpecialClash(power = 1) {
      if (!this.enabled) return;
      this.comboCount = 0;
      this.maxCombo = power >= 2 ? 4 : 2;
      this.phase = 'dash';
      this.phaseTimer = 0.28;
      this.left.eyeFlash = 1;
      this.right.eyeFlash = 1;
      this.left.pose = 'dash';
      this.right.pose = 'dash';
      this.left.targetSwordAngle = 0.2;
      this.right.targetSwordAngle = Math.PI - 0.2;
      if (this.callbacks.onDash) this.callbacks.onDash();
    }

    startExchange() {
      const center = this.w * 0.5;
      this.attacker = Math.random() < 0.5 ? 'left' : 'right';
      this.comboCount = 0;
      this.maxCombo = this.intensity === 'intense'
        ? 3 + Math.floor(Math.random() * 3)
        : 2 + Math.floor(Math.random() * 2);

      // Move toward dash start
      const span = Math.min(240, this.w * 0.26);
      this.targetLeftX = center - span;
      this.targetRightX = center + span;

      this.phase = 'crouch';
      this.phaseTimer = this.intensity === 'intense' ? 0.34 : 0.58;
      this.left.pose = 'crouch';
      this.right.pose = 'crouch';
      this.left.eyeFlash = 0.85;
      this.right.eyeFlash = 0.85;
    }

    spawnClashFX(x, y, big = false) {
      const pal = STANCE_DUEL_COLORS[this.stance];
      const count = big ? 34 : 22;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const speed = (big ? 190 : 120) + Math.random() * (big ? 360 : 250);
        this.sparks.push({
          x,
          y,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 60,
          len: 8 + Math.random() * 14,
          color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? pal.clash : Math.random() < 0.5 ? pal.leftGlow : pal.rightGlow,
          life: 0,
          maxLife: 0.28 + Math.random() * 0.34
        });
      }

      this.rings.push({
        x,
        y,
        r: 10,
        maxR: (big ? 130 : 88) * this.scale,
        color: big ? pal.clash : '#ffffff',
        life: 0,
        maxLife: big ? 0.42 : 0.3
      });

      this.rings.push({
        x,
        y,
        r: 4,
        maxR: (big ? 78 : 48) * this.scale,
        color: pal.rightGlow,
        life: 0,
        maxLife: 0.26
      });

      this.afterglow = big ? 0.95 : 0.65;
      this.hitstop = big ? 0.075 : 0.045;

      if (this.callbacks.onClash) this.callbacks.onClash(big);
    }

    spawnSlashArc(f, isHigh) {
      const pal = STANCE_DUEL_COLORS[this.stance];
      const s = this.scale;
      const color = f.side === -1 ? pal.leftGlow : pal.rightGlow;
      const blade = f.side === -1 ? pal.leftBlade : pal.rightBlade;
      const originX = f.x + f.facing * 18 * s;
      const originY = this.groundY + f.y - 68 * s;

      this.slashArcs.push({
        x: originX,
        y: originY,
        r: 68 * s,
        start: f.facing === 1 ? (isHigh ? -2.1 : 1.0) : (isHigh ? -1.0 : -4.2),
        end: f.facing === 1 ? (isHigh ? 0.65 : -1.5) : (isHigh ? -3.8 : -1.6),
        color,
        blade,
        life: 0,
        maxLife: 0.24
      });

      if (this.callbacks.onSlash) this.callbacks.onSlash(isHigh);
    }

    updateChoreography(dt) {
      const center = this.w * 0.5;
      const speedMult = this.intensity === 'intense' ? 1.38 : 1.0;
      const s = this.scale;

      this.phaseTimer -= dt * speedMult;

      const flankSpread = this.mode === 'menu'
        ? Math.min(200, this.w * 0.22)
        : Math.min(this.w * 0.36, 360);

      if (this.phase === 'standoff') {
        // Gentle breathing standoff facing each other
        const sway = Math.sin(performance.now() * 0.0018) * 14 * s;
        this.left.x = lerp(this.left.x, center - flankSpread + sway, dt * 3);
        this.right.x = lerp(this.right.x, center + flankSpread - sway, dt * 3);
        this.left.y = lerp(this.left.y, 0, dt * 8);
        this.right.y = lerp(this.right.y, 0, dt * 8);
        this.left.facing = 1;
        this.right.facing = -1;
        this.left.pose = 'guard';
        this.right.pose = 'guard';
        this.left.lean = lerp(this.left.lean, 0.16, dt * 6);
        this.right.lean = lerp(this.right.lean, 0.16, dt * 6);
        this.left.targetSwordAngle = -0.62 + Math.sin(performance.now() * 0.003) * 0.08;
        this.right.targetSwordAngle = -Math.PI + 0.62 - Math.sin(performance.now() * 0.003 + 1) * 0.08;

        if (this.phaseTimer <= 0) {
          this.startExchange();
        }
      } else if (this.phase === 'crouch') {
        // Dramatic iaijutsu charge-up crouch
        this.left.lean = lerp(this.left.lean, 0.42, dt * 10);
        this.right.lean = lerp(this.right.lean, 0.42, dt * 10);
        this.left.squash = lerp(this.left.squash, 12, dt * 10);
        this.right.squash = lerp(this.right.squash, 12, dt * 10);
        this.left.targetSwordAngle = 0.25;
        this.right.targetSwordAngle = Math.PI - 0.25;
        if (this.phaseTimer <= 0) {
          this.phase = 'dash';
          this.phaseTimer = 0.3;
          this.left.pose = 'dash';
          this.right.pose = 'dash';
          if (this.callbacks.onDash) this.callbacks.onDash();
        }
      } else if (this.phase === 'dash') {
        // High-speed dash into melee clash!
        const clashDist = 44 * s;
        this.left.x = lerp(this.left.x, center - clashDist, dt * 11 * speedMult);
        this.right.x = lerp(this.right.x, center + clashDist, dt * 11 * speedMult);
        this.left.squash = lerp(this.left.squash, 6, dt * 10);
        this.right.squash = lerp(this.right.squash, 6, dt * 10);
        this.left.lean = 0.55;
        this.right.lean = 0.55;

        // Leave neon afterimages
        if (Math.random() < 0.72) {
          this.pushAfterimage(this.left);
          this.pushAfterimage(this.right);
        }

        if (Math.abs(this.right.x - this.left.x) < 104 * s || this.phaseTimer <= 0) {
          this.phase = 'clash';
          this.phaseTimer = 0.28;
          this.comboCount += 1;
          const isHigh = this.comboCount % 2 === 1;
          this.spawnSlashArc(this.left, isHigh);
          this.spawnSlashArc(this.right, !isHigh);
          this.spawnClashFX(center, this.groundY - 72 * s, this.comboCount === this.maxCombo);

          this.left.targetSwordAngle = isHigh ? -1.15 : 0.4;
          this.right.targetSwordAngle = isHigh ? -Math.PI + 1.15 : Math.PI - 0.4;
          this.left.armRaise = isHigh ? -18 : 6;
          this.right.armRaise = isHigh ? -18 : 6;
        }
      } else if (this.phase === 'clash') {
        // Recoil bounce slightly apart during exchange
        const push = 58 * s;
        this.left.x = lerp(this.left.x, center - push, dt * 10);
        this.right.x = lerp(this.right.x, center + push, dt * 10);
        this.left.lean = lerp(this.left.lean, -0.1, dt * 8);
        this.right.lean = lerp(this.right.lean, -0.1, dt * 8);

        if (this.phaseTimer <= 0) {
          if (this.comboCount < this.maxCombo) {
            // Instant follow-up rapid flurry clash!
            this.phase = 'dash';
            this.phaseTimer = 0.2;
            this.attacker = this.attacker === 'left' ? 'right' : 'left';
            const high = this.comboCount % 2 === 0;
            this.left.targetSwordAngle = high ? -2.2 : 0.9;
            this.right.targetSwordAngle = high ? -0.9 : 2.2;
          } else {
            // Dramatic cinematic leap back & reset
            this.phase = 'leap';
            this.phaseTimer = 0.62;
            this.left.vy = -420 * s;
            this.right.vy = -420 * s;
            this.left.vx = -310 * s;
            this.right.vx = 310 * s;
            this.left.eyeFlash = 0.6;
            this.right.eyeFlash = 0.6;
            // Final cross-slash burst
            this.spawnSlashArc(this.left, true);
            this.spawnSlashArc(this.right, true);
          }
        }
      } else if (this.phase === 'leap') {
        this.left.vy += 1280 * s * dt;
        this.right.vy += 1280 * s * dt;
        this.left.y = Math.min(0, this.left.y + this.left.vy * dt);
        this.right.y = Math.min(0, this.right.y + this.right.vy * dt);
        this.left.x = clamp(this.left.x + this.left.vx * dt, 70, center - 120 * s);
        this.right.x = clamp(this.right.x + this.right.vx * dt, center + 120 * s, this.w - 70);
        this.left.lean = lerp(this.left.lean, -0.35, dt * 8);
        this.right.lean = lerp(this.right.lean, -0.35, dt * 8);
        this.left.squash = lerp(this.left.squash, 0, dt * 8);
        this.right.squash = lerp(this.right.squash, 0, dt * 8);

        if (Math.random() < 0.45) {
          this.pushAfterimage(this.left);
          this.pushAfterimage(this.right);
        }

        if (this.phaseTimer <= 0 && this.left.y === 0) {
          this.left.vy = 0;
          this.right.vy = 0;
          this.left.vx = 0;
          this.right.vx = 0;
          this.phase = 'standoff';
          this.phaseTimer = this.intensity === 'intense' ? 0.55 : 1.6 + Math.random() * 1.1;
        }
      }
    }

    pushAfterimage(f) {
      f.afterimages.push({
        x: f.x,
        y: f.y,
        lean: f.lean,
        squash: f.squash,
        swordAngle: f.swordAngle,
        facing: f.facing,
        life: 0,
        maxLife: 0.24
      });
      if (f.afterimages.length > 7) f.afterimages.shift();
    }

    updateFighterPhysics(f, dt, now) {
      f.swordAngle = lerp(f.swordAngle, f.targetSwordAngle, dt * 16);
      f.armRaise = lerp(f.armRaise, 0, dt * 9);
      f.eyeFlash = Math.max(0, f.eyeFlash - dt * 1.6);

      if (this.phase !== 'crouch' && this.phase !== 'dash') {
        f.squash = lerp(f.squash, Math.sin(now * 0.004 + (f.side === -1 ? 0 : 1.5)) * 2.5, dt * 6);
      }

      // Update flowing cloth scarf
      const s = this.scale;
      const anchorX = f.x - f.facing * 8 * s;
      const anchorY = this.groundY + f.y - (78 - f.squash) * s;
      f.scarf[0].x = anchorX;
      f.scarf[0].y = anchorY;
      const windX = -f.facing * 52 + Math.sin(now * 0.0055 + f.side) * 24;
      for (let i = 1; i < f.scarf.length; i++) {
        const prev = f.scarf[i - 1];
        const curr = f.scarf[i];
        const targetX = prev.x + windX * 0.22 * s;
        const targetY = prev.y + (Math.sin(now * 0.011 + i * 0.75 + f.side) * 5.5 + 1.8) * s;
        curr.x = lerp(curr.x, targetX, dt * 14);
        curr.y = lerp(curr.y, targetY, dt * 14);
      }

      // Update afterimages
      for (let i = f.afterimages.length - 1; i >= 0; i--) {
        f.afterimages[i].life += dt;
        if (f.afterimages[i].life >= f.afterimages[i].maxLife) f.afterimages.splice(i, 1);
      }
    }

    updateFX(dt) {
      this.afterglow = Math.max(0, this.afterglow - dt * 3.2);
      this.beatPulse = Math.max(0, this.beatPulse - dt * 4.2);

      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const sp = this.sparks[i];
        sp.life += dt;
        sp.vy += 420 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        if (sp.life >= sp.maxLife) this.sparks.splice(i, 1);
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life += dt;
        const p = r.life / r.maxLife;
        r.r = 8 + (r.maxR - 8) * (1 - Math.pow(1 - p, 3));
        if (r.life >= r.maxLife) this.rings.splice(i, 1);
      }

      for (let i = this.slashArcs.length - 1; i >= 0; i--) {
        this.slashArcs[i].life += dt;
        if (this.slashArcs[i].life >= this.slashArcs[i].maxLife) this.slashArcs.splice(i, 1);
      }
    }

    drawFighter(f, alpha = 1, isGhost = false) {
      const ctx = this.ctx;
      const pal = STANCE_DUEL_COLORS[this.stance];
      const glow = f.side === -1 ? pal.leftGlow : pal.rightGlow;
      const blade = f.side === -1 ? pal.leftBlade : pal.rightBlade;
      const scarfColor = f.side === -1 ? pal.leftScarf : pal.rightScarf;
      const s = this.scale;

      const fx = f.x;
      const fy = this.groundY + f.y;
      const dir = f.facing;
      const sq = f.squash * s;

      // Flowing neon scarf (skip for afterimages)
      if (!isGhost) {
        ctx.save();
        ctx.globalAlpha = 0.85 * alpha;
        ctx.strokeStyle = scarfColor;
        ctx.shadowColor = glow;
        ctx.shadowBlur = 12;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < f.scarf.length; i++) {
          const p0 = f.scarf[i - 1];
          const p1 = f.scarf[i];
          ctx.lineWidth = (1 - i / f.scarf.length) * 9 * s + 1.5;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(fx, fy);

      const hipY = -44 * s + sq * 0.65;
      const shoulderX = dir * (f.lean * 30) * s;
      const shoulderY = -82 * s + sq;

      const bodyColor = isGhost ? glow : '#070611';
      ctx.strokeStyle = isGhost ? glow : bodyColor;
      ctx.fillStyle = isGhost ? glow : bodyColor;
      ctx.shadowColor = glow;
      ctx.shadowBlur = isGhost ? 12 : 18;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Legs (wide samurai hakama stance)
      const backFootX = -dir * (26 + f.lean * 20) * s;
      const frontFootX = dir * (28 + f.lean * 18) * s;
      ctx.lineWidth = 11 * s;
      ctx.beginPath();
      ctx.moveTo(0, hipY);
      ctx.lineTo(-dir * 14 * s, hipY * 0.48);
      ctx.lineTo(backFootX, 0);
      ctx.moveTo(0, hipY);
      ctx.lineTo(dir * 18 * s, hipY * 0.48);
      ctx.lineTo(frontFootX, 0);
      ctx.stroke();

      // Hakama flared skirt silhouette
      ctx.beginPath();
      ctx.moveTo(-dir * 14 * s, hipY + 4 * s);
      ctx.lineTo(dir * 14 * s, hipY + 4 * s);
      ctx.lineTo(frontFootX - dir * 4 * s, -12 * s);
      ctx.lineTo(0, -16 * s);
      ctx.lineTo(backFootX + dir * 4 * s, -12 * s);
      ctx.closePath();
      ctx.fill();

      // Torso / Haori armor
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = glow;
      ctx.beginPath();
      ctx.moveTo(-dir * 12 * s, hipY + 4 * s);
      ctx.lineTo(dir * 12 * s, hipY + 4 * s);
      ctx.lineTo(shoulderX + dir * 16 * s, shoulderY + 4 * s);
      ctx.lineTo(shoulderX - dir * 15 * s, shoulderY + 4 * s);
      ctx.closePath();
      ctx.fill();
      if (!isGhost) ctx.stroke();

      // Head + Iconic Hat / Kabuto Helmet
      const headX = shoulderX + dir * 4 * s;
      const headY = shoulderY - 14 * s;
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.arc(headX, headY, 9.5 * s, 0, Math.PI * 2);
      ctx.fill();

      if (f.side === -1) {
        // Left Fighter: The Ghost — Wide Straw Kasa Hat
        ctx.fillStyle = bodyColor;
        ctx.strokeStyle = glow;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(headX - 30 * s, headY - 2 * s);
        ctx.quadraticCurveTo(headX, headY - 26 * s, headX + 30 * s, headY - 2 * s);
        ctx.lineTo(headX + 18 * s, headY + 1 * s);
        ctx.lineTo(headX - 18 * s, headY + 1 * s);
        ctx.closePath();
        ctx.fill();
        if (!isGhost) ctx.stroke();
      } else {
        // Right Fighter: Crimson Rival — Horned Kabuto Helmet
        ctx.fillStyle = bodyColor;
        ctx.strokeStyle = glow;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(headX, headY - 2 * s, 12.5 * s, Math.PI, 0);
        ctx.lineTo(headX + 16 * s, headY + 6 * s);
        ctx.lineTo(headX - 16 * s, headY + 6 * s);
        ctx.closePath();
        ctx.fill();
        if (!isGhost) ctx.stroke();

        // Crescent Horns (Maedate)
        ctx.strokeStyle = pal.clash;
        ctx.shadowColor = pal.clash;
        ctx.lineWidth = 2.6 * s;
        ctx.beginPath();
        ctx.moveTo(headX, headY - 10 * s);
        ctx.quadraticCurveTo(headX - dir * 16 * s, headY - 30 * s, headX - dir * 22 * s, headY - 38 * s);
        ctx.moveTo(headX, headY - 10 * s);
        ctx.quadraticCurveTo(headX + dir * 12 * s, headY - 26 * s, headX + dir * 18 * s, headY - 34 * s);
        ctx.stroke();
      }

      // Glowing Eye Slit
      if (!isGhost) {
        ctx.fillStyle = f.side === -1 ? pal.leftBlade : pal.clash;
        ctx.shadowColor = glow;
        ctx.shadowBlur = 10 + f.eyeFlash * 14;
        ctx.beginPath();
        ctx.ellipse(headX + dir * 5.5 * s, headY, (3 + f.eyeFlash * 2.5) * s, 1.8 * s, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Arms + Katana
      const handX = shoulderX + dir * 20 * s;
      const handY = shoulderY + (14 + f.armRaise) * s;

      ctx.strokeStyle = isGhost ? glow : bodyColor;
      ctx.lineWidth = 7 * s;
      ctx.beginPath();
      ctx.moveTo(shoulderX, shoulderY + 6 * s);
      ctx.lineTo(handX, handY);
      ctx.stroke();

      // Glowing Katana Blade
      const bladeLen = 92 * s;
      const tipX = handX + Math.cos(f.swordAngle) * bladeLen;
      const tipY = handY + Math.sin(f.swordAngle) * bladeLen;

      // Blade outer neon glow
      ctx.strokeStyle = glow;
      ctx.shadowColor = glow;
      ctx.shadowBlur = isGhost ? 10 : 20;
      ctx.lineWidth = isGhost ? 3.5 * s : 5.2 * s;
      ctx.beginPath();
      ctx.moveTo(handX, handY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      // Blade hot white core
      if (!isGhost) {
        ctx.strokeStyle = blade;
        ctx.lineWidth = 2 * s;
        ctx.beginPath();
        ctx.moveTo(handX, handY);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();

        // Tsuba (hand guard)
        const perpX = -Math.sin(f.swordAngle) * 7 * s;
        const perpY = Math.cos(f.swordAngle) * 7 * s;
        ctx.strokeStyle = pal.clash;
        ctx.lineWidth = 3 * s;
        ctx.beginPath();
        ctx.moveTo(handX - perpX, handY - perpY);
        ctx.lineTo(handX + perpX, handY + perpY);
        ctx.stroke();
      }

      ctx.restore();
    }

    draw() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.w, this.h);
      if (!this.enabled) return;

      const pal = STANCE_DUEL_COLORS[this.stance];
      const alphaBase = this.mode === 'menu' ? 0.98 : 0.72;

      // Subtle neon dueling ground line on the start screen
      if (this.mode === 'menu') {
        ctx.save();
        const lineW = Math.min(this.w * 0.68, 760);
        const lineGrad = ctx.createLinearGradient(
          this.w * 0.5 - lineW * 0.5, this.groundY,
          this.w * 0.5 + lineW * 0.5, this.groundY
        );
        lineGrad.addColorStop(0, 'transparent');
        lineGrad.addColorStop(0.25, pal.leftGlow);
        lineGrad.addColorStop(0.5, pal.clash);
        lineGrad.addColorStop(0.75, pal.rightGlow);
        lineGrad.addColorStop(1, 'transparent');
        ctx.strokeStyle = lineGrad;
        ctx.globalAlpha = 0.5 + this.beatPulse * 0.3;
        ctx.lineWidth = 2;
        ctx.shadowColor = pal.rightGlow;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(this.w * 0.5 - lineW * 0.5, this.groundY + 1);
        ctx.lineTo(this.w * 0.5 + lineW * 0.5, this.groundY + 1);
        ctx.stroke();
        ctx.restore();
      }

      // Brief clash flash illumination over center moon area
      if (this.afterglow > 0.02) {
        ctx.save();
        const grad = ctx.createRadialGradient(
          this.w * 0.5, this.groundY - 72 * this.scale, 10,
          this.w * 0.5, this.groundY - 72 * this.scale, 280 * this.scale
        );
        grad.addColorStop(0, `rgba(255, 245, 210, ${(this.afterglow * 0.28).toFixed(3)})`);
        grad.addColorStop(0.5, `rgba(255, 60, 100, ${(this.afterglow * 0.1).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.w, this.h);
        ctx.restore();
      }

      // Draw soft neon ground reflection under fighters
      ctx.save();
      ctx.globalAlpha = 0.25 * alphaBase + this.beatPulse * 0.12;
      const gL = ctx.createRadialGradient(this.left.x, this.groundY, 4, this.left.x, this.groundY, 85 * this.scale);
      gL.addColorStop(0, pal.leftGlow);
      gL.addColorStop(1, 'transparent');
      ctx.fillStyle = gL;
      ctx.beginPath();
      ctx.ellipse(this.left.x, this.groundY, 85 * this.scale, 14 * this.scale, 0, 0, Math.PI * 2);
      ctx.fill();

      const gR = ctx.createRadialGradient(this.right.x, this.groundY, 4, this.right.x, this.groundY, 85 * this.scale);
      gR.addColorStop(0, pal.rightGlow);
      gR.addColorStop(1, 'transparent');
      ctx.fillStyle = gR;
      ctx.beginPath();
      ctx.ellipse(this.right.x, this.groundY, 85 * this.scale, 14 * this.scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Dash afterimages
      for (const img of this.left.afterimages) {
        const a = (1 - img.life / img.maxLife) * 0.34 * alphaBase;
        this.drawFighter({ ...this.left, ...img }, a, true);
      }
      for (const img of this.right.afterimages) {
        const a = (1 - img.life / img.maxLife) * 0.34 * alphaBase;
        this.drawFighter({ ...this.right, ...img }, a, true);
      }

      // Main samurais
      this.drawFighter(this.left, alphaBase, false);
      this.drawFighter(this.right, alphaBase, false);

      // Sweeping katana slash arcs
      for (const arc of this.slashArcs) {
        const p = arc.life / arc.maxLife;
        const alpha = Math.max(0, 1 - p) * alphaBase;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = arc.color;
        ctx.shadowColor = arc.color;
        ctx.shadowBlur = 22;
        ctx.lineWidth = (18 * (1 - p) + 3) * this.scale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(arc.x, arc.y, arc.r, arc.start, arc.end, arc.end < arc.start);
        ctx.stroke();

        ctx.strokeStyle = arc.blade;
        ctx.lineWidth = (6 * (1 - p) + 1) * this.scale;
        ctx.beginPath();
        ctx.arc(arc.x, arc.y, arc.r, arc.start, arc.end, arc.end < arc.start);
        ctx.stroke();
        ctx.restore();
      }

      // Clash shockwave rings
      for (const r of this.rings) {
        const alpha = Math.max(0, 1 - r.life / r.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha * 0.9;
        ctx.strokeStyle = r.color;
        ctx.shadowColor = r.color;
        ctx.shadowBlur = 18;
        ctx.lineWidth = (3.5 * alpha + 0.5) * this.scale;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Metallic parry sparks
      for (const sp of this.sparks) {
        const alpha = Math.max(0, 1 - sp.life / sp.maxLife);
        const speed = Math.hypot(sp.vx, sp.vy) || 1;
        const dx = (sp.vx / speed) * sp.len * alpha;
        const dy = (sp.vy / speed) * sp.len * alpha;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = sp.color;
        ctx.shadowColor = sp.color;
        ctx.shadowBlur = 12;
        ctx.lineWidth = 2.4 * alpha + 0.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y);
        ctx.lineTo(sp.x - dx, sp.y - dy);
        ctx.stroke();
        ctx.restore();
      }
    }

    loop(now) {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      if (this.enabled) {
        if (this.hitstop > 0) {
          this.hitstop -= rawDt;
          this.updateFX(rawDt * 0.35);
        } else {
          this.updateChoreography(rawDt);
          this.updateFighterPhysics(this.left, rawDt, now);
          this.updateFighterPhysics(this.right, rawDt, now);
          this.updateFX(rawDt);
        }
        this.draw();
      }

      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  window.SamuraiDuel = SamuraiDuel;
})(window);
