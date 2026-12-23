/*!
 * BioPulse — Bioluminescent Fireflies & Multi-Layer Botanical Parallax.
 *
 * 1. Ambient drifting fireflies gently attracted to the cursor.
 * 2. Cursor-following luminous sparks & softly falling bioluminescent motes.
 * 3. Smooth damped pointer + scroll parallax across the 3 separated botanical
 *    hero layers (sky, moss, foreground bio-flora) and the closing garden.
 *
 * Respects prefers-reduced-motion and pauses automatically when tab is hidden.
 */
(() => {
  'use strict';

  const reducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isCoarsePointer =
    window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

  const canvas = document.getElementById('firefly-canvas');
  const layerSky = document.getElementById('hero-layer-sky');
  const layerMoss = document.getElementById('hero-layer-moss');
  const layerFlora = document.getElementById('hero-layer-flora');
  const ctaGarden = document.getElementById('cta-garden-wrap');

  if (reducedMotion) {
    if (canvas) canvas.style.display = 'none';
    return;
  }

  /* ─────────────────────────────────────────────────────────
     Multi-layer parallax state (damped pointer + scroll)
     ───────────────────────────────────────────────────────── */
  const pointer = {
    x: window.innerWidth * 0.5,
    y: window.innerHeight * 0.35,
    nx: 0,
    ny: 0,
    tx: 0,
    ty: 0,
    active: false,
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
      const px = pointer.nx * -8 * pScale;
      const py = pointer.ny * -5 * pScale;
      layerSky.style.transform = `translate3d(${px.toFixed(2)}px, ${(sy + py).toFixed(2)}px, 0) scale(1.03)`;
    }

    if (layerMoss) {
      const sy = Math.min(scrollY * 0.15, 110);
      const px = pointer.nx * -15 * pScale;
      const py = pointer.ny * -8 * pScale;
      layerMoss.style.transform = `translate3d(${px.toFixed(2)}px, ${(sy + py).toFixed(2)}px, 0) scale(1.04)`;
    }

    if (layerFlora) {
      const sy = Math.min(scrollY * 0.25, 155);
      const px = pointer.nx * -24 * pScale;
      const py = pointer.ny * -12 * pScale;
      layerFlora.style.transform = `translate3d(${px.toFixed(2)}px, ${(sy + py).toFixed(2)}px, 0) scale(1.04)`;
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
     Bioluminescent Firefly Particle System
     ───────────────────────────────────────────────────────── */
  if (!canvas) {
    function parallaxOnlyLoop() {
      updateParallax();
      requestAnimationFrame(parallaxOnlyLoop);
    }
    requestAnimationFrame(parallaxOnlyLoop);
    return;
  }

  const ctx = canvas.getContext('2d', { alpha: true });
  let width = 0;
  let height = 0;
  let dpr = 1;

  // Palette pulled directly from the nocturnal Bio-Tech botanical scene
  const PALETTE = [
    { core: '255, 245, 214', glow: '242, 198, 109' }, // warm marigold firefly
    { core: '245, 255, 238', glow: '166, 224, 158' }, // pale moss bioluminescence
    { core: '228, 252, 250', glow: '116, 214, 206' }, // subtle bioelectronic cyan
  ];

  const ambientFlies = [];
  const trailSparks = [];
  const MAX_SPARKS = isCoarsePointer ? 34 : 64;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function createAmbientFly(randomY = true) {
    const palette = PALETTE[Math.random() < 0.58 ? 0 : Math.random() < 0.72 ? 1 : 2];
    // Favor the lower/side botanical zones while letting some drift through the sky
    const edgeBias = Math.random() < 0.6;
    let x = Math.random() * width;
    if (edgeBias) {
      x = Math.random() < 0.5 ? Math.random() * width * 0.34 : width * (0.66 + Math.random() * 0.34);
    }
    const y = randomY ? Math.random() * height : height + 10;
    return {
      x,
      y,
      vx: (Math.random() - 0.5) * 0.28,
      vy: -0.08 - Math.random() * 0.22,
      radius: 1.15 + Math.random() * 1.45,
      phase: Math.random() * Math.PI * 2,
      pulseSpeed: 0.015 + Math.random() * 0.022,
      wanderPhase: Math.random() * Math.PI * 2,
      wanderSpeed: 0.008 + Math.random() * 0.014,
      maxAlpha: 0.42 + Math.random() * 0.44,
      palette,
    };
  }

  function seedAmbient() {
    ambientFlies.length = 0;
    const count = isCoarsePointer ? 13 : 24;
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
    const speed = burst ? 0.55 + Math.random() * 1.15 : 0.18 + Math.random() * 0.45;

    trailSparks.push({
      x: x + (Math.random() - 0.5) * 10,
      y: y + (Math.random() - 0.5) * 10,
      vx: Math.cos(angle) * speed,
      vy: burst
        ? Math.sin(angle) * speed - 0.25
        : falling
          ? 0.25 + Math.random() * 0.55  // softly falling sparkles
          : -0.22 - Math.random() * 0.42, // gently rising firefly motes
      gravity: falling ? 0.014 : -0.004,
      drag: 0.985,
      radius: burst ? 1.3 + Math.random() * 1.5 : 0.95 + Math.random() * 1.35,
      life: 1,
      decay: burst ? 0.014 + Math.random() * 0.01 : 0.011 + Math.random() * 0.012,
      twinkle: Math.random() * Math.PI * 2,
      palette,
    });
  }

  function drawFirefly(x, y, r, alpha, palette) {
    if (alpha <= 0.01) return;
    const glowR = r * 5.8;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, glowR);
    grad.addColorStop(0, `rgba(${palette.core}, ${Math.min(1, alpha * 0.95).toFixed(3)})`);
    grad.addColorStop(0.28, `rgba(${palette.glow}, ${(alpha * 0.48).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${palette.glow}, 0)`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Pinpoint crisp core
    ctx.fillStyle = `rgba(${palette.core}, ${Math.min(1, alpha * 1.05).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
    ctx.fill();
  }

  let running = true;
  let rafId = 0;

  function frame() {
    if (!running) return;
    updateParallax();

    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'lighter';

    // 1. Ambient fireflies
    for (let i = 0; i < ambientFlies.length; i++) {
      const f = ambientFlies[i];
      f.phase += f.pulseSpeed;
      f.wanderPhase += f.wanderSpeed;

      f.vx += Math.cos(f.wanderPhase) * 0.012;
      f.vy += Math.sin(f.wanderPhase * 0.8) * 0.008;

      // Gentle curiosity attraction toward active cursor
      if (pointer.active && !isCoarsePointer) {
        const dx = pointer.x - f.x;
        const dy = pointer.y - f.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 28 && dist < 175) {
          const pull = (1 - dist / 175) * 0.022;
          f.vx += (dx / dist) * pull;
          f.vy += (dy / dist) * pull;
        }
      }

      // Soft speed limit
      f.vx *= 0.975;
      f.vy *= 0.975;
      f.x += f.vx;
      f.y += f.vy - 0.05;

      // Wrap gracefully around viewport edges
      if (f.y < -20) {
        f.y = height + 16;
        f.x = Math.random() * width;
      } else if (f.y > height + 24) {
        f.y = -14;
      }
      if (f.x < -20) f.x = width + 16;
      if (f.x > width + 20) f.x = -16;

      const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(f.phase));
      drawFirefly(f.x, f.y, f.radius, f.maxAlpha * pulse, f.palette);
    }

    // 2. Cursor trail fireflies & falling sparkles
    for (let i = trailSparks.length - 1; i >= 0; i--) {
      const s = trailSparks[i];
      s.twinkle += 0.16;
      s.vy += s.gravity;
      s.vx *= s.drag;
      s.vy *= s.drag;
      s.x += s.vx + Math.sin(s.twinkle * 0.5) * 0.14;
      s.y += s.vy;
      s.life -= s.decay;

      if (s.life <= 0) {
        trailSparks.splice(i, 1);
        continue;
      }

      const flicker = 0.65 + 0.35 * Math.sin(s.twinkle);
      const alpha = s.life * s.life * 0.85 * flicker;
      drawFirefly(s.x, s.y, s.radius * (0.55 + s.life * 0.45), alpha, s.palette);
    }

    ctx.globalCompositeOperation = 'source-over';
    rafId = requestAnimationFrame(frame);
  }

  /* ─────────────────────────────────────────────────────────
     Pointer & Lifecycle Listeners
     ───────────────────────────────────────────────────────── */
  function onPointerMove(e) {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
    pointer.tx = (e.clientX / Math.max(width, 1) - 0.5) * 2;
    pointer.ty = (e.clientY / Math.max(height, 1) - 0.5) * 2;

    const dist = Math.hypot(e.clientX - pointer.lastSpawnX, e.clientY - pointer.lastSpawnY);
    const step = isCoarsePointer ? 22 : 13;
    if (dist >= step) {
      pointer.lastSpawnX = e.clientX;
      pointer.lastSpawnY = e.clientY;
      spawnSpark(e.clientX, e.clientY, false);
      if (dist > step * 2.5) {
        spawnSpark(e.clientX, e.clientY, false);
      }
    }
  }

  function onPointerDown(e) {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
    const count = isCoarsePointer ? 4 : 6;
    for (let i = 0; i < count; i++) {
      spawnSpark(e.clientX, e.clientY, true);
    }
  }

  function onPointerLeave() {
    pointer.active = false;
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
