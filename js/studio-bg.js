/* ==========================================================================
   NARA CREATIVE — TOPOGRAPHIC SILK CONTOURS
   Bespoke organic architectural elevation lines (Japanese paper-fold / silk relief)
   - Zero crosshairs, zero grids, zero generic AI dots or neon blobs
   - Multi-harmonic flowing contour bands that smoothly bend & part around pointer
   - Organic traveling wave undulation through contour ridges on click / tap
   - Scroll-linked topographic parallax, modal/hidden auto-pause & reduced-motion support
   ========================================================================== */
(function () {
  'use strict';

  const heroCanvas = document.getElementById('nara-hero-canvas');
  const pageCanvas = document.getElementById('nara-studio-canvas');
  if (!heroCanvas && !pageCanvas) return;

  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouchOnly = window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches;

  const state = {
    mouseX: -9999,
    mouseY: -9999,
    smoothX: -9999,
    smoothY: -9999,
    velX: 0,
    velY: 0,
    pointerActive: false,
    scrollY: window.scrollY || 0,
    smoothScrollY: window.scrollY || 0,
    ripples: [],
    lastActivity: performance.now(),
    rafId: null,
    time: 0
  };

  function isOverlayActive() {
    const pm = document.getElementById('project-modal');
    const zm = document.getElementById('image-zoom-modal');
    const nav = document.getElementById('nav-overlay');
    const req = document.getElementById('request-modal');
    return Boolean(
      (pm && pm.classList.contains('active')) ||
      (zm && zm.classList.contains('active')) ||
      (nav && nav.classList.contains('open')) ||
      (req && req.classList.contains('open'))
    );
  }

  function wake() {
    state.lastActivity = performance.now();
    if (!state.rafId && !reducedMotion && !document.hidden) {
      state.rafId = requestAnimationFrame(loop);
    }
  }

  function resizeCanvas(canvas, w, h) {
    if (!canvas) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.max(1, Math.floor(w));
    const ch = Math.max(1, Math.floor(h));
    if (canvas.width !== Math.floor(cw * dpr) || canvas.height !== Math.floor(ch * dpr)) {
      canvas.width = Math.floor(cw * dpr);
      canvas.height = Math.floor(ch * dpr);
      canvas.style.width = cw + 'px';
      canvas.style.height = ch + 'px';
    }
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w: cw, h: ch };
  }

  let heroMetrics = null;
  let pageMetrics = null;

  function updateSizes() {
    if (pageCanvas) {
      pageMetrics = resizeCanvas(pageCanvas, window.innerWidth, window.innerHeight);
    }
    if (heroCanvas) {
      const heroEl = document.getElementById('home');
      const rect = heroEl ? heroEl.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight };
      heroMetrics = resizeCanvas(heroCanvas, rect.width, rect.height);
    }
    drawFrame(performance.now());
  }

  // Smooth multi-harmonic topographic elevation field
  function silkWave(nx, bandNorm, phase, tilt) {
    return (
      Math.sin(nx * 2.8 + bandNorm * 2.2 + phase) * 34 +
      Math.cos(nx * 5.1 - bandNorm * 3.1 + phase * 0.72) * 16 +
      Math.sin(nx * 1.45 + bandNorm * 4.4 - phase * 0.45) * 24 +
      (nx - 0.5) * tilt
    );
  }

  // Compute interactive pointer + click-ripple displacement at a curve vertex
  function computeDisplacement(x, y, vx, vy, mx, my, pointerInZone, radius, strength, now) {
    let dy = 0;
    let glow = 0;

    // 1. Organic Gaussian silk parting around cursor
    if (pointerInZone) {
      const dx = x - mx;
      const distY = y - my;
      const distSq = dx * dx + distY * distY;
      const radSq = radius * radius;
      if (distSq < radSq) {
        const dist = Math.sqrt(distSq);
        const falloff = Math.exp(-3.2 * (distSq / radSq));
        // Push gently away vertically like parted silk layers + subtle velocity drape
        const dir = distY >= 0 ? 1 : -1;
        const softSign = Math.tanh(distY / 42);
        dy += (softSign * strength + state.velY * 0.35 * dir) * falloff;
        glow = Math.max(glow, falloff);
      }
    }

    // 2. Traveling organic ripple wave through topographic contours on click / tap
    for (let i = 0; i < state.ripples.length; i++) {
      const rp = state.ripples[i];
      const age = (now - rp.start) / 1000;
      const life = Math.max(0, 1 - age / 1.8);
      if (life <= 0) continue;
      const waveRadius = age * 340;
      const d = Math.hypot(vx - rp.x, vy - rp.y);
      const delta = d - waveRadius;
      if (Math.abs(delta) < 110) {
        const env = Math.cos((delta / 110) * (Math.PI / 2));
        const crest = Math.sin((delta / 110) * Math.PI) * env * life;
        dy += crest * 30;
        glow = Math.max(glow, env * env * life * 0.9);
      }
    }

    return { dy, glow };
  }

  // Render smooth quadratic-spline topographic silk contour layer
  function renderContours(ctx, w, h, rectLeft, rectTop, opts, now) {
    ctx.clearRect(0, 0, w, h);

    const mx = state.smoothX - rectLeft;
    const my = state.smoothY - rectTop;
    const pointerInZone = state.pointerActive && !isTouchOnly &&
      mx >= -opts.radius && mx <= w + opts.radius &&
      my >= -opts.radius && my <= h + opts.radius;

    const lineCount = w < 640 ? opts.mobileLines : opts.desktopLines;
    const stepX = w < 640 ? 28 : 24;
    const cols = Math.ceil(w / stepX) + 2;
    const phase = state.time * opts.speed;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 0; i < lineCount; i++) {
      const t = i / (lineCount - 1);
      const isIndexContour = (i % 4 === 1);
      const baseY = opts.startY * h + t * (opts.spanY * h) + opts.scrollOffset;

      const ptsX = new Float32Array(cols);
      const ptsY = new Float32Array(cols);
      let maxGlow = 0;

      for (let j = 0; j < cols; j++) {
        const x = (j - 0.5) * stepX;
        const nx = x / w;
        const rawY = baseY + silkWave(nx, t, phase + i * 0.08, opts.tilt);
        const disp = computeDisplacement(
          x, rawY,
          x + rectLeft, rawY + rectTop,
          mx, my,
          pointerInZone,
          opts.radius,
          opts.strength,
          now
        );
        ptsX[j] = x;
        ptsY[j] = rawY + disp.dy;
        if (disp.glow > maxGlow) maxGlow = disp.glow;
      }

      // Base contour stroke (subtle linen/ink)
      const baseAlpha = isIndexContour ? opts.indexAlpha : opts.minorAlpha;
      const activeAlpha = Math.min(opts.maxAlpha, baseAlpha + maxGlow * opts.glowBoost);

      ctx.beginPath();
      ctx.moveTo(ptsX[0], ptsY[0]);
      for (let j = 1; j < cols - 1; j++) {
        const midX = (ptsX[j] + ptsX[j + 1]) * 0.5;
        const midY = (ptsY[j] + ptsY[j + 1]) * 0.5;
        ctx.quadraticCurveTo(ptsX[j], ptsY[j], midX, midY);
      }
      ctx.lineTo(ptsX[cols - 1], ptsY[cols - 1]);

      if (isIndexContour || maxGlow > 0.14) {
        ctx.strokeStyle = `rgba(${opts.accentRgb}, ${activeAlpha.toFixed(3)})`;
        ctx.lineWidth = isIndexContour ? (1.0 + maxGlow * 0.35) : (0.75 + maxGlow * 0.3);
      } else {
        ctx.strokeStyle = `rgba(${opts.baseRgb}, ${baseAlpha.toFixed(3)})`;
        ctx.lineWidth = 0.7;
      }
      ctx.stroke();

      // Delicate translucent silk fold fill beneath every 4th index ridge in Hero for sculptural depth
      if (opts.silkFill && isIndexContour) {
        ctx.lineTo(ptsX[cols - 1], ptsY[cols - 1] + 54);
        ctx.lineTo(ptsX[0], ptsY[0] + 54);
        ctx.closePath();
        const grad = ctx.createLinearGradient(0, baseY - 20, 0, baseY + 64);
        grad.addColorStop(0, `rgba(${opts.accentRgb}, ${(0.016 + maxGlow * 0.014).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${opts.accentRgb}, 0)`);
        ctx.fillStyle = grad;
        ctx.fill();
      }
    }
  }

  function renderHero(now) {
    if (!heroMetrics || !heroMetrics.ctx) return;
    const heroEl = document.getElementById('home');
    if (!heroEl) return;
    const rect = heroEl.getBoundingClientRect();
    if (rect.bottom < -40 || rect.top > window.innerHeight + 40) return;

    renderContours(heroMetrics.ctx, heroMetrics.w, heroMetrics.h, rect.left, rect.top, {
      desktopLines: 17,
      mobileLines: 11,
      startY: 0.10,
      spanY: 0.88,
      tilt: -72,
      speed: 0.24,
      radius: 265,
      strength: 44,
      scrollOffset: Math.min(rect.top * -0.09, 90),
      baseRgb: '245, 241, 233',
      accentRgb: '212, 168, 114',
      minorAlpha: 0.042,
      indexAlpha: 0.09,
      glowBoost: 0.14,
      maxAlpha: 0.22,
      silkFill: true
    }, now);
  }

  function renderPage(now) {
    if (!pageMetrics || !pageMetrics.ctx) return;
    const scrollShift = -((state.smoothScrollY * 0.12) % 90);

    renderContours(pageMetrics.ctx, pageMetrics.w, pageMetrics.h, 0, 0, {
      desktopLines: 13,
      mobileLines: 9,
      startY: 0.04,
      spanY: 1.04,
      tilt: 56,
      speed: 0.16,
      radius: 235,
      strength: 36,
      scrollOffset: scrollShift,
      baseRgb: '40, 40, 33',
      accentRgb: '115, 83, 50',
      minorAlpha: 0.026,
      indexAlpha: 0.058,
      glowBoost: 0.10,
      maxAlpha: 0.155,
      silkFill: false
    }, now);
  }

  function drawFrame(now) {
    state.ripples = state.ripples.filter(rp => (now - rp.start) < 1800);

    if (state.pointerActive) {
      if (state.smoothX < -5000) {
        state.smoothX = state.mouseX;
        state.smoothY = state.mouseY;
      } else {
        const dx = state.mouseX - state.smoothX;
        const dy = state.mouseY - state.smoothY;
        state.velX = state.velX * 0.82 + dx * 0.18;
        state.velY = state.velY * 0.82 + dy * 0.18;
        state.smoothX += dx * 0.14;
        state.smoothY += dy * 0.14;
      }
    } else {
      state.velX *= 0.85;
      state.velY *= 0.85;
    }

    state.scrollY = window.scrollY || window.pageYOffset || 0;
    state.smoothScrollY += (state.scrollY - state.smoothScrollY) * 0.14;

    renderHero(now);
    renderPage(now);
  }

  function loop(now) {
    state.rafId = null;
    if (document.hidden || isOverlayActive()) return;

    state.time = now / 1000;
    drawFrame(now);

    const idleMs = now - state.lastActivity;
    const pointerSettled = !state.pointerActive || (Math.abs(state.mouseX - state.smoothX) < 0.35 && Math.abs(state.mouseY - state.smoothY) < 0.35);
    const scrollSettled = Math.abs(state.scrollY - state.smoothScrollY) < 0.35;
    const hasRipples = state.ripples.length > 0;
    const heroEl = document.getElementById('home');
    const heroVisible = heroEl ? heroEl.getBoundingClientRect().bottom > 0 : false;

    // Gentle living breath while Hero is in view or during/after user interaction
    if (!pointerSettled || !scrollSettled || hasRipples || heroVisible || idleMs < 2200) {
      state.rafId = requestAnimationFrame(loop);
    }
  }

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    state.mouseX = e.clientX;
    state.mouseY = e.clientY;
    state.pointerActive = true;
    wake();
  }, { passive: true });

  window.addEventListener('pointerleave', () => {
    state.pointerActive = false;
    wake();
  }, { passive: true });

  window.addEventListener('pointerdown', (e) => {
    if (isOverlayActive()) return;
    state.ripples.push({ x: e.clientX, y: e.clientY, start: performance.now() });
    if (state.ripples.length > 4) state.ripples.shift();
    wake();
  }, { passive: true });

  window.addEventListener('scroll', () => {
    wake();
  }, { passive: true });

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      updateSizes();
      wake();
    }, 120);
  }, { passive: true });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) wake();
  });

  updateSizes();
  if (!reducedMotion) {
    wake();
  }
})();
