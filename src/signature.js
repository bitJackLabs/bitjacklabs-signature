(() => {
  'use strict';

  // Numeric settings are [default, min, max, step]. Host permissions never enter this table.
  const ranges = {
    count: [1050, 250, 1400, 25],
    structure: [76, 45, 95, 1],
    builders: [41, 12, 50, 1],
    destruction: [625, 500, 2500, 25],
    twist: [1.6, 0.2, 2, 0.05],
    reconstruction: [1550, 750, 4000, 25],
    excursion: [1, 0.35, 2, 0.05],
    builderSize: [0.8, 0.5, 2, 0.05],
    intensity: [74, 0, 100, 1],
    duration: [625, 100, 800, 25],
    probability: [83, 0, 100, 1],
    fragments: [5, 2, 10, 1],
    mobileCount: [9, 0, 42, 1],
    mobileDrift: [1, 0.15, 2, 0.05],
    letterSize: [1.32, 0.7, 2, 0.02],
    letterOpacity: [96, 30, 100, 1],
    size: [1.95, 0.8, 3, 0.05],
    distance: [57, 0, 1600, 1],
    padding: [45, 8, 48, 1],
    assembly: [1175, 500, 3200, 25],
    stagger: [70, 0, 75, 1],
    curvature: [1.7, 0, 2, 0.05],
    cohesion: [0.45, 0.4, 2, 0.05],
    pull: [2.5, 0, 2.5, 0.05],
    radius: [96, 8, 96, 1],
    separation: [2.65, 0, 3, 0.05],
    damping: [0.59, 0.55, 1.25, 0.01],
    fontSize: [16, 14, 22, 1],
    reach: [490, 0, 1600, 5],
    dropoff: [2.15, 0.25, 3, 0.05],
    variety: [80, 0, 100, 1],
    returnSpeed: [1.7, 0.5, 2, 0.05],
    pursuitTime: [1.75, 0.5, 6, 0.25],
    gravity: [1.5, 0.35, 2, 0.05],
    horizon: [7.5, 3, 18, 0.5],
    orbit: [2.35, 0, 2.5, 0.05],
    lifetime: [675, 450, 3000, 25],
    dispersal: [1175, 700, 4000, 25],
    strength: [2, 0.5, 2.5, 0.05],
    fade: [75, 10, 85, 1],
    trails: [1.55, 0, 2, 0.05],
    opacity: [94, 20, 100, 1],
    contrast: [0.75, 0, 1.5, 0.05],
    brightness: [80, 0, 100, 1],
    glow: [52, 0, 100, 1],
    halo: [4.75, 1, 8, 0.25]
  };
  const choices = Object.freeze({
    sequence: Object.freeze(['ripple', 'edges', 'sweep', 'scatter']),
    effect: Object.freeze(['silent', 'sparks', 'fire', 'neon', 'fragmentation', 'randomized']),
    palette: Object.freeze(['inherit', 'custom', 'aurora', 'solar', 'random'])
  });
  const defaults = {
    sequence:'edges', effect:'sparks', palette:'random', impactColor:'#80f3e0',
    ink: '#e4f1ff', blue: '#70afff', background: '#202631', text: '#eef4ff',
    shadow: '#10284c', accretion: '#ffd1a2', ejecta: '#9be5ff', core: '#02050b',
    blackHole: true
  };
  for (const [name, range] of Object.entries(ranges)) {
    defaults[name] = range[0];
    Object.freeze(range);
  }
  Object.freeze(ranges);
  Object.freeze(defaults);

  const clamp = (x, low, high) => Math.max(low, Math.min(high, x));
  const smooth = x => {
    x = clamp(x, 0, 1);
    return x * x * (3 - 2 * x);
  };
  const tau = Math.PI * 2;
  const instances = new WeakMap();

  function configure(current, patch) {
    const next = { ...current };
    if (!patch || typeof patch !== 'object') return next;
    for (const key of Object.keys(defaults)) {
      if (!Object.hasOwn(patch,key)) continue;
      const value = patch[key];
      if (Object.hasOwn(choices,key)) {
        if (choices[key].includes(value)) next[key] = value;
      } else if (key === 'blackHole') {
        if (typeof value === 'boolean') next[key] = value;
      } else if (Object.hasOwn(ranges, key)) {
        const [, min, max] = ranges[key];
        if (Number.isFinite(value)) {
          const bounded = clamp(value, min, max);
          const step = ranges[key][3];
          next[key] = Number((min+step*Math.round((bounded-min)/step)).toFixed(4));
        }
      } else if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) {
        next[key] = value;
      }
    }
    return next;
  }

  // Sample the actual glyphs at 4x. A zero-height inline block gives the browser's
  // precise baseline, including the font's leading and any fractional line height.
  function sampleWord(word, box, count) {
    const rect = word.getBoundingClientRect();
    const style = getComputedStyle(word);
    const probe = document.createElement('span');
    probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    word.append(probe);
    const baseline = probe.getBoundingClientRect().top - rect.top;
    probe.remove();

    const scale = 4;
    if ((rect.width + 6) * (rect.height + 6) * scale * scale > 1200000) return [];
    const mask = document.createElement('canvas');
    mask.width = Math.ceil((rect.width + 6) * scale);
    mask.height = Math.ceil((rect.height + 6) * scale);
    const pen = mask.getContext('2d', { willReadFrequently: true });
    pen.scale(scale, scale);
    pen.font = [style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily].join(' ');
    pen.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
    pen.textAlign = style.textAlign;
    const align = { center: 0.5, right: 1, end: 1 }[style.textAlign] || 0;
    pen.fillText(word.textContent, 3 + rect.width * align, 3 + baseline);
    const pixels = pen.getImageData(0, 0, mask.width, mask.height).data;

    // Walk short horizontal bands in ink order. Taking evenly spaced samples
    // across that list preserves small features like the dot above the i.
    const ink = [];
    const row = mask.width * 4;
    for (let i = 3; i < pixels.length; i += 4) {
      // Inset centers by a quarter pixel so the dots don't close the counters.
      if (pixels[i] >= 128 && pixels[i - 4] && pixels[i + 4] &&
          pixels[i - row] && pixels[i + row]) ink.push(i >> 2);
    }
    if (!ink.length) return [];
    const pitch = Math.max(1, Math.round(Math.sqrt(ink.length / count)));
    const band = i => Math.floor(i / mask.width / pitch);
    ink.sort((a, b) => band(a) - band(b) || a % mask.width - b % mask.width);
    const points = [];
    const stride = ink.length / count;
    for (let i = 0; i < count; i++) {
      // Average the central part of each sample to reduce random clumping.
      const center = ink[Math.floor((i + 0.5) * stride)];
      let x = 0, y = 0, n = 0;
      for (let j = Math.floor(i * stride); j < (i + 1) * stride; j++) {
        const pixel = ink[j];
        if (Math.abs(pixel % mask.width - center % mask.width) > pitch) continue;
        x += pixel % mask.width;
        y += Math.floor(pixel / mask.width);
        n++;
      }
      points.push({
        x: rect.left - box.left - 3 + (x / n + 0.5) / scale,
        y: rect.top - box.top - 3 + (y / n + 0.5) / scale
      });
    }
    return points;
  }

  // Only free particles interact with one another. Check nearby grid cells,
  // applying equal and opposite impulses to each pair once.
  function separate(free, grid, amount, dt) {
    if (!amount) return;
    grid.clear();
    const cell = 4;
    for (const p of free) {
      if (p.state !== 'follow' && p.state !== 'local') continue;
      const key = Math.floor(p.x / cell) + 2048 * Math.floor(p.y / cell);
      for (let y = -1; y <= 1; y++) {
        for (let x = -1; x <= 1; x++) {
          let remaining = 12;
          for (let q = grid.get(key + y * 2048 + x); q && remaining--; q = q.next) {
            const dx = p.x - q.x, dy = p.y - q.y;
            const d2 = dx * dx + dy * dy;
            if (d2 >= cell * cell || d2 < 0.0001) continue;
            const impulse = 900 * amount * dt * (1 / Math.sqrt(d2) - 1 / cell);
            p.vx += dx * impulse;
            p.vy += dy * impulse;
            q.vx -= dx * impulse;
            q.vy -= dy * impulse;
          }
        }
      }
      p.next = grid.get(key);
      grid.set(key, p);
    }
  }

  function spring(p, x, y, frequency, damping, dt, travel = 1) {
    const k = frequency * frequency;
    const drag = 2 * damping * frequency;
    const acceleration = 38000*travel, limit = 1250*travel;
    p.vx += clamp(k * (x - p.x) - drag * p.vx, -acceleration, acceleration) * dt;
    p.vy += clamp(k * (y - p.y) - drag * p.vy, -acceleration, acceleration) * dt;
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > limit) {
      p.vx *= limit / speed;
      p.vy *= limit / speed;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  // The fourth argument is a host permission, never part of an exported preset.
  let warned = false;
  let layers = 0, surfaces = 0;
  function permissions(options) {
    if (Array.isArray(options) && !warned) {
      warned = true;
      console.warn('bitJackLabs: element grants retired. Using local territory.');
    }
    const valid = options && typeof options === 'object' && !Array.isArray(options);
    const motion = !valid || options.motion === undefined || options.motion === 'full'
      ? 'full' : 'static';
    const host = valid && options.host !== undefined ? options.host : document.body;
    const z = valid && options.zIndex !== undefined ? options.zIndex : 2;
    const page = valid && options.territory === 'page' && motion === 'full' &&
      Object.keys(options).every(k => ['motion','territory','host','zIndex'].includes(k)) &&
      Number.isInteger(z) && Math.abs(z) <= 100000 && host instanceof HTMLElement &&
      host.isConnected && host.ownerDocument === document;
    return { motion, host, z, page };
  }

  function safeHost(host) {
    if (!host.isConnected) return false;
    for (let el = host; el; el = el.parentElement) {
      const s = getComputedStyle(el);
      if (['transform','perspective','filter','backdropFilter','translate','scale','rotate',
        'clipPath','maskImage'].some(k => s[k] && s[k] !== 'none') ||
        /paint|layout|strict|content/.test(s.contain) || s.contentVisibility === 'auto' ||
        /transform|filter|perspective/.test(s.willChange)) return false;
    }
    return true;
  }

  function raster(canvas, ctx, w, h, budget) {
    const ratio = Math.min(2, devicePixelRatio || 1, Math.sqrt(budget / (w*h)), 8192 / Math.max(w,h));
    const width = Math.max(1, Math.floor(w * ratio)), height = Math.max(1, Math.floor(h * ratio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(width / w, 0, 0, height / h, 0, 0);
  }

  function flightLayer(policy, fail) {
    if (layers >= 3 || !safeHost(policy.host)) return null;
    const canvas = document.createElement('canvas');
    canvas.className = 'bjl-flight';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.zIndex = policy.z;
    let ctx, w, h, dpr;
    function fit() {
      if (!canvas.isConnected || ctx.isContextLost?.()) return false;
      if (w === innerWidth && h === innerHeight && dpr === devicePixelRatio) return true;
      w = innerWidth; h = innerHeight; dpr = devicePixelRatio;
      const r = canvas.getBoundingClientRect();
      if (!w || !h || Math.abs(r.left) > 0.5 || Math.abs(r.top) > 0.5 ||
          Math.abs(r.width-w) > 1 || Math.abs(r.height-h) > 1 ||
          getComputedStyle(canvas).pointerEvents !== 'none') return false;
      raster(canvas, ctx, w, h, 2304000);
      return true;
    }
    try {
      policy.host.append(canvas);
      ctx = canvas.getContext('2d');
      if (!ctx || !fit()) { canvas.remove(); return null; }
    } catch {
      canvas.remove();
      return null;
    }
    layers++;
    canvas.addEventListener('contextlost', fail);
    return {
      ctx, fit,
      remove() {
        layers--;
        canvas.removeEventListener('contextlost', fail);
        canvas.remove();
        canvas.width = canvas.height = 1;
      }
    };
  }

  // Two independent hashes of (epoch, id) give a repeatable, normalized resting
  // place. Only the original 1px fallback surface remains between visits.
  function noise(n) {
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function destination(p, seed) {
    p.u = noise(seed + 2*p.id);
    p.v = noise(seed + 2*p.id + 1);
  }

  // Four cached point sprites. The rim is drawn over the diffuse halo, so its
  // contrast survives on linen. Bright cores remain visible on dark surfaces.
  const tile = 64;
  function buildAtlas(s) {
    const image = document.createElement('canvas');
    image.width = 4*tile;
    image.height = tile;
    const pen = image.getContext('2d');
    const extent = 1 + s.contrast + (s.glow ? s.halo : 0);
    const unit = (tile/2-1)/extent;
    const colors = [s.blue, s.ink, s.accretion, s.ejecta];
    colors.forEach((color,i) => {
      const cx = tile*(i+0.5), cy = tile/2;
      function circle(radius,fill,alpha) {
        pen.globalAlpha = alpha;
        pen.fillStyle = fill;
        pen.beginPath();
        pen.arc(cx,cy,radius*unit,0,tau);
        pen.fill();
      }
      if (s.glow) {
        const halo = pen.createRadialGradient(cx,cy,0,cx,cy,extent*unit);
        halo.addColorStop(0,color);
        halo.addColorStop(0.25,color+'be');
        halo.addColorStop(0.6,color+'41');
        halo.addColorStop(1,color+'00');
        circle(extent,halo,s.glow/100);
      }
      if (s.contrast) circle(1+s.contrast,s.shadow,0.96);
      circle(1,color,1);
      circle(0.74,'#ffffff',s.brightness/100);
    });
    return { image, colors, extent:tile/(2*unit) };
  }

  function mount(root, initial = {}, onStatus = () => {}, options = {}) {
    if (instances.has(root)) return instances.get(root);
    const stage = root.querySelector('.bjl-stage');
    const link = stage.querySelector('.bjl-badge');
    const word = link.querySelector('.bjl-word');
    const canvas = stage.querySelector('canvas');
    // A native type=button can host a preview. Only absolute web links may navigate.
    if (!(link instanceof HTMLButtonElement && link.type === 'button')) {
      let url;
      try { url = new URL(link.getAttribute('href')); } catch { /* Reject relative URLs. */ }
      if (!(link instanceof HTMLAnchorElement) || !url || !['http:', 'https:'].includes(url.protocol)) {
        link.removeAttribute('href');
        throw new TypeError('Use an absolute HTTP(S) URL.');
      }
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }

    // A CMS may clone an already mounted link mid-cycle. Drop the copied mask
    // and transient label fade before applying this instance's own motion policy.
    const copy = link.querySelector(':scope > .bjl-surface');
    if (copy && link.classList.contains('bjl-host')) {
      copy.replaceWith(...copy.childNodes);
      link.classList.remove('bjl-host');
      word.style.removeProperty('--bjl-opacity');
    }
    const policy = permissions(options);
    const fine = matchMedia('(hover: hover) and (pointer: fine), (any-hover: hover) and (any-pointer: fine)');
    const coarse = matchMedia('(pointer: coarse)');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const events = new AbortController();
    const pointer = { x:0, y:0 };
    const grid = new Map(), particles = [], free = [];
    const properties = ['--bjl-padding','--bjl-size','--bjl-background','--bjl-text','--bjl-blue'];
    const original = properties.map(k => stage.style.getPropertyValue(k));
    let config = configure(defaults,initial), phase = 'dormant';
    let box, badge, ctx, layer, atlas, resize, intersection, removal;
    let frame = 0, last = 0, age = 0, clock = 0, replay = false;
    let frames = 0, sample = 0, fps = null, following = 0, absorbed = 0;
    let visible = false, suspended = false, disposed = false, failed = false;
    let skin, badgeMap, ambient = 0, inside = false, mobileTime = 0;
    let accepted = 0, spent = 0, frameQuota = 0, effects = [];
    let dirty = true, geometry = '', density = 1, lettering = 0, held = false;
    let epoch = Math.floor(Math.random()*4294967296), spin = 0, disk = 0, heat = 0;
    let cx = 0, cy = 0, width = 0, height = 0, aimX = 0, aimY = 0;

    const active = () => phase !== 'dormant';
    const allowed = () => !disposed && !failed && !suspended && !document.hidden &&
      policy.motion === 'full' && fine.matches && !reduce.matches && root.isConnected && !!canvas;
    const distance = () => Math.hypot(Math.max(0, badge.left-pointer.x, pointer.x-badge.right),
      Math.max(0, badge.top-pointer.y, pointer.y-badge.bottom));
    const listeners = new Set([onStatus]);
    function report() {
      const state = { phase: failed || policy.motion === 'static' || reduce.matches ? 'static' : ambient ? 'ambient' : phase,
        running:active() || !!ambient, count:ambient ? config.mobileCount : config.count, following, fps, absorbed,
        restored:badgeMap?.restored || 0, regions:badgeMap?.cells.length || 0, impacts:effects.length };
      for (const listener of listeners) {
        try { listener(state); } catch { /* Diagnostics are optional. */ }
      }
    }
    function enter(next, keepTime = false) {
      if (phase === next) return;
      phase = next;
      if (!keepTime) age = 0;
      report();
    }
    function cancel() {
      cancelAnimationFrame(frame);
      clearTimeout(ambient);
      ambient = 0;
      restoreSurface();
      effects.length = accepted = spent = 0;
      word.style.removeProperty('--bjl-opacity');
      frame = last = age = clock = frames = sample = following = absorbed = 0;
      disk = heat = lettering = 0;
      held = replay = false;
      fps = atlas = null;
      geometry = '';
      phase = 'dormant';
      grid.clear();
      particles.length = free.length = 0;
      if (layer) layer.remove();
      else if (ctx) {
        surfaces--;
        canvas.width = canvas.height = 1;
      }
      ctx = layer = null;
    }
    function interrupt() {
      cancel();
      report();
    }
    function detach() {
      events.abort();
      resize?.disconnect();
      intersection?.disconnect();
      removal?.disconnect();
    }
    function fail() {
      if (failed || disposed) return;
      failed = true;
      detach();
      cancel();
      if (canvas) canvas.hidden = true;
      try { report(); } catch { /* Subscriber may have failed. */ }
    }
    const guard = fn => (...args) => {
      if (disposed || failed) return;
      try { return fn(...args); } catch { fail(); }
    };
    function listen(target,type,handler,capture = false) {
      target.addEventListener(type,guard(handler),{ passive:true, capture, signal:events.signal });
    }
    function measure() {
      const prevX = cx, prevY = cy;
      box = stage.getBoundingClientRect();
      badge = link.getBoundingClientRect();
      dirty = false;
      visible = badge.width > 0 && badge.height > 0 && box.width > 0 && box.height > 0 &&
        badge.bottom > 0 && badge.top < innerHeight && badge.left < innerWidth && badge.right > 0;
      cx = badge.left + badge.width/2;
      cy = badge.top + badge.height/2;
      width = layer ? innerWidth : box.width;
      height = layer ? innerHeight : box.height;
      // Settled lettering and the accretion disk travel with the document.
      // Particles flying through the viewport keep their client coordinates.
      if (active() && (prevX !== cx || prevY !== cy)) {
        for (const p of particles) {
          if (!layer || p.state === 'ring' || p.state === 'absorbed' || (p.target && p.state === 'local')) {
            p.x += cx-prevX; p.y += cy-prevY;
            p.fromX += cx-prevX; p.fromY += cy-prevY;
          }
        }
      }
    }

    function prepare() {
      if (!ctx) {
        if (policy.page) layer = flightLayer(policy,fail);
        if (layer) {
          ctx = layer.ctx;
          width = innerWidth; height = innerHeight;
        } else {
          if (surfaces >= 12) throw Error('Canvas budget reached');
          ctx = canvas.getContext('2d');
          if (!ctx) throw Error('Canvas unavailable');
          surfaces++;
        }
      }
      if (!layer) raster(canvas,ctx,width,height,300000);
      if (!atlas) atlas = buildAtlas(config);
      const style = getComputedStyle(word), r = word.getBoundingClientRect();
      const key = [box.width,box.height,r.width,r.height,r.left-box.left,r.top-box.top,
        style.font,style.letterSpacing,word.textContent,config.count,config.structure,config.letterSize].join('/');
      if (geometry === key) return;
      const n = Math.round(config.count*config.structure/100);
      const targets = sampleWord(word,box,n);
      if (!targets.length) throw Error('Empty glyph mask');
      density = n*config.letterSize**2 / Math.max(1,r.width*r.height);
      geometry = key;
      const fresh = !particles.length;
      if (fresh) {
        spin = noise(epoch ^ 713)*tau;
        for (let id=0; id<config.count; id++) {
          const seed = noise(epoch ^ (id+9876)), tint = noise(epoch ^ (id+4352));
          const p = { id, seed, tint, angle:tau*noise(epoch ^ (id+6144)),
            speed:1.3+2.8*seed, orbit:7+38*tint,
            size:0.76+noise(epoch ^ (id+12042))*0.58,
            mobility:seed<0.24 ? 0.4+tint*0.5 : 0.015,
            x:0,y:0,vx:0,vy:0,alpha:0,state:'sleep',target:null,next:null };
          destination(p,epoch);
          p.x = (layer ? 0 : box.left) + width*p.u;
          p.y = (layer ? 0 : box.top) + height*p.v;
          particles.push(p);
        }
      }
      free.length = 0;
      for (const p of particles) {
        p.target = targets[p.id-config.count+n] || null;
        if (!p.target) free.push(p);
      }
    }

    function awaken() {
      prepare();
      following = absorbed = 0;
      held = true;
      aimX = pointer.x;
      aimY = pointer.y;
      for (const p of particles) {
        // Interrupt any leg in place, including a partly absorbed spiral.
        p.fromX = p.x;
        p.fromY = p.y;
        p.was = p.alpha;
        p.turn = Math.sin(p.angle+spin)*0.22*config.curvature;
        p.start = (p.was ? 0 : config.stagger/100)*p.seed*0.72;
        p.duration = (1-p.start)*(0.68+0.32*p.tint);
        p.state = 'wake';
        p.vx = p.vy = 0;
      }
      enter('awakening');
      if (!frame && active()) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }

    function rejoin() {
      // No new field, no departure from ink, no loss of momentum.
      restoreSurface();
      absorbed = 0;
      aimX = pointer.x; aimY = pointer.y;
      held = true;
      following = 0;
      for (const p of particles) {
        p.state = 'local';
        p.cell = null;
      }
      enter('active');
    }

    function disengage() {
      if (!held || replay) return;
      held = false;
    }
    function move(e) {
      if (!allowed() || replay || !e.isTrusted || !e.isPrimary || e.pointerType !== 'mouse' ||
          e.sourceCapabilities?.firesTouchEvents || e.buttons) return;
      if (dirty || e.composedPath().includes(link)) measure();
      if (!visible) return;
      pointer.x = e.clientX; pointer.y = e.clientY;
      if (distance() > config.distance) { disengage(); return; }
      if (held) return;
      measure();
      if (!visible || distance() > config.distance) return;
      if (phase === 'awakening' || phase === 'assembly' || phase === 'active') held = true;
      else if (phase === 'pursuit' || phase === 'return' ||
          (phase === 'collapse' && !badgeMap?.cut)) rejoin();
      else if (badgeMap) held = true; // One coalesced request. Never rewind a cut surface.
      else awaken();
    }

    function gather(dt) {
      const s = config;
      const t = phase === 'active' ? 1 : Math.min(1,age/s.assembly);
      if (t >= 0.48 && phase === 'awakening') enter('assembly',true);
      const attract = layer ? Math.min(1,s.pull*1.2) :
        smooth(1-distance()/Math.max(1,s.padding))*Math.min(1,s.pull*1.2);
      const x = cx + (pointer.x-cx)*attract;
      const y = cy + (pointer.y-cy)*attract;
      aimX += (x-aimX)*Math.min(1,dt*18);
      aimY += (y-aimY)*Math.min(1,dt*18);
      const letters = smooth((t-0.65)/0.35);
      lettering = phase === 'active' ? Math.min(1,lettering+dt*4) : Math.max(lettering-dt*3,letters);
      disk = Math.max(0,disk-dt*4);
      heat = Math.max(0,heat-dt*6);
      for (const p of particles) {
        const a = p.angle + clock*p.speed;
        let tx,ty;
        if (p.target) {
          tx = box.left+p.target.x;
          ty = box.top+p.target.y;
          const dx = pointer.x-tx, dy = pointer.y-ty;
          const field = Math.max(0,1-(dx*dx+dy*dy)/(s.radius*s.radius));
          const tug = Math.min(1.35/(5+Math.sqrt(dx*dx+dy*dy)),letters*field*field*s.pull*p.mobility*0.07/s.cohesion);
          tx += (dx+4*Math.cos(a))*tug;
          ty += (dy+4*Math.sin(a))*tug;
        } else {
          const r = p.orbit*(1+0.24*Math.sin(a*1.7));
          tx = aimX+r*Math.cos(a);
          ty = aimY+r*Math.sin(a);
        }
        const alpha = p.target ? 1 : 0.53+0.46*p.tint;
        if (p.state === 'wake') {
          const u = clamp((t-p.start)/p.duration,0,1);
          const f = smooth(u), arc = 4*f*(1-f)*p.turn;
          const dx = tx-p.fromX, dy = ty-p.fromY;
          p.x = p.fromX+f*dx-arc*dy;
          p.y = p.fromY+f*dy+arc*dx;
          p.alpha = p.was+(alpha-p.was)*smooth(u*5);
          if (u >= 1) p.state = 'local';
        } else {
          p.alpha += (alpha-p.alpha)*Math.min(1,dt*9);
          spring(p,tx,ty,p.target ? 26*Math.sqrt(s.cohesion) : 9+10*s.pull,s.damping,dt);
        }
      }
      if (t < 1) return;
      if (held) enter('active');
      else depart();
    }

    function depart() {
      if (!layer || !config.pull || !config.reach) { enter('return'); return; }
      const spread = 0.28+0.70*config.variety/100;
      for (const p of free) {
        p.state = 'follow';
        p.interest = config.pursuitTime*(1+spread*(2*p.seed-1));
      }
      following = free.length;
      enter('pursuit');
    }

    function home(p,dt) {
      const s = config;
      p.state = 'return';
      const a = p.angle+clock*(0.55+p.tint)*s.orbit;
      const r = (16+46*p.seed)*(0.82+0.18*Math.cos(p.angle*3));
      const dx = cx+r*Math.cos(a)-p.x;
      const dy = cy+r*0.56*Math.sin(a)-0.17*r*Math.cos(a)-p.y;
      const turn = (p.tint-0.5)*(0.15+0.003*s.variety)*Math.min(1,(dx*dx+dy*dy)/6400);
      spring(p,p.x+dx-dy*turn,p.y+dy+dx*turn,(12+6*p.seed)*s.returnSpeed,0.55+s.damping*0.55,dt);
      p.alpha += (0.47+0.46*p.tint-p.alpha)*Math.min(1,dt*8);
      return dx*dx+dy*dy < 36*36;
    }

    function pursue(dt) {
      const s = config;
      const d = distance();
      const loss = 1+s.dropoff*(d/Math.max(1,s.reach))**1.35;
      // Long diagonal moves need more speed before the distance budget expires.
      // Keep the normal near-badge response and individual lag.
      const travel = 1+2.4*smooth((d-100)/880);
      following = 0;
      for (const p of free) {
        if (p.state !== 'follow' || (p.interest -= dt*loss) <= 0) {
          home(p,dt);
          continue;
        }
        following++;
        const a = p.angle+clock*p.speed;
        const tail = smooth(p.interest/0.18);
        const orbit = p.orbit*(1.12+0.24*Math.sin(a*1.5))/Math.sqrt(0.55+s.pull*0.4);
        const rate = (7+s.pull*7)*(0.8+0.35*p.tint);
        spring(p,pointer.x+orbit*Math.cos(a),pointer.y+orbit*Math.sin(a),
          rate*(0.42+0.58*tail),s.damping,dt,1+(travel-1)*(0.74+0.4*p.tint));
      }
      // Hold the lettering as a landmark until the last wanderer turns.
      for (const p of particles) {
        if (p.target) spring(p,box.left+p.target.x,box.top+p.target.y,22,0.9,dt);
      }
      if (!following || !s.reach || !s.pull) {
        following = 0;
        enter('return');
      }
    }

    // Only the skin is clipped. The host remains the original focusable hit target.
    function makeSurface() {
      if (skin) return;
      skin = document.createElement('span');
      skin.className = 'bjl-surface';
      skin.append(...link.childNodes);
      link.append(skin);
      link.classList.add('bjl-host');
    }
    function restoreSurface() {
      if (skin) skin.style.removeProperty('clip-path');
      badgeMap = null;
    }

    // Each builder owns one slightly irregular, overlapping patch of the actual
    // HTML surface. Common winding makes the path a union without hairline seams.
    function planBadge() {
      if (!CSS.supports('clip-path','path("M0 0H1V1Z")')) throw Error('Clipping unavailable');
      const s = config;
      const n = Math.min(360,Math.round(particles.length*s.builders/100));
      const rows = Math.max(2,Math.round(Math.sqrt(n*badge.height/badge.width)));
      const cols = Math.floor(n/rows);
      const cells = [];
      const lead = s.lifetime*0.38;
      badgeMap = { cells, rows, cols, cut:0, restored:0, lead, tear:s.destruction,
        infall:lead+s.destruction+Math.max(210,s.lifetime*0.28),
        rebuild:s.reconstruction, dirty:false };
      for (let i=0; i<cols*rows; ++i) {
        const col = i%cols, row = Math.floor(i/cols);
        const j = noise(epoch+i+3105), k = noise(epoch+i+9008);
        const u = (col+0.5+(j-0.5)*0.4)/cols;
        const v = (row+0.5+(k-0.5)*0.4)/rows;
        const d = Math.hypot((u-0.5)*1.68,(v-0.5)*1.08);
        const winding = Math.sin(Math.atan2(v-0.5,u-0.5)*3+d*7+spin);
        const order = s.sequence === 'scatter' ? k : s.sequence === 'edges' ? 1-d :
          s.sequence === 'sweep' ? u : d;
        const cell = { u,v,col,row,j,k,
          cutAt: lead+s.destruction*0.74*clamp(d*0.78+j*0.16+0.08*winding,0,1),
          due: s.reconstruction*(0.22+0.78*(0.86*order+0.14*j)),
          on:true };
        cells.push(cell);
        particles[Math.floor(i*particles.length/(cols*rows))].cell = cell;
      }
      resizeMap();
    }

    function resizeMap() {
      const m = badgeMap;
      m.w = badge.width; m.h = badge.height;
      // The clip path uses untransformed CSS pixels, particles use client pixels.
      const style = getComputedStyle(skin);
      const w = parseFloat(style.width), h = parseFloat(style.height);
      if (!(w>0 && h>0 && w<=1024 && h<=512)) throw Error('Invalid surface');
      const dx = w/m.cols, dy = h/m.rows;
      for (const c of m.cells) {
        c.x = (c.u-0.5)*m.w; c.y = (c.v-0.5)*m.h;
        const x = c.col*dx, y = c.row*dy;
        const l = Math.floor(x-0.8), r = Math.ceil(x+dx+0.8);
        const t = Math.floor(y-0.8), b = Math.ceil(y+dy+0.8);
        const mx = Math.round(c.u*w), my = Math.round(c.v*h);
        c.path = 'M'+l+' '+t+'L'+mx+' '+(t-Math.round(c.j*2))+' '+r+' '+t+
          ' '+(r+Math.round(c.k*2))+' '+my+' '+r+' '+b+' '+mx+' '+(b+1)+' '+l+' '+b+'Z';
      }
      m.dirty = true;
    }
    function reveal() {
      const m = badgeMap;
      if (!m.dirty) return;
      let path = '';
      for (const c of m.cells) if (c.on) path += c.path;
      if (m.restored === m.cells.length || !m.cut) skin.style.removeProperty('clip-path');
      else {
        skin.style.clipPath = path ? 'path("'+path+'")' : 'inset(50%)';
        if (!skin.style.clipPath) throw Error('Invalid badge clip');
      }
      m.dirty = false;
    }
    function consume() {
      const m = badgeMap;
      for (const c of m.cells) {
        if (!c.on || age < c.cutAt) continue;
        c.on = false;
        m.cut++;
        m.dirty = true;
      }
      reveal();
    }
    function paintShards() {
      const m = badgeMap, s = config;
      for (const c of m.cells) {
        const u = (age-c.cutAt)/(m.tear*0.26);
        if (u<0 || u>=1) continue;
        const a = u*u*(2.5+c.k*2.7)*s.twist;
        const f = 1-smooth(u), sn = f*Math.sin(a), cs = f*Math.cos(a);
        const x = cx+cs*c.x-sn*c.y, y = cy+cs*c.y+sn*c.x*0.53;
        const r = (0.9+c.j*1.75)*(1-u);
        ctx.globalAlpha = 0.83*f;
        ctx.fillStyle = c.k<0.36 ? s.accretion : c.j<0.5 ? s.ink : s.blue;
        ctx.beginPath();
        ctx.moveTo(x+cs*r,y+sn*r);
        ctx.lineTo(x-sn*r,y+cs*r);
        ctx.lineTo(x-cs*r*2,y-sn*r*2);
        ctx.fill();
      }
    }
    function build(p) {
      const c = p.cell, m = badgeMap;
      const u = clamp(age/c.due,0,1);
      // Builders leave with the explosion, arc past the badge and spiral back.
      const r = Math.sin(Math.PI*u)*(26+65*c.k)*config.excursion;
      const a = Math.atan2(c.y,c.x)+(1-u)*(0.65+c.j*1.9);
      const f = smooth(u);
      p.x = cx+c.x*f+r*Math.cos(a);
      p.y = cy+c.y*f+r*Math.sin(a)*0.78;
      p.alpha = smooth(u*10)*(0.42+0.45*p.tint);
      if (u<1 && age<m.rebuild) return;
      p.x = cx+c.x; p.y = cy+c.y;
      p.alpha = 0;
      p.state = 'transferred';
      c.on = true;
      m.restored++;
      m.dirty = true;
      impact(c,p.tint);
    }

    // A second, independent budget. No secondary can emit another secondary.
    function impact(cell,tint) {
      const s = config;
      if (s.effect==='silent' || !s.intensity || !frameQuota || effects.length>=20 ||
          noise(epoch+cell.row*97+cell.col+71)>=s.probability/100) return;
      for (const e of effects) {
        if (clock-e.birth<0.09 && (cell.x-e.cell.x)**2+(cell.y-e.cell.y)**2<121) return;
      }
      const kind = s.effect==='randomized' ? choices.effect[1+Math.floor(cell.j*4)] : s.effect;
      const count = kind==='fragmentation' ? s.fragments : kind==='sparks' ? 4 : 1;
      if (spent+count>80) return;
      const swatches = s.palette==='custom' ? [s.impactColor] :
        s.palette==='solar' ? ['#ffe596','#ff8558','#ffb64e'] :
        s.palette==='aurora' ? ['#86ffe4','#86caff','#d7a3ff'] :
        s.palette==='random' ? ['#81fff0','#ff967b','#ffe8ae','#a59eff','#98ceff','#ff98bf'] :
        [tint>0.5 ? s.ink : s.accretion];
      const color = swatches[Math.floor(cell.k*swatches.length)];
      effects.push({cell,kind,count,color,birth:clock,time:s.duration/1000,power:s.intensity/100});
      spent += count;
      accepted++;
      frameQuota--;
    }

    function paintImpacts() {
      const pen = ctx;
      pen.save();
      for (let i=effects.length-1;i>=0;i--) {
        const e = effects[i], t = (clock-e.birth)/e.time;
        if (t>=1) {
          spent -= e.count;
          effects[i] = effects[effects.length-1];
          effects.pop();
          continue;
        }
        const x = cx+e.cell.x, y = cy+e.cell.y;
        const alpha = e.power*(1-smooth(t))*(0.42+0.58*smooth(t*6));
        const r = (4+8*e.power)*(0.52+0.48*smooth(t*3));
        pen.globalAlpha = alpha*0.94;
        pen.fillStyle = pen.strokeStyle = e.color;
        if (e.kind==='neon') {
          const pulse = pen.createRadialGradient(x,y,0,x,y,r);
          pulse.addColorStop(0,e.color);
          pulse.addColorStop(0.48,e.color+'a0');
          pulse.addColorStop(1,e.color+'00');
          pen.fillStyle = pulse;
          pen.fillRect(x-r,y-r,r*2,r*2);
          pen.lineWidth = 0.9;
          pen.beginPath(); pen.arc(x,y,r*(0.32+0.58*t),0,tau); pen.stroke();
        } else if (e.kind==='fire') {
          const rise = y-t*8;
          for (let j=0;j<3;j++) {
            const w = (3.8-j)*e.power*(1-t*0.68);
            const h = (1.7-j*0.39)*r;
            const lean = Math.sin(t*8+e.cell.k*tau+j)*h*0.24;
            pen.fillStyle = j===2 ? '#fff2c9' : e.color;
            pen.globalAlpha = alpha*(0.48+j*0.24);
            pen.beginPath();
            pen.moveTo(x-w,rise);
            pen.bezierCurveTo(x-w*1.8,rise-h*0.43,x+lean*1.6,rise-h*0.54,x+lean,rise-h);
            pen.bezierCurveTo(x+lean+w,rise-h*0.43,x+w*2,rise-h*0.6,x+w,rise);
            pen.quadraticCurveTo(x,rise+w*1.5,x-w,rise);
            pen.fill();
          }
        } else {
          for (let j=0;j<e.count;j++) {
            const sparks = e.kind==='sparks';
            const a = sparks ? -2.82+j*0.74+e.cell.k*0.35 : j*tau/e.count+e.cell.j*tau;
            const d = (1-(1-t)**2)*r*(0.9+0.55*Math.sin(j*4+e.cell.k*6));
            const vx = Math.cos(a), vy = Math.sin(a);
            const px = x+vx*d, py = y+vy*d+(sparks?15:4)*t*t;
            pen.beginPath();
            pen.moveTo(px,py);
            if (sparks) {
              pen.lineWidth = 1.6-1.1*t;
              pen.lineTo(px-vx*(4-3*t),py-vy*(4-3*t)-4*t);
              pen.stroke();
            } else {
              const size = (1-t)*3.2, dx = size*Math.cos(a+7*t), dy = size*Math.sin(a+7*t);
              pen.lineTo(px+dx,py+dy);
              pen.lineTo(px-dy,py+dx);
              pen.fill();
            }
          }
        }
      }
      pen.restore();
    }

    function collect(dt) {
      lettering = Math.max(0,lettering-dt*4);
      let arrived = true;
      for (const p of particles) if (!home(p,dt)) arrived = false;
      disk = smooth(age/560)*0.48;
      if (age < 370/config.returnSpeed || (!arrived && age < 3300)) return;
      for (const p of particles) {
        // Undo the projection once. Infall below is integrated in the inclined plane.
        const x = p.x-cx, y = (p.y-cy+0.17*x)/0.56;
        p.radial = Math.hypot(x,y);
        p.angle0 = Math.atan2(y,x);
        p.state = 'ring';
      }
      planBadge();
      enter('collapse');
    }

    function collapse(dt) {
      const s = config, t = Math.min(1,age/badgeMap.infall);
      consume();
      disk = (0.48+0.52*smooth(t*3.2))*(1-smooth((t-0.83)/0.17));
      heat = smooth((t-0.85)/0.15);
      for (const p of particles) {
        if (p.state === 'absorbed') continue;
        const u = Math.min(1,t/(0.62+0.32*p.tint));
        // Accelerate inward. Conservation of angular momentum is softened
        // near the horizon to bound angular speed even at the smallest radius.
        const f = smooth(u)**(1.25/s.gravity);
        const r = p.radial*(1-f);
        const omega = Math.min(31,470/(r+9))*s.orbit*(0.64+0.42*p.seed);
        p.angle0 += dt*omega;
        const x = r*Math.cos(p.angle0), y = r*Math.sin(p.angle0);
        p.x = cx+x;
        p.y = cy+0.56*y-0.17*x;
        p.alpha = (0.48+0.45*p.tint)*(0.84+0.16*Math.sin(p.angle0));
        if (r <= s.horizon*disk*0.7 || u === 1) {
          p.state = 'absorbed';
          p.alpha = 0;
          absorbed++;
        }
      }
      if (t < 1) return;
      epoch = (epoch+0x9e3779b9) >>> 0;
      for (const p of particles) {
        destination(p,epoch);
        p.turn = (p.tint-0.5)*0.38*s.curvature;
        p.start = 0.09*p.seed*p.seed;
        p.duration = (1-p.start)*(0.65+0.35*noise(epoch ^ (p.id+3501)));
        p.state = p.cell ? 'builder' : 'out';
      }
      enter('redistribution');
    }

    function scatter() {
      const s = config, t = Math.min(1,age/s.dispersal);
      heat = 1-smooth(t/0.19);
      const ox = layer ? 0 : box.left, oy = layer ? 0 : box.top;
      for (const p of particles) {
        if (p.cell) {
          if (p.state === 'builder') build(p);
          continue;
        }
        const u = clamp((t-p.start)/p.duration,0,1);
        // A short acceleration out of the core, then coast into the next
        // normalized field. Each particle fades on its own arrival clock.
        const v = u<0.09 ? u*u/0.18 : u-0.045;
        const f = 1-(1-v/0.955)**(1.3+s.strength*(0.8+p.seed*0.48));
        const dx = ox+width*p.u-cx, dy = oy+height*p.v-cy;
        const bend = 4*f*(1-f)*p.turn;
        p.x = cx+f*dx-dy*bend;
        p.y = cy+f*dy+dx*bend;
        p.alpha = (0.65+0.35*p.tint)*smooth(u*22)*smooth((1-u)*100/s.fade);
      }
      // A missing builder must never strand a partially clipped native link.
      if (age >= badgeMap.rebuild && badgeMap.restored !== badgeMap.cells.length) return fail();
      reveal();
      if (t >= 1 && badgeMap.restored === badgeMap.cells.length && !effects.length) {
        if (held && !replay) rejoin();
        else interrupt();
      }
    }

    function nucleus() {
      const s = config, r = s.horizon*disk;
      ctx.save();
      ctx.translate(cx,cy);
      ctx.rotate(-0.17);
      if (r > 0.1 && s.blackHole) {
        const halo = ctx.createRadialGradient(0,0,r,0,0,r*3.3);
        halo.addColorStop(0,s.accretion+'ec');
        halo.addColorStop(0.22,s.blue+'89');
        halo.addColorStop(1,s.blue+'00');
        ctx.globalAlpha = Math.min(1,r/2);
        ctx.fillStyle = halo;
        ctx.fillRect(-r*3.3,-r*3.3,r*6.6,r*6.6);
        ctx.beginPath();
        ctx.arc(0,0,r,0,tau);
        ctx.fillStyle = s.core;
        ctx.fill();
        ctx.strokeStyle = s.ink;
        ctx.lineWidth = Math.min(1.1,r*0.38);
        ctx.stroke();
        // Flare along the front edge and a foreshortened arc above the rim.
        for (let i=0; i<6; i++) {
          const a = spin*(1.3+i*0.07)+i*2.4;
          ctx.lineWidth = i<3 ? 1.15 : 0.7;
          ctx.strokeStyle = i%2 ? s.ink : s.accretion;
          ctx.globalAlpha = Math.min(0.92,r/5)*(1-i/9);
          ctx.beginPath();
          ctx.ellipse(0,0,r*(2.1+i*0.35),r*(0.41+i*0.11),0,a,a+1.9);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.ellipse(0,0,r*1.58,r*1.37,0,Math.PI*1.04,Math.PI*1.96);
        ctx.strokeStyle = s.accretion;
        ctx.globalAlpha = 0.92*disk;
        ctx.stroke();
      }
      if (heat > 0) {
        const radius = 15+20*heat;
        const glow = ctx.createRadialGradient(0,0,0,0,0,radius);
        glow.addColorStop(0,s.ink);
        glow.addColorStop(0.2,s.accretion+'d0');
        glow.addColorStop(1,s.ejecta+'00');
        ctx.globalAlpha = heat;
        ctx.fillStyle = glow;
        ctx.fillRect(-radius,-radius,radius*2,radius*2);
      }
      ctx.restore();
    }

    function draw(elapsed) {
      const s = config, pen = ctx;
      if (!layer) pen.save();
      pen.clearRect(0,0,width,height);
      if (!layer) pen.translate(-box.left,-box.top);
      const sparse = Math.max(0.8*(1-smooth(density/0.35)),1-s.letterOpacity/100);
      word.style.setProperty('--bjl-opacity',String(1-(1-sparse)*smooth(lettering)));
      for (const p of particles) {
        if (p.alpha <= 0.001) continue;
        const x = p.x, y = p.y;
        const edge = layer ? 1 : smooth(Math.min(x-box.left,box.right-x,y-box.top,box.bottom-y)/9);
        if (!edge) continue;
        const letter = p.target && (p.state === 'local' || p.state === 'wake') ?
          1-smooth((Math.hypot(x-box.left-p.target.x,y-box.top-p.target.y)-3)/20) : 0;
        const radius = s.size*p.size*0.56;
        if (letter) {
          pen.globalAlpha = p.alpha*edge*letter*s.letterOpacity/100;
          pen.fillStyle = p.tint>0.085 ? s.ink : s.blue;
          pen.beginPath();
          pen.arc(x,y,s.letterSize*(0.45+0.05*p.size),0,tau);
          pen.fill();
          if (letter >= 1) continue;
        }
        const ring = p.state === 'ring' || p.state === 'return';
        const i = p.state === 'builder' ? (p.tint>0.5 ? 1 : 2) : ring && p.seed>0.42 ? 2 : p.state==='out' && p.tint>0.34 ? 3 :
          p.tint>0.81 ? 1 : 0;
        // Let the name and anything under the user's pointer show through.
        const cluster = p.state === 'follow' || p.state === 'local';
        const clearance = cluster ? smooth((Math.abs(y-cy)-5)/17) : 1;
        const inBadge = cluster ? 1-smooth((Math.abs(x-cx)-badge.width/2)/22) : 0;
        const veil = cluster ? (0.82-0.78*inBadge*(1-clearance)) : 1;
        const builder = p.state === 'builder';
        // Keep each small impact legible among hundreds of overlapping halos.
        // Limit both its incoming sprite footprint and its trail at high density.
        const raw = radius*atlas.extent*(builder ? s.builderSize : ring ? 0.78 : cluster ? 0.77 : 1);
        const cap = builder ? 3+2.5*s.builderSize : ring ? 7.5 : p.state==='out' ? 12 : 15;
        const r = Math.min(raw,cap);
        const exposure = Math.max(0.52,r/raw);
        const alpha = p.alpha*edge*veil*(1-letter)*s.opacity/100*exposure;
        const dx = p.prevX-x, dy = p.prevY-y;
        if (s.trails && p.seed>0.62 && dx*dx+dy*dy>1 && p.state !== 'local') {
          const length = Math.min(12/elapsed*s.trails,18/Math.hypot(dx,dy));
          pen.globalAlpha = alpha*0.54;
          pen.strokeStyle = atlas.colors[i];
          pen.lineWidth = builder ? Math.min(1,radius) : radius;
          pen.beginPath();
          pen.moveTo(x,y);
          pen.lineTo(x+dx*length,y+dy*length);
          pen.stroke();
        }
        pen.globalAlpha = alpha;
        pen.drawImage(atlas.image,i*tile,0,tile,tile,x-r,y-r,2*r,2*r);
      }
      pen.globalAlpha = 1;
      if (phase === 'collapse') paintShards();
      if (disk || heat) nucleus();
      if (effects.length) paintImpacts();
      if (!layer) pen.restore();
    }

    function step(dt) {
      clock += dt;
      age += dt*1000;
      spin += dt*config.orbit*5;
      if (replay) {
        const t = smooth((clock-config.assembly/1000-0.48)/0.85);
        pointer.x = cx+badge.width*0.17+(innerWidth*0.24-cx)*t;
        pointer.y = cy+(innerHeight*0.28-cy)*t-38*Math.sin(t*Math.PI);
        if (t>0.02) held = false;
      }
      if (phase === 'collapse') collapse(dt);
      else if (phase === 'redistribution') scatter();
      else if (phase === 'return') collect(dt);
      else if (phase === 'pursuit') pursue(dt);
      else gather(dt);
      if ((held && !badgeMap) || following) separate(free,grid,config.separation,dt);
    }
    const tick = guard(now => {
      if (!root.isConnected) return destroy();
      if (!allowed()) return interrupt();
      measure();
      if (!visible) return interrupt();
      if ((layer && !layer.fit()) || ctx.isContextLost?.()) return fail();
      if (held && !replay && distance() > config.distance) disengage();
      const elapsed = clamp(now-last,1,65);
      frameQuota = 3;
      if (badgeMap && (Math.abs(badge.width-badgeMap.w)>0.5 || Math.abs(badge.height-badgeMap.h)>0.5)) {
        resizeMap();
      }
      last = now;
      frames++;
      if (!sample) sample = now;
      else if (now-sample >= 450) {
        fps = Math.round(frames*1000/(now-sample));
        frames = 0; sample = now;
        report();
      }
      for (const p of particles) { p.prevX = p.x; p.prevY = p.y; }
      let delta = elapsed/1000;
      while (delta>0 && active()) {
        // Only spring integration benefits from substeps.
        const dt = phase==='redistribution' || phase==='collapse' ? delta : Math.min(0.008,delta);
        step(dt);
        delta -= dt;
      }
      if (active() && !disposed && !failed) {
        draw(elapsed);
        frame = requestAnimationFrame(tick);
      }
    });

    // Touch-only visitors get a small time-parametric orbit. No gesture changes
    // its phase and no desktop particle records, geometry or atlas are allocated.
    const mobile = () => coarse.matches && !fine.matches;
    const canDrift = () => mobile() && policy.motion==='full' && !reduce.matches &&
      config.mobileCount && inside && !document.hidden && !suspended && root.isConnected;
    const drift = guard(() => {
      ambient = 0;
      if (!canDrift()) return interrupt();
      measure();
      if (!visible) return interrupt();
      if (!ctx) {
        if (surfaces>=12) throw Error('Canvas budget reached');
        ctx = canvas.getContext('2d');
        if (!ctx) throw Error('Canvas unavailable');
        surfaces++;
      }
      if (ctx.isContextLost?.()) return fail();
      raster(canvas,ctx,box.width,box.height,140000);
      ctx.clearRect(0,0,box.width,box.height);
      const s = config, now = performance.now();
      if (last) mobileTime += Math.min(100,now-last)*0.001*s.mobileDrift;
      last = now;
      const pad = Math.min(22,Math.max(3,s.padding-4));
      for (let i=0;i<s.mobileCount;i++) {
        const a = i*2.39996+mobileTime*(i%2 ? 0.14 : -0.12);
        const f = 0.52+0.42*Math.sin(i*4.1+mobileTime*(0.5+0.04*(i%5)));
        const x = box.width/2+(badge.width/2+pad*f)*Math.cos(a);
        const y = box.height/2+(badge.height/2+pad*f)*Math.sin(a);
        ctx.globalAlpha = s.opacity/100*(0.55+0.42*f);
        ctx.beginPath();
        ctx.arc(x,y,s.size*(0.45+0.21*f),0,tau);
        ctx.fillStyle = i%3 ? s.blue : s.ink;
        ctx.strokeStyle = s.shadow;
        if (s.contrast) { ctx.lineWidth = s.contrast*2; ctx.stroke(); }
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ambient = setTimeout(drift,75);
    });

    function refresh() {
      dirty = true;
      if (mobile()) {
        if (active()) cancel();
        if (!canDrift()) return interrupt();
        if (!ambient) drift();
        report();
        return;
      }
      if (ambient) interrupt();
      if (!allowed()) return interrupt();
      measure();
      if (active()) {
        if (!visible) return interrupt();
        prepare();
      }
      // Capability and visibility may change while dormant, with no next frame
      // to notify subscribers that preview is available again.
      report();
    }
    const invalidateBounds = () => { dirty = true; };
    const preview = guard(() => {
      if (!allowed()) return false;
      measure();
      if (!visible) return false;
      cancel();
      pointer.x = cx; pointer.y = cy;
      replay = true;
      awaken();
      return true;
    });

    function applyStyle() {
      const values = [config.padding+'px',config.fontSize+'px',config.background,config.text,config.blue];
      properties.forEach((key,i)=>stage.style.setProperty(key,values[i]));
    }
    const update = guard(patch => {
      const old = config;
      config = configure(config,patch);
      applyStyle();
      atlas = null;
      if (config.count !== old.count || config.structure !== old.structure) cancel();
      if (config.effect !== old.effect || !config.intensity) {
        effects.length = spent = 0;
      }
      refresh();
    });
    const setSuspended = guard(value => {
      suspended = Boolean(value);
      interrupt();
      if (!suspended) refresh();
    });
    function subscribe(listener) {
      if (disposed || typeof listener !== 'function') return () => {};
      listeners.add(listener);
      report();
      return () => listeners.delete(listener);
    }
    function destroy() {
      if (disposed) return;
      disposed = true;
      detach();
      cancel();
      properties.forEach((key,i)=>stage.style.setProperty(key,original[i]));
      if (skin) {
        link.classList.remove('bjl-host');
        skin.replaceWith(...skin.childNodes);
        skin = null;
      }
      instances.delete(root);
      try { report(); } catch { /* Already detached. */ }
      listeners.clear();
    }
    const api = { update, subscribe, preview, invalidateBounds, setSuspended, destroy,
      get settings() { return { ...config }; },
      get available() { return allowed() && !!canvas.getContext; } };
    instances.set(root,api);

    guard(() => {
      applyStyle();
      if (policy.motion === 'static' || !canvas) return report();
      makeSurface();
      canvas.hidden = false;
      canvas.width = canvas.height = 1;
      listen(canvas,'contextlost',fail);
      listen(window,'blur',() => { if (!mobile()) interrupt(); });
      listen(window,'pagehide',interrupt);
      listen(window,'pageshow',refresh);
      listen(document,'visibilitychange',refresh);
      listen(reduce,'change',refresh);
      listen(fine,'change',refresh);
      listen(coarse,'change',refresh);
      listen(document,'keydown',e => {
        if (e.key === 'Escape') interrupt();
        else if (e.key === 'Tab' || e.target.isContentEditable ||
          e.target.matches?.('input, textarea, select')) disengage();
      });
      listen(window,'pointermove',move);
      listen(window,'pointerout',e => { if (e.pointerType==='mouse' && !e.relatedTarget) disengage(); });
      listen(window,'pointerdown',e => {
        if (e.pointerType === 'mouse' && !e.composedPath().includes(link)) disengage();
      },true);
      listen(window,'pointercancel',e => { if (e.pointerType==='mouse') disengage(); });
      listen(document,'focusin',e => { if (e.target !== link) disengage(); });
      listen(document,'selectionchange',() => {
        if (!document.getSelection()?.isCollapsed) disengage();
      });
      listen(window,'scroll',() => {
        invalidateBounds();
        // The observer can lag a fast scroll out and back by a frame.
        if (!ambient && canDrift()) drift();
      },true);
      listen(window,'resize',refresh);
      if (document.fonts) listen(document.fonts,'loadingdone',() => { geometry=''; refresh(); });
      resize = new ResizeObserver(guard(refresh));
      resize.observe(stage);
      resize.observe(word);
      intersection = new IntersectionObserver(guard(entries => {
        inside = entries[entries.length-1].isIntersecting;
        dirty = true;
        if (mobile()) refresh();
        else if (!inside && active()) interrupt();
      }),{threshold:[0,0.01]});
      intersection.observe(link);
      removal = new MutationObserver(() => {
        if (!root.isConnected) destroy();
      });
      for (let el=root; el.parentNode; el=el.parentNode) removal.observe(el.parentNode,{childList:true});
      refresh();
    })();
    return api;
  }

  window.BitJackLabsSignature = Object.freeze({ mount, defaults, ranges, choices });
})();
