(() => {
  'use strict';

  // Each numeric entry is [default, minimum, maximum, slider step].
  // The demo reads the same limits used to validate programmatic changes.
  const ranges = {
    count: [1075, 250, 1400, 25],
    structure: [61, 55, 95, 1],
    size: [1.65, 0.8, 2.4, 0.05],
    distance: [100, 0, 100, 1],
    padding: [45, 8, 48, 1],
    cohesion: [0.4, 0.4, 2, 0.05],
    pull: [2.3, 0, 2.5, 0.05],
    radius: [54, 8, 54, 1],
    separation: [2.4, 0, 3, 0.05],
    damping: [0.55, 0.55, 1.25, 0.01],
    assembly: [1300, 350, 1300, 25],
    collapse: [170, 90, 260, 5],
    compression: [1.4, 0.55, 2, 0.05],
    burst: [400, 180, 480, 5],
    strength: [1.55, 0.35, 2, 0.05],
    fontSize: [16, 14, 22, 1],
    reach: [125, 0, 300, 5],
    dropoff: [2.45, 0.4, 3, 0.05],
    variety: [80, 0, 100, 5],
    returnSpeed: [0.6, 0.5, 2, 0.05],
    ambient: [41, 0, 48, 1],
    drift: [0.7, 0.2, 3, 0.1],
    brightness: [91, 10, 100, 1],
    pursuitTime: [2.5, 0.5, 9, 0.25],
    gravity: [0.35, 0.35, 2, 0.05],
    horizon: [8.5, 3, 10, 0.5],
    orbit: [2, 0, 2, 0.05],
    lifetime: [850, 250, 850, 25]
  };
  const defaults = {
    ink: '#e4f1ff', blue: '#70afff', background: '#202631', text: '#eef4ff', blackHole: true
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
    for (const key of Object.keys(defaults)) {
      const value = patch[key];
      if (key === 'blackHole') {
        if (typeof value === 'boolean') next[key] = value;
      } else if (Object.hasOwn(ranges, key)) {
        const [, min, max] = ranges[key];
        if (Number.isFinite(value)) {
          const bounded = clamp(value, min, max);
          next[key] = Number.isInteger(ranges[key][3]) ? Math.round(bounded) : bounded;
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
          for (let q = grid.get(key + y * 2048 + x); q; q = q.next) {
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

  function spring(p, x, y, frequency, damping, dt) {
    const k = frequency * frequency;
    const drag = 2 * damping * frequency;
    p.vx += clamp(k * (x - p.x) - drag * p.vx, -38000, 38000) * dt;
    p.vy += clamp(k * (y - p.y) - drag * p.vy, -38000, 38000) * dt;
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > 1250) {
      p.vx *= 1250 / speed;
      p.vy *= 1250 / speed;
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
    const motion = !valid || options.motion === undefined ? 'full' :
      ['full', 'click', 'static'].includes(options.motion) ? options.motion : 'static';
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

  // Only airborne records use client coordinates. No home or permission mask
  // participates in their steering. At most three concurrent flight surfaces.
  function flightLayer(policy, fail) {
    if (layers >= 3 || !safeHost(policy.host)) return null;
    const canvas = document.createElement('canvas');
    canvas.className = 'bjl-flight';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.zIndex = policy.z;
    let ctx, w, h, dpr, left, top, right, bottom;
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
      begin() {
        if (right > left) ctx.clearRect(left, top, right-left, bottom-top);
        left = w; top = h; right = bottom = 0;
      },
      mark(x,y) {
        left = Math.min(left,x-5); right = Math.max(right,x+5);
        top = Math.min(top,y-5); bottom = Math.max(bottom,y+5);
      },
      remove() {
        layers--;
        canvas.removeEventListener('contextlost', fail);
        canvas.remove();
        canvas.width = canvas.height = 1;
      }
    };
  }

  function mount(root, initial = {}, onStatus = () => {}, options = {}) {
    if (instances.has(root)) return instances.get(root);
    const stage = root.querySelector('.bjl-stage');
    const link = stage.querySelector('.bjl-badge');
    const word = link.querySelector('.bjl-word');
    const canvas = stage.querySelector('canvas');
    const href = link.getAttribute('href');
    if (href !== '#mock-destination') {
      let url;
      try { url = new URL(href); } catch { /* Reject relative or invalid links. */ }
      if (!url || !['http:', 'https:'].includes(url.protocol)) {
        link.removeAttribute('href');
        throw new TypeError('Use an absolute HTTP(S) URL or #mock-destination.');
      }
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }


    const policy = permissions(options);
    const full = policy.motion === 'full';
    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const events = new AbortController();
    const pointer = { x:0, y:0, last:0, dx:0, dy:0 };
    const grid = new Map(), particles = [], free = [];
    const properties = ['--bjl-padding','--bjl-size','--bjl-background','--bjl-text','--bjl-blue'];
    const original = properties.map(k => stage.style.getPropertyValue(k));
    let config = configure(defaults, initial), phase = 'idle';
    let box, badge, ctx, layer, resize, intersection, removal;
    let frame = 0, timer = 0, last = 0, age = 0, clock = 0;
    let frames = 0, sample = 0, fps = null, following = 0, airborne = 0;
    let armed = false, departed = false, local = false, replay = 0, effect = null;
    let visible = true, suspended = false, disposed = false, failed = false;
    let geometry = '', dirty = true, lettering = 0, density = 1, outside = 0;

    const allowed = () => !disposed && !failed && !suspended && !document.hidden &&
      policy.motion !== 'static' && fine.matches && !reduce.matches && root.isConnected;
    const distance = () => Math.hypot(Math.max(0, badge.left-pointer.x, pointer.x-badge.right),
      Math.max(0, badge.top-pointer.y, pointer.y-badge.bottom));

    function report() {
      onStatus({ phase: failed ? 'static' : (timer && phase === 'idle') ? 'ambient' : phase,
        running: phase !== 'idle', count:config.count, following, fps });
    }

    function enter(next) {
      if (next === phase) return;
      phase = next;
      report();
    }

    function release() {
      const old = layer;
      layer = null;
      old?.remove();
    }

    function cancel() {
      word.style.removeProperty('--bjl-opacity');
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      timer = frame = last = age = frames = sample = outside = 0;
      lettering = following = airborne = replay = 0;
      local = armed = departed = false;
      effect = fps = null;
      phase = 'idle';
      release();
      closeCanvas();
      if (!full || disposed || failed) {
        particles.length = free.length = 0;
        grid.clear();
        geometry = '';
      } else {
        for (let i = 0; i < particles.length; ++i) {
          const p = particles[i];
          if (p.air || p.state === 'eaten' || p.state === 'nova') park(p);
          p.state = i < config.ambient ? 'drift' : 'sleep';
          p.alpha = i < config.ambient ? restingAlpha(p) : 0;
          p.vx = p.vy = 0;
        }
      }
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
      word.style.removeProperty('--bjl-opacity');
      if (canvas) canvas.hidden = true;
      detach();
      cancel();
      try { report(); } catch { /* The status subscriber may have failed. */ }
    }

    const guard = fn => (...args) => {
      if (disposed || failed) return;
      try { return fn(...args); } catch { fail(); }
    };
    function listen(target, type, handler, capture = false) {
      target.addEventListener(type, guard(handler), { passive:true, capture, signal:events.signal });
    }

    function measure() {
      box = stage.getBoundingClientRect();
      badge = link.getBoundingClientRect();
      dirty = false;
      visible = box.width > 0 && box.height > 0 && badge.width > 0 && badge.height > 0 &&
        box.bottom > 0 && box.top < innerHeight && box.left < innerWidth && box.right > 0;
    }

    function closeCanvas() {
      if (ctx) surfaces--;
      ctx = null;
      if (canvas) canvas.width = canvas.height = 1;
    }

    function surface() {
      if (!ctx) {
        if (surfaces >= 12) throw Error('Canvas budget reached');
        ctx = canvas.getContext?.('2d');
        if (ctx) surfaces++;
      }
      if (!ctx || ctx.isContextLost?.()) throw Error('Canvas unavailable');
      raster(canvas, ctx, box.width, box.height, 300000);
    }

    // Stable IDs are array slots. A few dots stay awake in between visits.
    // Each carries its own smooth, wandering orbit and settling state.
    function home(p) {
      const a = p.angle, b = p.wander;
      const radial = config.padding * (0.28 + 0.38 * Math.cos(b) + 0.12 * Math.sin(3*a+b));
      p.hx = box.width/2 + Math.cos(a + 0.16*Math.sin(b)) * (badge.width/2 + radial);
      p.hy = box.height/2 + Math.sin(a) * (badge.height/2 + radial) + 2*Math.sin(b);
    }
    function park(p) {
      home(p);
      p.air = false;
      p.x = p.hx; p.y = p.hy;
      p.vx = p.vy = 0;
    }
    function grow(count) {
      while (particles.length < count) {
        const id = particles.length;
        const p = {
          id, angle:id*2.39996 + Math.random(), wander:Math.random()*tau,
          pace:(0.10+Math.random()*0.22)*(Math.random()<0.5 ? -1 : 1),
          orbit:5+Math.random()*17, speed:1.3+Math.random()*2.8,
          mobility:Math.random()<0.27 ? 0.6+Math.random()*0.6 : 0.025,
          tint:Math.random(), size:0.82+Math.random()*0.32, seed:Math.random(),
          state:'sleep', alpha:0, dwell:0, interest:0, target:null
        };
        park(p);
        particles.push(p);
      }
    }

    function prepare() {
      surface();
      const style = getComputedStyle(word), r = word.getBoundingClientRect();
      const key = [box.width,box.height,r.width,r.height,r.left-box.left,r.top-box.top,
        style.font,style.letterSpacing,word.textContent,config.count,config.structure].join('/');
      if (geometry === key) return;
      const count = Math.round(config.count*config.structure/100);
      const targets = sampleWord(word, box, count);
      if (!targets.length) throw Error('Empty glyph mask');
      grow(config.count);
      particles.length = config.count;
      free.length = 0;
      for (let i = 0; i < particles.length; ++i) {
        const p = particles[i];
        p.target = targets[i - (config.count-count)] || null;
        if (!p.target) free.push(p);
      }
      density = count*config.size**2 / Math.max(1,r.width*r.height);
      geometry = key;
    }

    function restingAlpha(p) {
      return config.brightness/100 * (0.58 + 0.25*Math.cos(p.wander) + 0.15*Math.sin(3*p.angle));
    }
    function wander(p, dt) {
      p.wander += dt*config.drift*(0.42 + p.seed*0.57);
      p.angle += dt*config.drift*p.pace*(1+0.55*Math.sin(p.wander));
      home(p);
    }
    function drift(p, dt) {
      p.state = 'drift';
      wander(p,dt);
      spring(p,p.hx,p.hy,7,0.9,dt);
      p.alpha += (restingAlpha(p)-p.alpha)*Math.min(1,dt*(3+p.tint*4));
    }

    function dot(p, pen, letter, alpha) {
      pen.globalAlpha = alpha;
      pen.fillStyle = (letter ? p.tint>0.085 : p.speed>3.65) ? config.ink : config.blue;
      pen.beginPath();
      pen.arc(p.x,p.y,config.size*p.size*(letter ? 0.5 : 0.45),0,tau);
      pen.fill();
    }

    const rest = guard(() => {
      timer = 0;
      if (!root.isConnected) return destroy();
      if (!allowed() || !full || phase !== 'idle' || !config.ambient) return;
      if (dirty) measure();
      if (!visible) return;
      surface();
      grow(config.ambient);
      const now = performance.now();
      const dt = last ? clamp((now-last)/1000,0,0.07) : 0.05;
      last = now;
      ctx.clearRect(0,0,box.width,box.height);
      for (let i=0; i<config.ambient; ++i) {
        const p = particles[i];
        drift(p, dt);
        dot(p,ctx,false,p.alpha);
      }
      ctx.globalAlpha = 1;
      timer = setTimeout(rest,50);
    });

    function idle() {
      word.style.removeProperty('--bjl-opacity');
      clearTimeout(timer);
      timer = frame = last = frames = sample = age = following = replay = lettering = 0;
      armed = local = departed = false;
      fps = effect = null;
      release();
      phase = 'idle';
      if (full && allowed() && visible && config.ambient) rest();
      else if (ctx) {
        closeCanvas();
        if (!full) {
          free.length = particles.length = 0;
          grid.clear();
          geometry = '';
        }
      }
      report();
    }

    function schedule() {
      if (disposed || failed) return;
      clearTimeout(timer);
      timer = 0;
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }

    function lift(p) {
      if (p.air) return;
      p.air = true;
      p.x += box.left; p.y += box.top;
    }
    function land(p) {
      p.air = false;
      p.x -= box.left; p.y -= box.top;
    }

    function returning(p) {
      if (p.state === 'return') return;
      p.interest = p.dwell = 0;
      p.state = 'return';
    }

    function disengage() {
      if (!armed && !local && !layer) return;
      armed = local = false;
      for (const p of free) if (p.state === 'follow') returning(p);
    }

    function depart() {
      armed = false;
      if (!config.reach || !policy.page || !config.pull || !free.length) return;
      layer ||= flightLayer(policy, fail);
      if (!layer) return;
      departed = true;
      local = false;
      const spread = 0.28 + 0.70*config.variety/100;
      for (const p of free) {
        lift(p);
        p.state = 'follow';
        p.interest = config.pursuitTime*(1 + spread*(2*p.seed-1));
        p.dwell = 0;
      }
    }

    function move(e) {
      if (!full || !allowed() || effect || replay || !e.isPrimary || e.pointerType === 'touch' ||
          e.buttons || !visible) return;
      const hit = e.isTrusted && e.composedPath().includes(link);
      if (dirty || hit) measure();
      const now = performance.now(), dx = e.clientX-pointer.x, dy = e.clientY-pointer.y;
      const scale = now-pointer.last < 100 ? 1/Math.max(6,Math.hypot(dx,dy)) : 0;
      pointer.dx = dx*scale; pointer.dy = dy*scale;
      pointer.x = e.clientX; pointer.y = e.clientY; pointer.last = now;
      const d = distance();
      if (hit && !d) {
        if (!armed) {
          departed = false;
          for (const p of free) if (p.state === 'follow') returning(p);
        }
        armed = policy.page && config.reach > 0;
      } else if (armed && d > 0) {
        depart();
      }
      local = !departed && d <= config.distance;
      if (local && phase === 'idle') {
        measure();
        if (!visible || distance() > config.distance) { local = armed = false; return; }
        prepare();
        enter('approach');
        schedule();
      }
    }

    function settle(p, dt) {
      returning(p);
      // Keep even the fastest drift target catchable by the slowest spring.
      wander(p,dt * Math.min(1, 0.45/config.drift));
      // Structural dots settle into the ink instead of piling up in a halo.
      const ink = p.target && p.id >= config.ambient && !p.air;
      const x = ink ? p.target.x : p.hx + (p.air ? box.left : 0);
      const y = ink ? p.target.y : p.hy + (p.air ? box.top : 0);
      if (ink) p.alpha *= Math.max(0,1-dt*(4+6*p.seed));
      const dx = x-p.x, dy = y-p.y;
      // Bend the long leg of each return, then let the spring capture the mote.
      const turn = (p.tint-0.5)*(0.15+0.003*config.variety)*Math.min(1,(dx*dx+dy*dy)/6400);
      const rate = (12 + 6*p.seed)*config.returnSpeed;
      spring(p,x-dy*turn,y+dx*turn,rate,0.55+config.damping*0.55,dt);
      const near = dx*dx+dy*dy < 49 && p.vx*p.vx+p.vy*p.vy < 2000;
      p.dwell = near ? p.dwell+dt : 0;
      if (p.dwell > 0.045 + 0.085*p.tint) {
        if (p.air) land(p);
        if (p.id < config.ambient) p.state = 'drift';
        else {
          p.alpha = Math.max(0,p.alpha-dt*(3+4*p.seed));
          if (p.alpha === 0) p.state = 'sleep';
        }
      }
    }

    function interact(p, dt, x, y, d, progress, loss) {
      const tracking = p.state === 'follow';
      const a = p.angle + clock*p.speed;
      if (tracking) {
        p.interest -= dt*loss;
        if (p.interest <= 0) return settle(p,dt);
        following++;
        const tail = smooth(p.interest/0.18);
        const orbit = p.orbit * (1.12 + 0.24*Math.sin(a*1.5)) / Math.sqrt(0.55+config.pull*0.4);
        const rate = (7+config.pull*7)*(0.8+0.35*p.tint);
        spring(p,pointer.x+orbit*Math.cos(a),pointer.y+orbit*Math.sin(a),
          rate*(0.42+0.58*tail),config.damping,dt);
      } else if (local && !p.air) {
        p.state = 'local';
        if (p.target) {
          const dx=x-p.target.x, dy=y-p.target.y;
          const field = Math.max(0,1-(dx*dx+dy*dy)/(config.radius**2));
          const tug = Math.min(1.15,1.55*progress*field*field*config.pull*p.mobility/config.cohesion);
          const rate = (9200/config.assembly)*(1-progress)+24*Math.sqrt(config.cohesion)*progress;
          spring(p,p.target.x+(dx+3*Math.cos(a))*tug,p.target.y+(dy+3*Math.sin(a))*tug,
            rate*(1-(1-progress)*0.34*p.tint),config.damping,dt);
        } else {
          const pull = smooth(1-d/config.padding)*Math.min(1,config.pull*2);
          const hx = box.width*0.5+Math.cos(p.angle+clock*0.23)*badge.width*0.39;
          const hy = box.height*0.5+Math.sin(p.angle+clock*0.23)*badge.height*0.49;
          spring(p,hx+(x-hx)*pull+p.orbit*Math.cos(a),hy+(y-hy)*pull+p.orbit*Math.sin(a),
            9+10*config.pull,config.damping,dt);
        }
      } else if (p.state === 'drift') return drift(p,dt);
      else if (p.state !== 'sleep') return settle(p,dt);
      else return;
      const target = p.target ? 0.65+0.35*progress : 0.36+0.49*p.tint;
      p.alpha += (target-p.alpha)*Math.min(1,dt*(6+9*p.seed));
    }

    function assemble(dt) {
      const d = distance();
      if (local && d > config.distance && !replay) local = false;
      if (armed && d > 0 && !local) armed = false;
      age = local ? Math.min(config.assembly,age+dt*1000) : Math.max(0,age-dt*4000);
      const progress = smooth((age/config.assembly-0.45)/0.55);
      lettering = local ? progress : Math.max(0,lettering-5*dt);
      const x = pointer.x-box.left, y = pointer.y-box.top;
      const loss = 1+config.dropoff*(d/Math.max(1,config.reach))**1.35;
      following = airborne = 0;
      let unsettled = false;
      for (const p of particles) {
        interact(p,dt,x,y,d,progress,loss);
        if (p.air) airborne++;
        if (p.state === 'return') unsettled = true;
      }
      if (local || following) separate(free,grid,config.separation,dt);
      if (!airborne && layer) release();
      if (!local && !airborne && !unsettled && lettering === 0) return idle();
      enter(following ? 'pursuit' : local ? (progress === 1 ? 'active' : 'approach') : 'return');
    }

    // Capture the click immediately. Sampling and rendering wait for the next
    // frame, so a real anchor can navigate without waiting for this decoration.
    function launch(x,y) {
      disengage();
      replay = 0;
      effect = { x,y, initialized:false, elapsed:0, settings:config };
      enter('collapse');
      schedule();
    }

    function click(e) {
      if (e.detail === 0 || e.pointerType === 'touch') return interrupt();
      if (!allowed() || e.defaultPrevented || e.button || e.ctrlKey || e.altKey ||
          e.metaKey || e.shiftKey || effect) return;
      measure();
      if (visible) launch(e.clientX-box.left,e.clientY-box.top);
    }

    function compress(c) {
      prepare();
      c.initialized = true;
      const inset = c.settings.horizon + 3;
      c.cx = clamp(c.x,badge.left-box.left+inset,badge.right-box.left-inset);
      c.cy = clamp(c.y,badge.top-box.top+inset,badge.bottom-box.top-inset);
      c.bias = clamp(1-(performance.now()-pointer.last)/220,0,1);
      for (const p of particles) {
        if (p.air) {
          if (p.x<box.left || p.x>box.right || p.y<box.top || p.y>box.bottom) continue;
          land(p);
        }
        if (!full || (p.state === 'sleep' && p.target)) {
          const spot = p.target || particles[particles.length-1-p.id].target;
          p.x = spot.x; p.y = spot.y;
          p.alpha = 1;
        }
        p.state = 'nova';
        p.fromX = p.x-c.x; p.fromY = p.y-c.y;
      }
    }

    function explode(p,c) {
      const a = p.angle + 2*p.seed;
      const speed = (65 + p.tint**1.6*750)*c.settings.strength;
      p.vx = (Math.cos(a)*1.25 + pointer.dx*c.bias*0.32)*speed;
      p.vy = (Math.sin(a) + pointer.dy*c.bias*0.32)*speed;
    }

    // Outbound velocity is retained. A damped radial pull and tangential
    // acceleration gradually wind the ejecta into an inclined disk.
    function infall(p,c,dt,u) {
      const s = c.settings;
      const dx=p.x-c.cx, dy=p.y-c.cy, r=Math.sqrt(dx*dx+dy*dy);
      const nx=dx/Math.max(0.1,r), ny=dy/Math.max(0.1,r);
      const capture = smooth((u+0.26)/0.34);
      const rate = 450/s.lifetime;
      const gravity = s.gravity*(0.72+0.58*p.seed);
      const radial = (18 + r*2.8)*gravity*rate*(0.42+1.5*smooth(u/0.7));
      const tangential = s.orbit*(0.74+p.tint*0.5)*Math.min(560, 2350/Math.sqrt(r+8), r*23)*rate;
      const blend = Math.min(1,dt*rate*(13+12*capture)*capture);
      p.vx += (-nx*radial-ny*tangential-p.vx)*blend;
      p.vy += (-ny*radial+nx*tangential-p.vy)*blend;
      // Finish even weak gravity / fast orbit combinations at the horizon.
      const terminal = smooth((u-0.46)/0.36);
      const shrink = Math.min(1,terminal*dt*1000 / Math.max(1,(0.82-u)*s.lifetime));
      p.x += p.vx*dt; p.y += p.vy*dt;
      p.x += (c.cx-p.x)*shrink;
      p.y += (c.cy-p.y)*shrink;
      const ex=p.x-c.cx, ey=p.y-c.cy;
      if (ex*ex+ey*ey <= c.core*c.core || u >= 0.82) {
        p.state = 'eaten';
        p.alpha = 0;
      }
    }

    function nova(dt) {
      const c = effect, s = c.settings;
      c.elapsed += dt*1000;
      const burstAge = c.elapsed-s.collapse;
      const t = clamp(c.elapsed/s.collapse,0,1);
      const b = clamp(burstAge/s.burst,0,1);
      const u = (burstAge-s.burst)/s.lifetime;
      const scale = (1-smooth(t))**s.compression;
      const a = smooth(t)*0.64, cos=Math.cos(a), sin=Math.sin(a);
      const disk = s.blackHole && b > 0.68;
      c.b = b;
      c.disk = disk ? smooth((b-0.68)/0.32) : 0;
      c.core = s.horizon*c.disk*(1-smooth((u-0.82)/0.12));
      c.heat = burstAge < 0 ? smooth(t) : 1-smooth(b/0.56);
      lettering = s.blackHole ? smooth(t)*(1-smooth((u-0.76)/0.24)) :
        smooth(t)*(1-smooth((b-0.24)/0.7));
      enter(burstAge < 0 ? 'collapse' : !s.blackHole || u<0 ? 'burst' :
        u<0.82 ? 'infall' : u<0.94 ? 'pinch' : 'recovery');
      airborne = 0;
      for (const p of particles) {
        if (p.state === 'return') {
          settle(p,dt);
          if (p.air) airborne++;
          continue;
        }
        if (p.state === 'drift') {
          drift(p,dt);
          continue;
        }
        if (p.state !== 'nova') continue;
        if (burstAge < 0) {
          p.x = c.x+(p.fromX*cos-p.fromY*sin)*scale;
          p.y = c.y+(p.fromX*sin+p.fromY*cos)*scale;
          p.alpha = Math.min(1,p.alpha+dt*13);
        } else {
          if (!c.exploded) {
            p.x=c.x; p.y=c.y;
            explode(p,c);
          }
          if (disk) infall(p,c,dt,u);
          else {
            const drag = Math.exp(-(s.blackHole ? 7+0.012*Math.hypot(p.vx,p.vy) : 5.5)*dt);
            p.vx *= drag; p.vy *= drag;
            p.x += p.vx*dt; p.y += p.vy*dt;
          }
          p.alpha = p.state === 'eaten' ? 0 : s.blackHole ? 1-0.45*smooth(b) :
            1-smooth((b-0.12)/0.88);
        }
      }
      if (burstAge >= 0) c.exploded = true;
      if (!airborne && layer) release();
      if (s.blackHole ? u>=1 : b>=1) {
        effect = null;
        lettering = 0;
        for (const p of particles) {
          if (p.air) continue;
          if (p.state === 'nova' || p.state === 'eaten') {
            park(p);
            p.alpha = 0;
            p.state = p.id<config.ambient ? 'drift' : 'sleep';
          }
        }
        if (airborne) enter('return');
        else idle();
      }
    }

    function paintNova(p,c) {
      if (!p.alpha) return;
      let x=p.x, y=p.y;
      const tilt = c.disk*0.58;
      const dx=x-c.cx, dy=y-c.cy;
      const depth = tilt*(dy+0.24*dx);
      y -= depth;
      const margin = Math.min(x,y,box.width-x,box.height-y);
      if (margin <= 0) return;
      const radius = config.size*p.size*(0.43+clamp(depth*0.007,-0.12,0.16));
      ctx.globalAlpha = p.alpha*smooth(margin/9)*(0.54+0.44*p.tint);
      ctx.fillStyle = p.tint>0.58 || p.speed>3.7 ? config.ink : config.blue;
      if (c.exploded && p.seed>0.7 && (c.disk || c.b<0.42)) {
        const tail = Math.min(0.015,7/Math.max(1,Math.abs(p.vx)+Math.abs(p.vy)));
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = radius;
        ctx.beginPath();
        ctx.moveTo(x,y);
        ctx.lineTo(x-tail*p.vx,y-tail*(p.vy-tilt*(p.vy+0.24*p.vx)));
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(x,y,radius,0,tau);
      ctx.fill();
    }

    function nucleus(c) {
      const s = c.settings;
      if (c.heat>0) {
        const r = 21+9*c.heat;
        const glow=ctx.createRadialGradient(c.x,c.y,0,c.x,c.y,r);
        glow.addColorStop(0,s.ink);
        glow.addColorStop(0.09,s.ink+'ed');
        glow.addColorStop(0.34,s.blue+'80');
        glow.addColorStop(1,s.blue+'00');
        ctx.globalAlpha = c.heat;
        ctx.fillStyle = glow;
        ctx.fillRect(c.x-r,c.y-r,2*r,2*r);
        if (c.exploded) {
          ctx.beginPath();
          ctx.ellipse(c.x,c.y,r*(1.65-c.heat),r*(1.45-c.heat),0,0,tau);
          ctx.strokeStyle=s.blue;
          ctx.lineWidth=0.8;
          ctx.globalAlpha*=0.52;
          ctx.stroke();
        }
      }
      const r = c.core;
      if (r < 0.08) return;
      ctx.save();
      ctx.translate(c.cx,c.cy);
      ctx.rotate(-0.16);
      const halo = ctx.createRadialGradient(0,0,r,0,0,r*2.4);
      halo.addColorStop(0,s.ink+'c0');
      halo.addColorStop(0.18,s.blue+'65');
      halo.addColorStop(1,s.blue+'00');
      ctx.globalAlpha = Math.min(1,r/2);
      ctx.fillStyle = halo;
      ctx.fillRect(-r*2.4,-r*2.4,r*4.8,r*4.8);
      ctx.beginPath();
      ctx.arc(0,0,r,0,tau);
      ctx.fillStyle='#02050b';
      ctx.fill();
      ctx.strokeStyle=s.ink;
      ctx.lineWidth=Math.min(0.95,r*0.38);
      ctx.stroke();
      // Two unequal arcs suggest the far and near edges of the disk.
      ctx.beginPath();
      ctx.ellipse(0,0,r*3.3,r*0.52,0,0.03,Math.PI-0.17);
      ctx.strokeStyle=s.ink+'ce';
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0,0,r*1.54,r*1.36,0,Math.PI*1.08,Math.PI*1.88);
      ctx.strokeStyle=s.blue+'ba';
      ctx.stroke();
      ctx.restore();
    }

    function draw() {
      if (visible) ctx.clearRect(0,0,box.width,box.height);
      layer?.begin();
      const sparse = effect ? 0 : 0.65*(1-smooth(density/0.5));
      word.style.setProperty('--bjl-opacity',String(1-(1-sparse)*smooth(lettering)));
      for (const p of particles) {
        if (!p.alpha) continue;
        if (p.air) {
          layer.mark(p.x,p.y);
          dot(p,layer.ctx,false,p.alpha);
        } else if (visible) {
          if (effect && p.state === 'nova') paintNova(p,effect);
          else {
            const edge = Math.min(p.x,p.y,box.width-p.x,box.height-p.y);
            dot(p,ctx,p.target && p.state==='local',p.alpha*smooth(edge/6));
          }
        }
      }
      if (effect && visible) nucleus(effect);
      ctx.globalAlpha = 1;
    }

    function step(dt) {
      clock += dt;
      if (replay && !effect) {
        replay += dt*1000;
        const progress = smooth((replay-config.assembly*0.65)/820);
        pointer.x = badge.left+badge.width*(0.3+progress*0.42);
        pointer.y = badge.top+badge.height*(0.48+Math.sin(progress*tau)*0.12);
        if (replay > config.assembly+880) launch(pointer.x-box.left,pointer.y-box.top);
      }
      if (effect) {
        if (!effect.initialized) compress(effect);
        nova(dt);
      } else assemble(dt);
    }

    const tick = guard(now => {
      if (!root.isConnected) return destroy();
      if (!allowed()) return interrupt();
      measure();
      if (layer && !layer.fit()) return fail();
      const elapsed = clamp(now-last,1,65);
      last = now;
      if (!visible) {
        disengage();
        outside += elapsed;
        if (!layer || outside>1000 || !particles.some(p => p.air && p.x>=0 &&
          p.x<innerWidth && p.y>=0 && p.y<innerHeight)) return interrupt();
      } else {
        outside = 0;
        surface();
      }
      frames++;
      if (!sample) sample = now;
      else if (now-sample >= 450) {
        fps = Math.round(frames*1000/(now-sample));
        frames = 0; sample = now;
        report();
      }
      let delta = elapsed/1000;
      while (delta>0 && phase!=='idle') {
        const dt = Math.min(0.008,delta);
        step(dt);
        delta -= dt;
      }
      if (phase !== 'idle' && !disposed && !failed) {
        draw();
        frame = requestAnimationFrame(tick);
      }
    });

    function refresh() {
      if (!allowed() || !canvas) { cancel(); report(); return; }
      measure();
      if (phase === 'idle') idle();
      else if (visible && !effect) prepare();
    }
    function interrupt() {
      cancel();
      refresh();
    }
    const invalidateBounds = () => { dirty = true; };
    const preview = guard(() => {
      if (!allowed() || !canvas) return false;
      measure();
      if (!visible) return false;
      if (effect) cancel();
      if (!full) launch(box.width/2,box.height/2);
      else {
        disengage();
        prepare();
        replay = 1;
        local = true;
        enter('approach');
        schedule();
      }
      return true;
    });

    function applyStyle() {
      const values = [config.padding+'px',config.fontSize+'px',config.background,config.text,config.blue];
      properties.forEach((k,i)=>stage.style.setProperty(k,values[i]));
    }
    const update = guard(patch => {
      const old = config;
      config = configure(config,patch);
      applyStyle();
      if (effect && (config.count!==old.count || config.structure!==old.structure ||
          config.fontSize!==old.fontSize || config.padding!==old.padding)) cancel();
      if (!config.reach || !config.pull) {
        if (armed || layer) disengage();
      }
      if (config.ambient < old.ambient || config.count < old.count) {
        for (let i=config.ambient; i<particles.length; ++i) {
          if (particles[i].state === 'drift') {
            particles[i].state = 'sleep';
            particles[i].alpha = 0;
          }
        }
      }
      if (config.count < particles.length) {
        particles.length = config.count;
        for (const p of particles) p.next = null;
        free.length = 0;
        geometry = '';
        grid.clear();
      }
      refresh();
    });
    const setSuspended = guard(value => {
      suspended = Boolean(value);
      interrupt();
    });
    function destroy() {
      if (disposed) return;
      disposed = true;
      detach();
      cancel();
      properties.forEach((key,i)=>stage.style.setProperty(key,original[i]));
      instances.delete(root);
      try { report(); } catch { /* Already detached. */ }
    }
    const api = { update, preview, invalidateBounds, setSuspended, destroy,
      get settings() { return { ...config }; },
      get available() { return allowed() && !!canvas?.getContext; } };
    instances.set(root,api);

    guard(() => {
      applyStyle();
      if (policy.motion === 'static' || !canvas) return report();
      canvas.hidden = false;
      listen(canvas,'contextlost',fail);
      listen(link,'click',click,true);
      listen(window,'blur',interrupt);
      listen(window,'pagehide',cancel);
      listen(window,'pageshow',refresh);
      listen(document,'visibilitychange',refresh);
      listen(reduce,'change',refresh);
      listen(fine,'change',refresh);
      listen(document,'keydown',e => {
        if (e.key === 'Escape') interrupt();
        else if (e.key === 'Tab' || e.target.isContentEditable ||
          e.target.matches?.('input, textarea, select')) disengage();
      });
      if (full) {
        listen(window,'pointermove',move);
        listen(window,'pointerout',e => { if (!e.relatedTarget && !replay) disengage(); });
        listen(window,'pointerdown',e => {
          if (e.pointerType==='touch') interrupt();
          else if (!e.composedPath().includes(link)) disengage();
        },true);
        listen(window,'pointercancel',disengage);
        listen(document,'focusin',e => { if (e.target !== link) disengage(); });
        listen(document,'selectionchange',() => {
          if (!document.getSelection()?.isCollapsed) disengage();
        });
        listen(window,'scroll',invalidateBounds,true);
        listen(window,'resize',refresh);
        if (document.fonts) listen(document.fonts,'loadingdone',() => { geometry=''; refresh(); });
        resize = new ResizeObserver(guard(refresh));
        resize.observe(stage);
        resize.observe(word);
        intersection = new IntersectionObserver(guard(([entry]) => {
          dirty = true;
          visible = entry.isIntersecting;
          if (phase === 'idle') idle();
        }));
        intersection.observe(stage);
      }
      removal = new MutationObserver(() => {
        if (!root.isConnected) destroy();
      });
      for (let el=root; el.parentNode; el=el.parentNode) removal.observe(el.parentNode,{childList:true});
      refresh();
    })();
    return api;
  }

  window.BitJackLabsSignature = Object.freeze({ mount, defaults, ranges });
})();
