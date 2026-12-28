/* =========================================================
   RONIN // 2048 — Canvas Atmosphere & Combat FX Engine
   - Background: drifting neon sakura petals, embers, fireflies
     & interactive Guiding Wind wisps following player swipes
   - Foreground board overlay: katana slash arcs, shockwaves,
     neon merge sparks, and floating score popups
   ========================================================= */

(function (window) {
  'use strict';

  const STANCE_PALETTES = {
    crimson: {
      petals: ['#ff7597', '#ff2e55', '#ffd166', '#ffb3c6'],
      wind: 'rgba(255, 225, 232, 0.42)',
      ember: '#ff7b54'
    },
    wind: {
      petals: ['#67e8f9', '#34d399', '#e0f2fe', '#a5f3fc'],
      wind: 'rgba(210, 250, 255, 0.5)',
      ember: '#34d399'
    },
    sakura: {
      petals: ['#f9a8d4', '#f43f9e', '#c084fc', '#fde2f3'],
      wind: 'rgba(255, 220, 248, 0.45)',
      ember: '#c084fc'
    }
  };

  class AtmosphereFX {
    constructor(bgCanvas, fxCanvas) {
      this.bgCanvas = bgCanvas;
      this.bgCtx = bgCanvas.getContext('2d');
      this.fxCanvas = fxCanvas;
      this.fxCtx = fxCanvas.getContext('2d');

      this.stance = 'crimson';
      this.sparksEnabled = true;
      this.petals = [];
      this.embers = [];
      this.winds = [];

      // Board FX
      this.sparks = [];
      this.slashes = [];
      this.rings = [];
      this.popups = [];

      this.windBoostX = 0;
      this.windBoostY = 0;

      this.lastTime = 0;
      this.rafId = null;

      this.resize = this.resize.bind(this);
      this.loop = this.loop.bind(this);

      window.addEventListener('resize', this.resize);
      this.resize();
      this.seedParticles();
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame(this.loop);
    }

    setStance(stance) {
      if (STANCE_PALETTES[stance]) {
        this.stance = stance;
        // Tint existing petals gradually
        const pal = STANCE_PALETTES[stance].petals;
        for (const p of this.petals) {
          p.color = pal[Math.floor(Math.random() * pal.length)];
        }
      }
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.bgW = w;
      this.bgH = h;
      this.bgCanvas.width = Math.floor(w * dpr);
      this.bgCanvas.height = Math.floor(h * dpr);
      this.bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const rect = this.fxCanvas.getBoundingClientRect();
      this.fxW = Math.max(1, rect.width);
      this.fxH = Math.max(1, rect.height);
      this.fxCanvas.width = Math.floor(this.fxW * dpr);
      this.fxCanvas.height = Math.floor(this.fxH * dpr);
      this.fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    seedParticles() {
      const pal = STANCE_PALETTES[this.stance].petals;
      const petalCount = this.bgW < 640 ? 22 : 38;
      this.petals = [];
      for (let i = 0; i < petalCount; i++) {
        this.petals.push(this.createPetal(true, pal));
      }

      this.embers = [];
      for (let i = 0; i < 20; i++) {
        this.embers.push({
          x: Math.random() * this.bgW,
          y: Math.random() * this.bgH,
          r: 1.2 + Math.random() * 2.2,
          vy: -(14 + Math.random() * 28),
          vx: (Math.random() - 0.5) * 18,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.25 + Math.random() * 0.55
        });
      }
    }

    createPetal(randomY, pal) {
      return {
        x: Math.random() * (this.bgW + 120) - 60,
        y: randomY ? Math.random() * this.bgH : -20 - Math.random() * 40,
        size: 4.5 + Math.random() * 6,
        vx: 16 + Math.random() * 26,
        vy: 22 + Math.random() * 34,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 2.4,
        sway: Math.random() * Math.PI * 2,
        alpha: 0.35 + Math.random() * 0.5,
        color: pal[Math.floor(Math.random() * pal.length)]
      };
    }

    /** Spawn Guiding Wind streaks in direction of player swipe */
    triggerGuidingWind(dir) {
      const vec = {
        left: { x: -1, y: 0 },
        right: { x: 1, y: 0 },
        up: { x: 0, y: -1 },
        down: { x: 0, y: 1 }
      }[dir];
      if (!vec) return;

      this.windBoostX = vec.x * 160;
      this.windBoostY = vec.y * 110;

      const count = 4;
      for (let i = 0; i < count; i++) {
        const vertical = vec.y !== 0;
        this.winds.push({
          x: vertical ? Math.random() * this.bgW : vec.x > 0 ? -120 : this.bgW + 120,
          y: vertical ? (vec.y > 0 ? -120 : this.bgH + 120) : Math.random() * this.bgH,
          dx: vec.x,
          dy: vec.y,
          speed: 900 + Math.random() * 480,
          len: 110 + Math.random() * 140,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.25,
          thickness: 1.2 + Math.random() * 1.4
        });
      }
    }

    setSparksEnabled(enabled) {
      this.sparksEnabled = Boolean(enabled);
    }

    /** Dramatic katana slice slash across a removed tile */
    triggerSliceFX(x, y, color = '#ff2e55') {
      this.resizeIfNeeded();
      this.slashes.push({
        x, y, angle: -Math.PI / 4, len: 132, color: '#ffffff', glow: color, life: 0, maxLife: 0.34
      });
      this.slashes.push({
        x, y, angle: -Math.PI / 4 + 0.08, len: 112, color, glow: '#ffd166', life: 0, maxLife: 0.28
      });
      this.rings.push({ x, y, r: 8, maxR: 78, color, life: 0, maxLife: 0.36 });
      const count = this.sparksEnabled ? 22 : 0;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const speed = 90 + Math.random() * 190;
        this.sparks.push({
          x, y,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          size: 2.4 + Math.random() * 2.2,
          color: i % 2 === 0 ? '#ffffff' : color,
          life: 0,
          maxLife: 0.38 + Math.random() * 0.2
        });
      }
    }

    /** Spawn sparks, shockwave, katana slash, and score popup on a tile merge */
    triggerMergeFX(x, y, value, color) {
      this.resizeIfNeeded();
      const big = value >= 128;
      const mythic = value >= 1024;
      const sparkCount = !this.sparksEnabled ? 0 : mythic ? 24 : big ? 16 : 9;

      for (let i = 0; i < sparkCount; i++) {
        const angle = (Math.PI * 2 * i) / sparkCount + (Math.random() - 0.5) * 0.5;
        const speed = (big ? 90 : 55) + Math.random() * (mythic ? 150 : 90);
        this.sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: (big ? 2.6 : 1.8) + Math.random() * 2.2,
          color: i % 3 === 0 ? '#ffffff' : color,
          life: 0,
          maxLife: 0.34 + Math.random() * 0.24
        });
      }

      // Expanding neon ring
      this.rings.push({
        x,
        y,
        r: 14,
        maxR: mythic ? 92 : big ? 68 : 48,
        color,
        life: 0,
        maxLife: mythic ? 0.48 : 0.34
      });

      // Katana slash line on notable merges (32+)
      if (value >= 32) {
        const angle = -Math.PI / 4 + (Math.random() - 0.5) * 0.5;
        this.slashes.push({
          x,
          y,
          angle,
          len: mythic ? 130 : big ? 96 : 68,
          color: mythic ? '#ffd166' : '#ffffff',
          glow: color,
          life: 0,
          maxLife: 0.26
        });
      }

      // Floating score popup
      this.popups.push({
        x,
        y: y - 8,
        text: `+${value}`,
        color: mythic ? '#ffd166' : '#ffffff',
        glow: color,
        life: 0,
        maxLife: 0.65,
        size: big ? 17 : 13
      });
    }

    resizeIfNeeded() {
      const rect = this.fxCanvas.getBoundingClientRect();
      if (Math.abs(rect.width - this.fxW) > 2 || Math.abs(rect.height - this.fxH) > 2) {
        this.resize();
      }
    }

    loop(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      this.updateBg(dt, now);
      this.drawBg();

      this.updateFx(dt);
      this.drawFx();

      this.rafId = requestAnimationFrame(this.loop);
    }

    updateBg(dt, now) {
      const pal = STANCE_PALETTES[this.stance].petals;
      this.windBoostX *= Math.pow(0.08, dt);
      this.windBoostY *= Math.pow(0.08, dt);

      for (const p of this.petals) {
        p.sway += dt * 1.8;
        p.x += (p.vx + Math.sin(p.sway) * 16 + this.windBoostX) * dt;
        p.y += (p.vy + Math.cos(p.sway * 0.7) * 8 + this.windBoostY) * dt;
        p.rot += p.vrot * dt;

        if (p.y > this.bgH + 28 || p.x > this.bgW + 70 || p.x < -70) {
          Object.assign(p, this.createPetal(false, pal));
        }
      }

      for (const e of this.embers) {
        e.phase += dt * 2.5;
        e.x += (e.vx + Math.sin(e.phase) * 12 + this.windBoostX * 0.45) * dt;
        e.y += e.vy * dt;
        if (e.y < -12) {
          e.y = this.bgH + 12;
          e.x = Math.random() * this.bgW;
        }
        if (e.x < -12) e.x = this.bgW + 12;
        if (e.x > this.bgW + 12) e.x = -12;
      }

      for (let i = this.winds.length - 1; i >= 0; i--) {
        const w = this.winds[i];
        w.life += dt;
        w.x += w.dx * w.speed * dt;
        w.y += w.dy * w.speed * dt;
        if (w.life >= w.maxLife) this.winds.splice(i, 1);
      }
      this._t = now * 0.001;
    }

    drawBg() {
      const ctx = this.bgCtx;
      ctx.clearRect(0, 0, this.bgW, this.bgH);
      const pal = STANCE_PALETTES[this.stance];

      // Guiding Wind Streaks
      ctx.save();
      ctx.lineCap = 'round';
      for (const w of this.winds) {
        const p = w.life / w.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.7;
        const tailX = w.x - w.dx * w.len;
        const tailY = w.y - w.dy * w.len;
        const grad = ctx.createLinearGradient(tailX, tailY, w.x, w.y);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.7, pal.wind);
        grad.addColorStop(1, `rgba(255,255,255,${alpha.toFixed(2)})`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = w.thickness;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(w.x, w.y);
        ctx.stroke();
      }
      ctx.restore();

      // Rising Embers / Fireflies
      ctx.save();
      for (const e of this.embers) {
        const flicker = 0.65 + 0.35 * Math.sin(e.phase * 2.2);
        ctx.globalAlpha = e.alpha * flicker;
        ctx.fillStyle = pal.ember;
        ctx.shadowColor = pal.ember;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Drifting Neon Sakura Petals
      ctx.save();
      for (const p of this.petals) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.quadraticCurveTo(p.size * 0.8, -p.size * 0.25, p.size * 0.35, p.size * 0.8);
        ctx.lineTo(0, p.size * 0.45);
        ctx.lineTo(-p.size * 0.35, p.size * 0.8);
        ctx.quadraticCurveTo(-p.size * 0.8, -p.size * 0.25, 0, -p.size);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    updateFx(dt) {
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.life += dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= Math.pow(0.18, dt);
        s.vy *= Math.pow(0.18, dt);
        if (s.life >= s.maxLife) this.sparks.splice(i, 1);
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life += dt;
        const p = r.life / r.maxLife;
        r.r = 14 + (r.maxR - 14) * (1 - Math.pow(1 - p, 3));
        if (r.life >= r.maxLife) this.rings.splice(i, 1);
      }

      for (let i = this.slashes.length - 1; i >= 0; i--) {
        const sl = this.slashes[i];
        sl.life += dt;
        if (sl.life >= sl.maxLife) this.slashes.splice(i, 1);
      }

      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pop = this.popups[i];
        pop.life += dt;
        pop.y -= 42 * dt;
        if (pop.life >= pop.maxLife) this.popups.splice(i, 1);
      }
    }

    drawFx() {
      const ctx = this.fxCtx;
      ctx.clearRect(0, 0, this.fxW, this.fxH);

      // Shockwave rings
      for (const r of this.rings) {
        const alpha = Math.max(0, 1 - r.life / r.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = r.color;
        ctx.shadowColor = r.color;
        ctx.shadowBlur = 14;
        ctx.lineWidth = 2.6 * alpha;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Katana Slash Arcs
      for (const sl of this.slashes) {
        const p = sl.life / sl.maxLife;
        const alpha = Math.max(0, 1 - p);
        const half = sl.len * (0.45 + 0.55 * Math.min(1, p * 2.5)) * 0.5;
        ctx.save();
        ctx.translate(sl.x, sl.y);
        ctx.rotate(sl.angle);
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = sl.color;
        ctx.shadowColor = sl.glow;
        ctx.shadowBlur = 16;
        ctx.lineWidth = 3.2 * alpha + 0.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-half, 0);
        ctx.lineTo(half, 0);
        ctx.stroke();
        ctx.restore();
      }

      // Merge Sparks
      for (const s of this.sparks) {
        const alpha = Math.max(0, 1 - s.life / s.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * alpha + 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Floating Score Popups
      for (const pop of this.popups) {
        const p = pop.life / pop.maxLife;
        const alpha = Math.max(0, 1 - Math.pow(p, 1.8));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `900 ${pop.size}px Orbitron, Rajdhani, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = pop.color;
        ctx.shadowColor = pop.glow;
        ctx.shadowBlur = 12;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }
    }
  }

  window.AtmosphereFX = AtmosphereFX;
})(window);
