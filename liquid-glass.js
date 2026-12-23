/*!
 * Liquid Glass — refraction layer (vanilla JS port).
 *
 * The refraction field is a port of the fragment shader in liquid-glass-js
 * (https://github.com/dashersw/liquid-glass-js) — Copyright (c) 2025 Armagan
 * Amcalar, MIT. Permission is hereby granted, free of charge, to any person
 * obtaining a copy of that software to deal in it without restriction,
 * provided this notice travels with it; it is provided "as is", without
 * warranty of any kind. Keep this header on any copy or port.
 *
 * Transcribed from the Angular directive of the "liquid-glass" skill
 * (stormaref/LiquidGlassSkill). Usage: add `data-glass` to any element that
 * also carries the `.liquid-glass` class. Elements added later (re-renders)
 * are picked up automatically through a MutationObserver.
 *
 * SVG-referenced backdrop filters only render in Chromium. Elsewhere this file
 * does nothing and the stylesheet's `backdrop-filter: blur()` fallback stays.
 */
(() => {
  'use strict';

  const GLASS_PRESET = {
    edgeIntensity: 0.015,
    rimIntensity: 0.028,
    baseIntensity: 0.05,
    edgeDistance: 0.5,
    rimDistance: 1.7,
    baseDistance: 0.2,
    cornerBoost: 0.06,
    rippleEffect: 0.26,
    blurRadius: 2,
    warp: false,
  };

  const SUPERSAMPLE = 0.5;
  const MAX_MAP_EDGE = 240;
  const BLUR_STD_PER_RADIUS = 0.35;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function isSupported() {
    const brands = navigator.userAgentData && navigator.userAgentData.brands;
    if (brands) return brands.some((b) => /Chromium|Google Chrome|Microsoft Edge/i.test(b.brand));
    return /Chrome\//.test(navigator.userAgent);
  }

  if (!isSupported() || !('ResizeObserver' in window)) return;

  const filters = new Map(); // key -> { id, node, refs }
  const instances = new Map(); // element -> { key, handle }
  let defs = null;
  let nextId = 0;

  function ensureDefs() {
    if (!defs || !defs.isConnected) {
      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('width', '0');
      svg.setAttribute('height', '0');
      svg.setAttribute('aria-hidden', 'true');
      svg.style.position = 'fixed';
      svg.style.pointerEvents = 'none';
      svg.appendChild(document.createElementNS(SVG_NS, 'defs'));
      document.body.appendChild(svg);
      defs = svg;
    }
    return defs.querySelector('defs');
  }

  function clampByte(v) {
    return Math.max(0, Math.min(255, Math.round(v)));
  }

  function resolveRadius(computed, w, h) {
    const value = parseFloat(computed) || 0;
    return computed.trim().endsWith('%') ? (value / 100) * Math.min(w, h) : value;
  }

  function buildDisplacementMap(w, h, radius, pageW, pageH, cfg) {
    const ss = Math.max(0.2, Math.min(SUPERSAMPLE, MAX_MAP_EDGE / Math.max(w, h)));
    const bw = Math.max(8, Math.round(w * ss));
    const bh = Math.max(8, Math.round(h * ss));
    const r = radius * ss;
    const minDim = Math.min(w, h);
    const dx = new Float32Array(bw * bh);
    const dy = new Float32Array(bw * bh);
    let maxAbs = 0;

    for (let py = 0; py < bh; py++) {
      for (let px = 0; px < bw; px++) {
        const cx = (px + 0.5) / bw;
        const cy = (py + 0.5) / bh;

        const tx = Math.abs(px + 0.5 - bw / 2) - (bw / 2 - r);
        const ty = Math.abs(py + 0.5 - bh / 2) - (bh / 2 - r);
        const outside = Math.hypot(Math.max(tx, 0), Math.max(ty, 0));
        const inside = Math.min(Math.max(tx, ty), 0);
        const distPx = Math.max(-(outside + inside - r), 0) / ss;

        const edgeFall = Math.exp(-distPx * cfg.edgeDistance);
        const rimFall = Math.exp(-distPx * cfg.rimDistance);
        const baseFall = 1 - Math.exp(-distPx * cfg.baseDistance);
        const baseComponent = cfg.warp ? baseFall * cfg.baseIntensity : 0;
        const total = baseComponent + edgeFall * cfg.edgeIntensity + rimFall * cfg.rimIntensity;

        let nx = cx - 0.5;
        let ny = cy - 0.5;
        const len = Math.hypot(nx, ny);
        if (len > 0) {
          nx /= len;
          ny /= len;
        }

        const cornerNorm = Math.max(Math.min(cx, 1 - cx), Math.min(cy, 1 - cy)) * minDim;
        const corner = Math.exp(-cornerNorm * 0.3) * cfg.cornerBoost;
        const ripple = Math.sin((distPx / minDim) * 25) * cfg.rippleEffect * rimFall;

        const fx = (nx * (total + corner) - ny * ripple) * pageW;
        const fy = (ny * (total + corner) + nx * ripple) * pageH;

        const i = py * bw + px;
        dx[i] = fx;
        dy[i] = fy;
        maxAbs = Math.max(maxAbs, Math.abs(fx), Math.abs(fy));
      }
    }

    const scale = Math.max(maxAbs * 2, 1e-4);
    const bias = scale * (128 / 255 - 0.5);
    const canvas = document.createElement('canvas');
    canvas.width = bw;
    canvas.height = bh;
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(bw, bh);
    const data = image.data;
    for (let i = 0; i < bw * bh; i++) {
      data[i * 4] = clampByte(255 * (0.5 + (dx[i] - bias) / scale));
      data[i * 4 + 1] = clampByte(255 * (0.5 + (dy[i] - bias) / scale));
      data[i * 4 + 2] = 128;
      data[i * 4 + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    return { mapUrl: canvas.toDataURL('image/png'), scale };
  }

  function acquireFilter(key, w, h, radius, pageW, pageH, cfg) {
    let entry = filters.get(key);
    if (entry && entry.node.isConnected) {
      entry.refs++;
      return entry;
    }
    if (entry) filters.delete(key);

    const { mapUrl, scale } = buildDisplacementMap(w, h, radius, pageW, pageH, cfg);
    const id = `liquid-glass-${nextId++}`;
    const filter = document.createElementNS(SVG_NS, 'filter');
    filter.setAttribute('id', id);
    const marginPx = scale / 2 + 3 * cfg.blurRadius * BLUR_STD_PER_RADIUS;
    const mx = (marginPx / w) * 100;
    const my = (marginPx / h) * 100;
    filter.setAttribute('x', `${-mx}%`);
    filter.setAttribute('y', `${-my}%`);
    filter.setAttribute('width', `${100 + 2 * mx}%`);
    filter.setAttribute('height', `${100 + 2 * my}%`);
    filter.setAttribute('color-interpolation-filters', 'sRGB');

    const feImage = document.createElementNS(SVG_NS, 'feImage');
    feImage.setAttribute('href', mapUrl);
    feImage.setAttribute('x', '0');
    feImage.setAttribute('y', '0');
    feImage.setAttribute('width', String(w));
    feImage.setAttribute('height', String(h));
    feImage.setAttribute('preserveAspectRatio', 'none');
    feImage.setAttribute('result', 'map');

    const feDisplacement = document.createElementNS(SVG_NS, 'feDisplacementMap');
    feDisplacement.setAttribute('in', 'SourceGraphic');
    feDisplacement.setAttribute('in2', 'map');
    feDisplacement.setAttribute('scale', String(scale));
    feDisplacement.setAttribute('xChannelSelector', 'R');
    feDisplacement.setAttribute('yChannelSelector', 'G');
    feDisplacement.setAttribute('result', 'displaced');

    const feBlur = document.createElementNS(SVG_NS, 'feGaussianBlur');
    feBlur.setAttribute('in', 'displaced');
    feBlur.setAttribute('stdDeviation', String(cfg.blurRadius * BLUR_STD_PER_RADIUS));

    filter.append(feImage, feDisplacement, feBlur);
    ensureDefs().appendChild(filter);

    entry = { id, node: filter, refs: 1 };
    filters.set(key, entry);
    return entry;
  }

  function releaseKey(key) {
    if (!key) return;
    const entry = filters.get(key);
    if (entry && --entry.refs <= 0) {
      filters.delete(key);
      entry.node.remove();
    }
  }

  function quantize(n, step = 8) {
    return Math.max(step, Math.round(n / step) * step);
  }

  function rebuild(el) {
    const inst = instances.get(el);
    if (!inst || !el.isConnected) return;
    if (el.getAttribute('aria-hidden') === 'true') return;
    const w = Math.round(el.offsetWidth);
    const h = Math.round(el.offsetHeight);
    if (w < 8 || h < 8) return;
    const qw = quantize(w);
    const qh = quantize(h);
    const radius = Math.min(resolveRadius(getComputedStyle(el).borderTopLeftRadius, qw, qh), Math.min(qw, qh) / 2);
    const pageW = quantize(window.innerWidth, 32);
    const pageH = quantize(window.innerHeight, 32);
    const cfg = GLASS_PRESET;
    const key = [qw, qh, Math.round(radius), pageW, pageH].join('|');
    if (key === inst.key) return;
    releaseKey(inst.key);
    const entry = acquireFilter(key, qw, qh, radius, pageW, pageH, cfg);
    inst.key = key;
    el.style.backdropFilter = `url(#${entry.id})`;
  }

  function schedule(el) {
    const inst = instances.get(el);
    if (!inst) return;
    cancelAnimationFrame(inst.handle);
    inst.handle = requestAnimationFrame(() => rebuild(el));
  }

  const resizeObserver = new ResizeObserver((entries) => {
    entries.forEach((e) => schedule(e.target));
  });

  function attach(el) {
    if (instances.has(el)) return;
    instances.set(el, { key: null, handle: 0 });
    resizeObserver.observe(el);
    schedule(el);
  }

  function detach(el) {
    const inst = instances.get(el);
    if (!inst) return;
    cancelAnimationFrame(inst.handle);
    resizeObserver.unobserve(el);
    releaseKey(inst.key);
    instances.delete(el);
    el.style.backdropFilter = '';
  }

  function scan(root) {
    if (root.nodeType !== 1) return;
    if (root.matches('[data-glass]')) attach(root);
    root.querySelectorAll('[data-glass]').forEach(attach);
  }

  function sweep() {
    instances.forEach((_, el) => {
      if (!el.isConnected) detach(el);
    });
  }

  let sweepPending = false;
  const mutationObserver = new MutationObserver((mutations) => {
    for (const m of mutations) {
      m.addedNodes.forEach(scan);
      if (m.removedNodes.length && !sweepPending) {
        sweepPending = true;
        requestAnimationFrame(() => {
          sweepPending = false;
          sweep();
        });
      }
    }
  });

  let resizeDebounce;
  window.addEventListener(
    'resize',
    () => {
      clearTimeout(resizeDebounce);
      resizeDebounce = setTimeout(() => instances.forEach((_, el) => schedule(el)), 220);
    },
    { passive: true }
  );

  function start() {
    const boot = () => {
      scan(document.body);
      mutationObserver.observe(document.body, { childList: true, subtree: true });
    };
    if ('requestIdleCallback' in window) {
      requestIdleCallback(boot, { timeout: 300 });
    } else {
      setTimeout(boot, 50);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }

  window.LiquidGlass = { attach, detach, refresh: schedule };
})();
