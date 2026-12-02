/* ==========================================================================
   NARA CREATIVE — EDITORIAL STUDIO DRAFTING FIELD
   Bespoke interactive architectural canvas (zero generic AI particles/blobs)
   - Magnetic drafting registration marks (+) aligned with pointer vector
   - Subtle director's viewfinder cross-axes & architectural contour arcs (Hero)
   - Press-proof click/tap ripple impulse with damped spring settling
   - Auto-idle sleep (0% CPU at rest) & prefers-reduced-motion compliance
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

  // Draw crisp rotating registration crosshair / drafting compass mark
  function drawMark(ctx, x, y, armLen, angle, strokeStyle, lineWidth, accentDot) {
    ctx.save();
    ctx.translate(x, y);
    if (angle !== 0) ctx.rotate(angle);
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(-armLen, 0);
    ctx.lineTo(armLen, 0);
    ctx.moveTo(0, -armLen);
    ctx.lineTo(0, armLen);
    ctx.stroke();
    if (accentDot) {
      ctx.fillStyle = strokeStyle;
      ctx.beginPath();
      ctx.arc(0, 0, 1.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Evaluate ripple wave displacement at a given viewport coordinate
  function sampleRipples(vx, vy, now) {
    let impulse = 0;
    let angleBias = 0;
    for (let i = 0; i < state.ripples.length; i++) {
      const rp = state.ripples[i];
      const age = (now - rp.start) / 1000;
      const radius = age * 360;
      const dx = vx - rp.x;
      const dy = vy - rp.y;
      const dist = Math.hypot(dx, dy);
      const band = Math.abs(dist - radius);
      if (band < 68) {
        const life = Math.max(0, 1 - age / 1.45);
        const wave = Math.cos((band / 68) * (Math.PI / 2)) * life;
        if (wave > impulse) {
          impulse = wave;
          angleBias = Math.atan2(dy, dx);
        }
      }
    }
    return { impulse, angleBias };
  }

  function renderHero(now) {
    if (!heroMetrics || !heroMetrics.ctx) return;
    const { ctx, w, h } = heroMetrics;
    const heroEl = document.getElementById('home');
    if (!heroEl) return;
    const rect = heroEl.getBoundingClientRect();
    if (rect.bottom < -40 || rect.top > window.innerHeight + 40) return;

    ctx.clearRect(0, 0, w, h);

    const mx = state.smoothX - rect.left;
    const my = state.smoothY - rect.top;
    const inHero = state.pointerActive && !isTouchOnly && mx >= -220 && mx <= w + 220 && my >= -220 && my <= h + 220;

    // 1. Subtle architectural framing rules (Rule-of-Thirds studio crop hairlines)
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 241, 233, 0.045)';
    ctx.lineWidth = 1;
    const thirdX1 = Math.round(w * 0.333) + 0.5;
    const thirdX2 = Math.round(w * 0.666) + 0.5;
    const thirdY1 = Math.round(h * 0.333) + 0.5;
    const thirdY2 = Math.round(h * 0.666) + 0.5;
    ctx.beginPath();
    ctx.moveTo(thirdX1, 0); ctx.lineTo(thirdX1, h);
    ctx.moveTo(thirdX2, 0); ctx.lineTo(thirdX2, h);
    ctx.moveTo(0, thirdY1); ctx.lineTo(w, thirdY1);
    ctx.moveTo(0, thirdY2); ctx.lineTo(w, thirdY2);
    ctx.stroke();
    ctx.restore();

    // 2. Sweeping Editorial Contour Arcs (3 delicate architectural drafting curves)
    const drift = state.time * 0.35;
    const px = inHero ? ((mx / w) - 0.5) * 42 : 0;
    const py = inHero ? ((my / h) - 0.5) * 28 : 0;
    const scrollShift = Math.min(rect.top * -0.14, 120);

    for (let c = 0; c < 3; c++) {
      const offset = c * 78;
      ctx.save();
      ctx.strokeStyle = c === 1 ? 'rgba(212, 168, 114, 0.14)' : 'rgba(245, 241, 233, 0.065)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-40, h * 0.72 + offset * 0.45 - scrollShift);
      ctx.bezierCurveTo(
        w * 0.28 + px * (0.6 + c * 0.25),
        h * (0.28 + c * 0.09) + Math.sin(drift + c) * 14 + py,
        w * 0.66 - px * (0.4 + c * 0.2),
        h * (0.82 - c * 0.08) + Math.cos(drift * 0.8 + c) * 14 - py * 0.7,
        w + 40,
        h * (0.30 + c * 0.12) + scrollShift * 0.5
      );
      ctx.stroke();
      ctx.restore();
    }

    // 3. Magnetic Registration Crosshair Field (+)
    const spacing = w < 640 ? 92 : 76;
    const radius = w < 640 ? 130 : 215;
    const offsetX = (w % spacing) * 0.5;
    const offsetY = ((h % spacing) * 0.5) - ((state.smoothScrollY * 0.12) % spacing);

    for (let y = offsetY; y < h + spacing; y += spacing) {
      if (y < 60) continue; // keep top header boundary quiet
      for (let x = offsetX; x < w + spacing; x += spacing) {
        let influence = 0;
        let angle = 0;

        if (inHero) {
          const dx = mx - x;
          const dy = my - y;
          const dist = Math.hypot(dx, dy);
          if (dist < radius) {
            const t = 1 - dist / radius;
            influence = t * t * (3 - 2 * t); // smoothstep
            angle = Math.atan2(dy, dx) * 0.65 * influence;
          }
        }

        const rp = sampleRipples(x + rect.left, y + rect.top, now);
        if (rp.impulse > 0) {
          influence = Math.min(1, influence + rp.impulse * 0.85);
          angle += Math.sin(rp.angleBias) * rp.impulse * 0.9;
        }

        const arm = 4.2 + influence * 4.4;
        const alpha = 0.10 + influence * 0.48;
        const color = influence > 0.08
          ? `rgba(212, 168, 114, ${alpha.toFixed(3)})`
          : `rgba(245, 241, 233, ${alpha.toFixed(3)})`;
        drawMark(ctx, x, y, arm, angle, color, influence > 0.25 ? 1.15 : 0.9, influence > 0.52);
      }
    }

    // 4. Subtle Director's Viewfinder Hairline Guides near cursor (Desktop only)
    if (inHero) {
      ctx.save();
      const gradH = ctx.createLinearGradient(mx - 120, my, mx + 120, my);
      gradH.addColorStop(0, 'rgba(212, 168, 114, 0)');
      gradH.addColorStop(0.5, 'rgba(212, 168, 114, 0.22)');
      gradH.addColorStop(1, 'rgba(212, 168, 114, 0)');
      ctx.strokeStyle = gradH;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.moveTo(mx - 120, Math.round(my) + 0.5);
      ctx.lineTo(mx + 120, Math.round(my) + 0.5);
      ctx.stroke();

      const gradV = ctx.createLinearGradient(mx, my - 120, mx, my + 120);
      gradV.addColorStop(0, 'rgba(212, 168, 114, 0)');
      gradV.addColorStop(0.5, 'rgba(212, 168, 114, 0.22)');
      gradV.addColorStop(1, 'rgba(212, 168, 114, 0)');
      ctx.strokeStyle = gradV;
      ctx.beginPath();
      ctx.moveTo(Math.round(mx) + 0.5, my - 120);
      ctx.lineTo(Math.round(mx) + 0.5, my + 120);
      ctx.stroke();
      ctx.setLineDash([]);

      // Editorial coordinate stamp in lower-right quiet margin of hero
      ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = 'rgba(212, 168, 114, 0.42)';
      ctx.textAlign = 'right';
      const coordText = `FRAME ${String(Math.max(0, Math.round(mx))).padStart(4, '0')} × ${String(Math.max(0, Math.round(my))).padStart(4, '0')}`;
      ctx.fillText(coordText, w - 28, h - 22);
      ctx.restore();
    }

    // 5. Press-proof Ripple Rings inside Hero
    for (let i = 0; i < state.ripples.length; i++) {
      const rp = state.ripples[i];
      const age = (now - rp.start) / 1000;
      const life = Math.max(0, 1 - age / 1.45);
      if (life <= 0) continue;
      const rx = rp.x - rect.left;
      const ry = rp.y - rect.top;
      if (ry < -400 || ry > h + 400) continue;
      ctx.save();
      ctx.strokeStyle = `rgba(212, 168, 114, ${(life * 0.42).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(rx, ry, age * 360, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function renderPage(now) {
    if (!pageMetrics || !pageMetrics.ctx) return;
    const { ctx, w, h } = pageMetrics;
    ctx.clearRect(0, 0, w, h);

    const mx = state.smoothX;
    const my = state.smoothY;
    const active = state.pointerActive && !isTouchOnly;

    const spacing = w < 640 ? 96 : 84;
    const radius = w < 640 ? 120 : 195;
    const offsetX = (w % spacing) * 0.5;
    const offsetY = ((-state.smoothScrollY * 0.16) % spacing + spacing) % spacing;

    // Subtle editorial vertical column guide lines (light cream proof sheet)
    if (w >= 900) {
      ctx.save();
      ctx.strokeStyle = 'rgba(40, 40, 33, 0.032)';
      ctx.lineWidth = 1;
      const cols = 6;
      const pad = w * 0.055;
      const innerW = w - pad * 2;
      for (let i = 0; i <= cols; i++) {
        const gx = Math.round(pad + (innerW / cols) * i) + 0.5;
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (let y = offsetY; y < h + spacing; y += spacing) {
      for (let x = offsetX; x < w + spacing; x += spacing) {
        let influence = 0;
        let angle = 0;

        if (active) {
          const dx = mx - x;
          const dy = my - y;
          const dist = Math.hypot(dx, dy);
          if (dist < radius) {
            const t = 1 - dist / radius;
            influence = t * t * (3 - 2 * t);
            angle = Math.atan2(dy, dx) * 0.6 * influence;
          }
        }

        const rp = sampleRipples(x, y, now);
        if (rp.impulse > 0) {
          influence = Math.min(1, influence + rp.impulse * 0.9);
          angle += Math.sin(rp.angleBias) * rp.impulse * 0.95;
        }

        const arm = 3.8 + influence * 4.2;
        const alpha = 0.085 + influence * 0.36;
        const color = influence > 0.08
          ? `rgba(115, 83, 50, ${alpha.toFixed(3)})`
          : `rgba(40, 40, 33, ${alpha.toFixed(3)})`;
        drawMark(ctx, x, y, arm, angle, color, influence > 0.25 ? 1.15 : 0.85, influence > 0.55);
      }
    }

    // Subtle editorial corner-bracket optical lens on cream canvas
    if (active) {
      ctx.save();
      ctx.strokeStyle = 'rgba(115, 83, 50, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(mx, my, 46, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Press-proof Ripple Rings on Cream Canvas
    for (let i = 0; i < state.ripples.length; i++) {
      const rp = state.ripples[i];
      const age = (now - rp.start) / 1000;
      const life = Math.max(0, 1 - age / 1.45);
      if (life <= 0) continue;
      ctx.save();
      ctx.strokeStyle = `rgba(115, 83, 50, ${(life * 0.32).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, age * 360, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawFrame(now) {
    // Expire completed ripples
    state.ripples = state.ripples.filter(rp => (now - rp.start) < 1450);

    // Smooth pointer & scroll interpolation
    if (state.pointerActive) {
      if (state.smoothX < -5000) {
        state.smoothX = state.mouseX;
        state.smoothY = state.mouseY;
      } else {
        state.smoothX += (state.mouseX - state.smoothX) * 0.18;
        state.smoothY += (state.mouseY - state.smoothY) * 0.18;
      }
    }
    state.scrollY = window.scrollY || window.pageYOffset || 0;
    state.smoothScrollY += (state.scrollY - state.smoothScrollY) * 0.16;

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

    // Stay awake while pointer/scroll/ripple is active OR gently breathing on Hero for 4s after interaction
    if (!pointerSettled || !scrollSettled || hasRipples || (heroVisible && idleMs < 4000) || idleMs < 1800) {
      state.rafId = requestAnimationFrame(loop);
    }
  }

  // Event Listeners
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

  // Initial render
  updateSizes();
  if (!reducedMotion) {
    wake();
  }
})();
