/*!
 * BioPulse — Hero-Scoped Bioluminescent Fireflies & 4-Layer Botanical Parallax.
 *
 * - Fireflies and cursor sparkles are strictly contained inside the Hero (#top)
 *   so the reading/archive section below stays calm and unobstructed.
 * - Drives smooth damped pointer + scroll parallax across all 4 separated hero
 *   layers (sky, midground moss, left flora, right flora) + closing CTA garden.
 * - Respects prefers-reduced-motion and pauses when tab or Hero is off-screen.
 */
(() => {
  'use strict';

  const reducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isCoarsePointer =
    window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

  const heroEl = document.getElementById('top');
  const canvas = document.getElementById('firefly-canvas');
  const layerSky = document.getElementById('hero-layer-sky');
  const layerMoss = document.getElementById('hero-layer-moss');
  const layerFloraLeft = document.getElementById('hero-layer-flora-left');
  const layerFloraRight = document.getElementById('hero-layer-flora');
  const ctaGarden = document.getElementById('cta-garden-wrap');

  if (reducedMotion) {
    if (canvas) canvas.style.display = 'none';
    return;
  }

  /* ─────────────────────────────────────────────────────────
     Multi-layer parallax state (damped pointer + scroll)
     ───────────────────────────────────────────────────────── */
  const pointer = {
    x: 0,
    y: 0,
    nx: 0,
    ny: 0,
    tx: 0,
    ty: 0,
    inHero: false,
    lastSpawnX: -999,
    lastSpawnY: -999,
  };

  function updateParallax() {
    pointer.nx += (pointer.tx - pointer.nx) * 0.055;
    pointer.ny += (pointer.ty - pointer.ny) * 0.055;

    const scrollY = window.scrollY || 0;
    const isDesktop = window.innerWidth >= 768;
    const pScale = isDesktop && !isCoarsePointer ? 1 : 0;

    if (layerSky) {
      const sy = Math.min(scrollY * 0.06, 65);
      const px = pointer.nx * -7 * pScale;
      const py = pointer.ny * -4 * pScale;
      layerSky.style.transform = `translate3d(${px.toFixed(2)}px, ${(sy + py).toFixed(2)}px, 0) scale(1.03)`;
    }

    if (layerMoss) {
      const sy = Math.min(scrollY * 0.14, 105);
      const px = pointer.nx * -14 * pScale;
      const py = pointer.ny * -7 * pScale;
      layerMoss.style.transform = `translate3d(${px.toFixed(2)}px, ${(sy + py).toFixed(2)}px, 0) scale(1.04)`;
    }

    if (layerFloraLeft) {
      const sy = Math.min(scrollY * 0.22, 145);
      const px = pointer.nx * -21 * pScale;
      const py = pointer.ny * -10 * pScale;
      layerFloraLeft.style.transform = `translate3d(${px.toFixed(2)}px, ${(sy + py).toFixed(2)}px, 0) scale(1.04)`;
    }

    if (layerFloraRight) {
      const sy = Math.min(scrollY * 0.26, 160);
      const px = pointer.nx * -25 * pScale;
      const py = pointer.ny * -12 * pScale;
      layerFloraRight.style.transform = `translate3d(${px.toFixed(2)}px, ${(sy + py).toFixed(2)}px, 0) scale(1.04)`;
    }

    if (ctaGarden) {
      const rect = ctaGarden.parentElement.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      if (rect.top < vh * 1.2 && rect.bottom > -vh * 0.2) {
        const progress = (vh - rect.top) / (vh + rect.height);
        const offset = (progress - 0.5) * -42 * (isDesktop ? 1 : 0.45);
        ctaGarden.style.transform = `translate3d(-50%, ${offset.toFixed(2)}px, 0)`;
      }
    }
  }

  /* ─────────────────────────────────────────────────────────
     Hero-Scoped Bioluminescent Fireflies
     ───────────────────────────────────────────────────────── */
  if (!canvas || !heroEl) {
    function parallaxOnly() {
      updateParallax();
      requestAnimationFrame(parallaxOnly);
    }
    requestAnimationFrame(parallaxOnly);
    return;
  }

  const ctx = canvas.getContext('2d', { alpha: true });
  let width = 0;
  let height = 0;
  let dpr = 1;

  const PALETTE = [
    { core: '255, 245, 214', glow: '242, 198, 109' }, // warm marigold firefly
    { core: '245, 255, 238', glow: '166, 224, 158' }, // pale moss bioluminescence
    { core: '228, 252, 250', glow: '116, 214, 206' }, // subtle bioelectronic cyan
  ];

  const ambientFlies = [];
  const trailSparks = [];
  const MAX_SPARKS = isCoarsePointer ? 28 : 54;

  function resize() {
    width = heroEl.offsetWidth || window.innerWidth;
    height = heroEl.offsetHeight || window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function createAmbientFly(randomY = true) {
    const palette = PALETTE[Math.random() < 0.58 ? 0 : Math.random() < 0.72 ? 1 : 2];
    const edgeBias = Math.random() < 0.62;
    let x = Math.random() * width;
    if (edgeBias) {
      x = Math.random() < 0.5 ? Math.random() * width * 0.34 : width * (0.66 + Math.random() * 0.34);
    }
    const y = randomY ? Math.random() * height * 0.92 : height - 10;
    return {
      x,
      y,
      vx: (Math.random() - 0.5) * 0.26,
      vy: -0.08 - Math.random() * 0.2,
      radius: 1.1 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      pulseSpeed: 0.015 + Math.random() * 0.022,
      wanderPhase: Math.random() * Math.PI * 2,
      wanderSpeed: 0.008 + Math.random() * 0.014,
      maxAlpha: 0.38 + Math.random() * 0.42,
      palette,
    };
  }

  function seedAmbient() {
    ambientFlies.length = 0;
    const count = isCoarsePointer ? 12 : 22;
    for (let i = 0; i < count; i++) {
      ambientFlies.push(createAmbientFly(true));
    }
  }

  function spawnSpark(x, y, burst = false) {
    if (trailSparks.length >= MAX_SPARKS) {
      trailSparks.shift();
    }
    const palette = PALETTE[Math.random() < 0.62 ? 0 : Math.random() < 0.7 ? 1 : 2];
    const falling = !burst && Math.random() < 0.58;
    const angle = Math.random() * Math.PI * 2;
    const speed = burst ? 0.55 + Math.random() * 1.1 : 0.18 + Math.random() * 0.42;

    trailSparks.push({
      x: x + (Math.random() - 0.5) * 10,
      y: y + (Math.random() - 0.5) * 10,
      vx: Math.cos(angle) * speed,
      vy: burst
        ? Math.sin(angle) * speed - 0.25
        : falling
          ? 0.24 + Math.random() * 0.52
          : -0.22 - Math.random() * 0.4,
      gravity: falling ? 0.014 : -0.004,
      drag: 0.985,
      radius: burst ? 1.25 + Math.random() * 1.4 : 0.95 + Math.random() * 1.3,
      life: 1,
      decay: burst ? 0.015 + Math.random() * 0.01 : 0.012 + Math.random() * 0.012,
      twinkle: Math.random() * Math.PI * 2,
      palette,
    });
  }

  function drawFirefly(x, y, r, alpha, palette) {
    if (alpha <= 0.01) return;
    // Soft vertical fade near the very bottom of the Hero so fireflies dissolve cleanly before the cards begin
    const bottomFade = y > height - 90 ? Math.max(0, (height - y) / 90) : 1;
    const finalAlpha = alpha * bottomFade;
    if (finalAlpha <= 0.01) return;

    const glowR = r * 5.6;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, glowR);
    grad.addColorStop(0, `rgba(${palette.core}, ${Math.min(1, finalAlpha * 0.95).toFixed(3)})`);
    grad.addColorStop(0.28, `rgba(${palette.glow}, ${(finalAlpha * 0.46).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${palette.glow}, 0)`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, glowR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(${palette.core}, ${Math.min(1, finalAlpha * 1.05).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
    ctx.fill();
  }

  let running = true;
  let rafId = 0;

  function frame() {
    if (!running) return;
    updateParallax();

    // Skip firefly drawing completely once Hero is scrolled off-screen
    const heroRect = heroEl.getBoundingClientRect();
    if (heroRect.bottom <= 0) {
      rafId = requestAnimationFrame(frame);
      return;
    }

    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < ambientFlies.length; i++) {
      const f = ambientFlies[i];
      f.phase += f.pulseSpeed;
      f.wanderPhase += f.wanderSpeed;

      f.vx += Math.cos(f.wanderPhase) * 0.012;
      f.vy += Math.sin(f.wanderPhase * 0.8) * 0.008;

      if (pointer.inHero && !isCoarsePointer) {
        const dx = pointer.x - f.x;
        const dy = pointer.y - f.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 28 && dist < 175) {
          const pull = (1 - dist / 175) * 0.022;
          f.vx += (dx / dist) * pull;
          f.vy += (dy / dist) * pull;
        }
      }

      f.vx *= 0.975;
      f.vy *= 0.975;
      f.x += f.vx;
      f.y += f.vy - 0.05;

      if (f.y < -16) {
        f.y = height - 8;
        f.x = Math.random() * width;
      } else if (f.y > height + 16) {
        f.y = 12;
      }
      if (f.x < -16) f.x = width + 12;
      if (f.x > width + 16) f.x = -12;

      const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(f.phase));
      drawFirefly(f.x, f.y, f.radius, f.maxAlpha * pulse, f.palette);
    }

    for (let i = trailSparks.length - 1; i >= 0; i--) {
      const s = trailSparks[i];
      s.twinkle += 0.16;
      s.vy += s.gravity;
      s.vx *= s.drag;
      s.vy *= s.drag;
      s.x += s.vx + Math.sin(s.twinkle * 0.5) * 0.14;
      s.y += s.vy;
      s.life -= s.decay;

      if (s.life <= 0 || s.y > height + 12) {
        trailSparks.splice(i, 1);
        continue;
      }

      const flicker = 0.65 + 0.35 * Math.sin(s.twinkle);
      const alpha = s.life * s.life * 0.84 * flicker;
      drawFirefly(s.x, s.y, s.radius * (0.55 + s.life * 0.45), alpha, s.palette);
    }

    ctx.globalCompositeOperation = 'source-over';
    rafId = requestAnimationFrame(frame);
  }

  function toHeroCoords(e) {
    const rect = heroEl.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const inside = x >= 0 && x <= rect.width && y >= 0 && y <= rect.height;
    return { x, y, inside, w: rect.width, h: rect.height };
  }

  function onPointerMove(e) {
    const pt = toHeroCoords(e);
    pointer.inHero = pt.inside;
    if (!pt.inside) {
      pointer.tx = 0;
      pointer.ty = 0;
      return;
    }

    pointer.x = pt.x;
    pointer.y = pt.y;
    pointer.tx = (pt.x / Math.max(pt.w, 1) - 0.5) * 2;
    pointer.ty = (pt.y / Math.max(pt.h, 1) - 0.5) * 2;

    const dist = Math.hypot(pt.x - pointer.lastSpawnX, pt.y - pointer.lastSpawnY);
    const step = isCoarsePointer ? 22 : 13;
    if (dist >= step) {
      pointer.lastSpawnX = pt.x;
      pointer.lastSpawnY = pt.y;
      spawnSpark(pt.x, pt.y, false);
      if (dist > step * 2.5) {
        spawnSpark(pt.x, pt.y, false);
      }
    }
  }

  function onPointerDown(e) {
    const pt = toHeroCoords(e);
    if (!pt.inside) return;
    pointer.x = pt.x;
    pointer.y = pt.y;
    pointer.inHero = true;
    const count = isCoarsePointer ? 4 : 6;
    for (let i = 0; i < count; i++) {
      spawnSpark(pt.x, pt.y, true);
    }
  }

  function onPointerLeave() {
    pointer.inHero = false;
    pointer.tx = 0;
    pointer.ty = 0;
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  document.addEventListener('mouseleave', onPointerLeave, { passive: true });

  let resizeTimer;
  window.addEventListener(
    'resize',
    () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        resize();
        seedAmbient();
      }, 150);
    },
    { passive: true }
  );

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      running = false;
      cancelAnimationFrame(rafId);
    } else {
      running = true;
      rafId = requestAnimationFrame(frame);
    }
  });

  resize();
  seedAmbient();
  rafId = requestAnimationFrame(frame);
})();
