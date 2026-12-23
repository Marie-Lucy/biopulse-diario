/*!
 * BioPulse — High-Performance Bioluminescent Fireflies & 4-Layer Botanical Parallax.
 *
 * Performance architecture:
 * - Pre-renders 3 tiny offscreen radial glow sprites once at startup (zero
 *   createRadialGradient allocations per frame -> ~15x lighter CPU usage).
 * - Caches Hero & CTA geometry on resize/render (zero forced reflows per frame).
 * - Caps canvas DPR at 1.5x and pauses automatically when hidden or modal open.
 *
 * Visual choreography:
 * - Inside Hero (#top): rich fireflies + luminous cursor sparkles + 4-layer parallax.
 * - Below Hero (reading area): ultra-discreet tiny edge/corner fireflies strictly
 *   outside the central text column, plus a whisper-soft cursor sparkle trail so
 *   the page stays alive without ever interrupting reading.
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
     Cached layout metrics (no getBoundingClientRect per frame)
     ───────────────────────────────────────────────────────── */
  const metrics = {
    vw: window.innerWidth,
    vh: window.innerHeight,
    heroH: 760,
    ctaTop: 2200,
    ctaH: 460,
    contentHalfW: 560,
  };

  function measureLayout() {
    metrics.vw = window.innerWidth;
    metrics.vh = window.innerHeight;
    metrics.heroH = heroEl ? heroEl.offsetHeight : Math.min(metrics.vh * 0.94, 860);
    metrics.contentHalfW = Math.min(560, metrics.vw * 0.44);
    if (ctaGarden && ctaGarden.parentElement) {
      const parent = ctaGarden.parentElement;
      const rect = parent.getBoundingClientRect();
      metrics.ctaTop = rect.top + (window.scrollY || 0);
      metrics.ctaH = rect.height || 460;
    }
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
    active: false,
    inHero: false,
    lastSpawnX: -999,
    lastSpawnY: -999,
  };

  let lastScrollY = -1;
  let lastNx = 99;
  let lastNy = 99;

  function updateParallax() {
    pointer.nx += (pointer.tx - pointer.nx) * 0.06;
    pointer.ny += (pointer.ty - pointer.ny) * 0.06;

    const scrollY = window.scrollY || 0;
    const settled =
      Math.abs(scrollY - lastScrollY) < 0.25 &&
      Math.abs(pointer.nx - lastNx) < 0.0005 &&
      Math.abs(pointer.ny - lastNy) < 0.0005;
    if (settled) return;

    lastScrollY = scrollY;
    lastNx = pointer.nx;
    lastNy = pointer.ny;

    const isDesktop = metrics.vw >= 768;
    const pScale = isDesktop && !isCoarsePointer ? 1 : 0;

    // Only update hero layers when Hero is near viewport
    if (scrollY < metrics.heroH + 140) {
      if (layerSky) {
        const sy = Math.min(scrollY * 0.06, 65);
        const px = pointer.nx * -7 * pScale;
        const py = pointer.ny * -4 * pScale;
        layerSky.style.transform = `translate3d(${px.toFixed(1)}px, ${(sy + py).toFixed(1)}px, 0) scale(1.03)`;
      }
      if (layerMoss) {
        const sy = Math.min(scrollY * 0.14, 105);
        const px = pointer.nx * -14 * pScale;
        const py = pointer.ny * -7 * pScale;
        layerMoss.style.transform = `translate3d(${px.toFixed(1)}px, ${(sy + py).toFixed(1)}px, 0) scale(1.04)`;
      }
      if (layerFloraLeft) {
        const sy = Math.min(scrollY * 0.22, 145);
        const px = pointer.nx * -21 * pScale;
        const py = pointer.ny * -10 * pScale;
        layerFloraLeft.style.transform = `translate3d(${px.toFixed(1)}px, ${(sy + py).toFixed(1)}px, 0) scale(1.04)`;
      }
      if (layerFloraRight) {
        const sy = Math.min(scrollY * 0.26, 160);
        const px = pointer.nx * -25 * pScale;
        const py = pointer.ny * -12 * pScale;
        layerFloraRight.style.transform = `translate3d(${px.toFixed(1)}px, ${(sy + py).toFixed(1)}px, 0) scale(1.04)`;
      }
    }

    if (ctaGarden) {
      const topInView = metrics.ctaTop - scrollY;
      const bottomInView = topInView + metrics.ctaH;
      if (topInView < metrics.vh * 1.15 && bottomInView > -metrics.vh * 0.15) {
        const progress = (metrics.vh - topInView) / (metrics.vh + metrics.ctaH);
        const offset = (progress - 0.5) * -38 * (isDesktop ? 1 : 0.4);
        ctaGarden.style.transform = `translate3d(-50%, ${offset.toFixed(1)}px, 0)`;
      }
    }
  }

  /* ─────────────────────────────────────────────────────────
     Pre-rendered Bioluminescent Glow Sprites (Ultra-Fast GPU Blit)
     ───────────────────────────────────────────────────────── */
  if (!canvas) {
    measureLayout();
    function parallaxOnly() {
      updateParallax();
      requestAnimationFrame(parallaxOnly);
    }
    requestAnimationFrame(parallaxOnly);
    return;
  }

  const ctx = canvas.getContext('2d', { alpha: true, desynchronized: true });
  let dpr = 1;

  const PALETTE = [
    { core: '255, 245, 214', glow: '242, 198, 109' }, // warm marigold firefly
    { core: '245, 255, 238', glow: '166, 224, 158' }, // pale moss bioluminescence
    { core: '228, 252, 250', glow: '116, 214, 206' }, // subtle bioelectronic cyan
  ];

  const SPRITE_SIZE = 64;
  const sprites = PALETTE.map((p) => {
    const off = document.createElement('canvas');
    off.width = SPRITE_SIZE;
    off.height = SPRITE_SIZE;
    const octx = off.getContext('2d');
    const c = SPRITE_SIZE / 2;
    const grad = octx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0, `rgba(${p.core}, 0.98)`);
    grad.addColorStop(0.16, `rgba(${p.core}, 0.72)`);
    grad.addColorStop(0.36, `rgba(${p.glow}, 0.36)`);
    grad.addColorStop(1, `rgba(${p.glow}, 0)`);
    octx.fillStyle = grad;
    octx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
    return off;
  });

  function drawSprite(x, y, radius, alpha, colorIdx) {
    if (alpha <= 0.012) return;
    const half = radius * 5.6;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(sprites[colorIdx], x - half, y - half, half * 2, half * 2);
  }

  const heroFlies = [];
  const edgeFlies = [];
  const trailSparks = [];
  const MAX_SPARKS = isCoarsePointer ? 20 : 40;

  function resize() {
    measureLayout();
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(metrics.vw * dpr);
    canvas.height = Math.round(metrics.vh * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function pickColorIdx() {
    const r = Math.random();
    return r < 0.58 ? 0 : r < 0.85 ? 1 : 2;
  }

  function createHeroFly() {
    const edgeBias = Math.random() < 0.6;
    let x = Math.random() * metrics.vw;
    if (edgeBias) {
      x = Math.random() < 0.5
        ? Math.random() * metrics.vw * 0.34
        : metrics.vw * (0.66 + Math.random() * 0.34);
    }
    return {
      x,
      y: Math.random() * Math.max(metrics.heroH - 40, 260),
      vx: (Math.random() - 0.5) * 0.24,
      vy: -0.08 - Math.random() * 0.18,
      radius: 1.15 + Math.random() * 1.35,
      phase: Math.random() * Math.PI * 2,
      pulseSpeed: 0.015 + Math.random() * 0.02,
      wanderPhase: Math.random() * Math.PI * 2,
      wanderSpeed: 0.008 + Math.random() * 0.013,
      maxAlpha: 0.36 + Math.random() * 0.4,
      colorIdx: pickColorIdx(),
    };
  }

  // Strictly edge & corner fireflies for the lower reading zone
  function createEdgeFly(index) {
    const side = index % 2 === 0 ? 'left' : 'right';
    const margin = Math.max(26, Math.min(115, (metrics.vw - metrics.contentHalfW * 2) * 0.45));
    const isCorner = index % 3 === 0;
    const x = side === 'left'
      ? 10 + Math.random() * Math.max(margin - 12, 24)
      : metrics.vw - 10 - Math.random() * Math.max(margin - 12, 24);
    const y = isCorner
      ? (Math.random() < 0.5 ? 84 + Math.random() * 120 : metrics.vh - 140 + Math.random() * 120)
      : 90 + Math.random() * Math.max(metrics.vh - 150, 200);
    return {
      side,
      x,
      y,
      vx: (Math.random() - 0.5) * 0.12,
      vy: -0.05 - Math.random() * 0.12,
      radius: 0.72 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      pulseSpeed: 0.011 + Math.random() * 0.015,
      wanderPhase: Math.random() * Math.PI * 2,
      wanderSpeed: 0.006 + Math.random() * 0.01,
      maxAlpha: 0.14 + Math.random() * 0.15,
      colorIdx: pickColorIdx(),
    };
  }

  function seedFlies() {
    heroFlies.length = 0;
    edgeFlies.length = 0;
    const heroCount = isCoarsePointer ? 10 : 18;
    const edgeCount = isCoarsePointer ? 6 : 10;
    for (let i = 0; i < heroCount; i++) heroFlies.push(createHeroFly());
    for (let i = 0; i < edgeCount; i++) edgeFlies.push(createEdgeFly(i));
  }

  function spawnSpark(x, y, inHero, burst = false) {
    if (trailSparks.length >= MAX_SPARKS) {
      trailSparks.shift();
    }
    const angle = Math.random() * Math.PI * 2;
    const falling = !burst && Math.random() < 0.55;
    const speed = burst
      ? (inHero ? 0.55 + Math.random() * 1.0 : 0.25 + Math.random() * 0.5)
      : (inHero ? 0.18 + Math.random() * 0.38 : 0.1 + Math.random() * 0.22);

    trailSparks.push({
      x: x + (Math.random() - 0.5) * (inHero ? 10 : 6),
      y: y + (Math.random() - 0.5) * (inHero ? 10 : 6),
      vx: Math.cos(angle) * speed,
      vy: burst
        ? Math.sin(angle) * speed - 0.2
        : falling
          ? (inHero ? 0.22 + Math.random() * 0.45 : 0.14 + Math.random() * 0.24)
          : -(inHero ? 0.2 + Math.random() * 0.35 : 0.12 + Math.random() * 0.22),
      gravity: falling ? (inHero ? 0.012 : 0.008) : -0.003,
      drag: 0.982,
      radius: inHero
        ? (burst ? 1.2 + Math.random() * 1.25 : 0.9 + Math.random() * 1.2)
        : (burst ? 0.85 + Math.random() * 0.55 : 0.65 + Math.random() * 0.48),
      maxAlpha: inHero ? 0.82 : 0.26,
      life: 1,
      decay: inHero
        ? (burst ? 0.017 + Math.random() * 0.01 : 0.014 + Math.random() * 0.012)
        : (burst ? 0.028 + Math.random() * 0.014 : 0.025 + Math.random() * 0.016),
      twinkle: Math.random() * Math.PI * 2,
      colorIdx: pickColorIdx(),
    });
  }

  let running = true;
  let rafId = 0;

  function frame() {
    if (!running) return;
    rafId = requestAnimationFrame(frame);

    // Pause work completely when a reader modal/drawer overlay is open
    if (document.body.classList.contains('has-overlay')) return;

    updateParallax();

    const scrollY = window.scrollY || 0;
    const heroBottom = metrics.heroH - scrollY; // viewport Y where Hero ends
    const heroVisible = heroBottom > 12;
    const belowVisible = heroBottom < metrics.vh - 12;

    ctx.clearRect(0, 0, metrics.vw, metrics.vh);
    ctx.globalCompositeOperation = 'lighter';

    // 1. Lush fireflies inside the visible Hero section
    if (heroVisible) {
      for (let i = 0; i < heroFlies.length; i++) {
        const f = heroFlies[i];
        f.phase += f.pulseSpeed;
        f.wanderPhase += f.wanderSpeed;
        f.vx += Math.cos(f.wanderPhase) * 0.011;
        f.vy += Math.sin(f.wanderPhase * 0.8) * 0.008;

        if (pointer.active && pointer.inHero && !isCoarsePointer) {
          const heroPointerY = pointer.y + scrollY;
          const dx = pointer.x - f.x;
          const dy = heroPointerY - f.y;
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

        if (f.y < -14) {
          f.y = metrics.heroH - 12;
          f.x = Math.random() * metrics.vw;
        } else if (f.y > metrics.heroH + 14) {
          f.y = 12;
        }
        if (f.x < -14) f.x = metrics.vw + 10;
        if (f.x > metrics.vw + 14) f.x = -10;

        const screenY = f.y - scrollY;
        if (screenY < -20 || screenY > heroBottom) continue;

        const bottomFade = f.y > metrics.heroH - 85 ? Math.max(0, (metrics.heroH - f.y) / 85) : 1;
        const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(f.phase));
        drawSprite(f.x, screenY, f.radius, f.maxAlpha * pulse * bottomFade, f.colorIdx);
      }
    }

    // 2. Ultra-discreet edge & corner fireflies in the lower reading zone
    if (belowVisible) {
      const marginBand = Math.max(30, Math.min(118, (metrics.vw - metrics.contentHalfW * 2) * 0.48));
      const zoneTop = Math.max(76, heroBottom + 24);
      for (let i = 0; i < edgeFlies.length; i++) {
        const f = edgeFlies[i];
        f.phase += f.pulseSpeed;
        f.wanderPhase += f.wanderSpeed;
        f.vx += Math.cos(f.wanderPhase) * 0.005;
        f.vy += Math.sin(f.wanderPhase * 0.7) * 0.004;

        // Gentle cursor attraction only near the edges
        if (pointer.active && !pointer.inHero && !isCoarsePointer) {
          const dx = pointer.x - f.x;
          const dy = pointer.y - f.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 24 && dist < 130) {
            const pull = (1 - dist / 130) * 0.01;
            f.vx += (dx / dist) * pull;
            f.vy += (dy / dist) * pull;
          }
        }

        f.vx *= 0.97;
        f.vy *= 0.97;
        f.x += f.vx;
        f.y += f.vy - 0.025;

        // Keep strictly inside outer left/right margin bands so center cards stay clear
        if (f.side === 'left') {
          if (f.x < 8) { f.x = 8; f.vx = Math.abs(f.vx); }
          if (f.x > marginBand) { f.x = marginBand; f.vx = -Math.abs(f.vx); }
        } else {
          const minRight = metrics.vw - marginBand;
          if (f.x > metrics.vw - 8) { f.x = metrics.vw - 8; f.vx = -Math.abs(f.vx); }
          if (f.x < minRight) { f.x = minRight; f.vx = Math.abs(f.vx); }
        }

        if (f.y < zoneTop) f.y = metrics.vh - 14;
        if (f.y > metrics.vh + 10) f.y = zoneTop + 12;

        // Soft fade-in below Hero edge
        const topFade = Math.min(1, Math.max(0, (f.y - Math.max(0, heroBottom)) / 90));
        const pulse = 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(f.phase));
        drawSprite(f.x, f.y, f.radius, f.maxAlpha * pulse * topFade, f.colorIdx);
      }
    }

    // 3. Cursor sparkle trail (rich in Hero, whisper-soft below Hero)
    for (let i = trailSparks.length - 1; i >= 0; i--) {
      const s = trailSparks[i];
      s.twinkle += 0.16;
      s.vy += s.gravity;
      s.vx *= s.drag;
      s.vy *= s.drag;
      s.x += s.vx + Math.sin(s.twinkle * 0.5) * 0.12;
      s.y += s.vy;
      s.life -= s.decay;

      if (s.life <= 0 || s.y > metrics.vh + 16 || s.y < -16) {
        trailSparks.splice(i, 1);
        continue;
      }

      const flicker = 0.68 + 0.32 * Math.sin(s.twinkle);
      const alpha = s.life * s.life * s.maxAlpha * flicker;
      drawSprite(s.x, s.y, s.radius * (0.55 + s.life * 0.45), alpha, s.colorIdx);
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function onPointerMove(e) {
    if (document.body.classList.contains('has-overlay')) return;
    const x = e.clientX;
    const y = e.clientY;
    const scrollY = window.scrollY || 0;
    const heroBottom = metrics.heroH - scrollY;
    const inHero = y <= heroBottom;

    pointer.active = true;
    pointer.x = x;
    pointer.y = y;
    pointer.inHero = inHero;

    if (inHero) {
      pointer.tx = (x / Math.max(metrics.vw, 1) - 0.5) * 2;
      pointer.ty = ((y + scrollY) / Math.max(metrics.heroH, 1) - 0.5) * 2;
    } else {
      pointer.tx = 0;
      pointer.ty = 0;
    }

    const dist = Math.hypot(x - pointer.lastSpawnX, y - pointer.lastSpawnY);
    const step = inHero ? (isCoarsePointer ? 24 : 15) : (isCoarsePointer ? 36 : 26);
    if (dist >= step) {
      pointer.lastSpawnX = x;
      pointer.lastSpawnY = y;
      spawnSpark(x, y, inHero, false);
      if (inHero && dist > step * 2.6) {
        spawnSpark(x, y, true, false);
      }
    }
  }

  function onPointerDown(e) {
    if (document.body.classList.contains('has-overlay')) return;
    const x = e.clientX;
    const y = e.clientY;
    const heroBottom = metrics.heroH - (window.scrollY || 0);
    const inHero = y <= heroBottom;
    pointer.active = true;
    pointer.x = x;
    pointer.y = y;
    pointer.inHero = inHero;

    const count = inHero ? (isCoarsePointer ? 4 : 5) : 2;
    for (let i = 0; i < count; i++) {
      spawnSpark(x, y, inHero, true);
    }
  }

  function onPointerLeave() {
    pointer.active = false;
    pointer.inHero = false;
    pointer.tx = 0;
    pointer.ty = 0;
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  document.addEventListener('mouseleave', onPointerLeave, { passive: true });
  window.addEventListener('biopulse:rendered', measureLayout, { passive: true });

  let resizeTimer;
  window.addEventListener(
    'resize',
    () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        resize();
        seedFlies();
      }, 180);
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
  seedFlies();
  rafId = requestAnimationFrame(frame);
})();
