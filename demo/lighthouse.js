(() => {
  'use strict';
  const trigger = document.querySelector('.signal');
  const dialog = document.querySelector('.voyage');
  const art = window.LowTide;
  if (!trigger || !dialog?.showModal || !art?.coast || !art?.project || !art?.samplePage) return;
  const canvas = dialog.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const hold = dialog.querySelector('.hold');
  const exit = dialog.querySelector('.return');
  const title = dialog.querySelector('.voyage-title');
  const hint = dialog.querySelector('#voyage-hint');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const { sin, cos, PI, min, max, abs, hypot } = Math;
  const { ease, clamp, glow } = art;
  const root = document.documentElement;
  const mix = (a, b, s) => a + (b-a)*s;
  let run = null;

  function stage(name, label = '', copy = '') {
    if (dialog.dataset.stage === name) return;
    dialog.dataset.stage = name;
    title.textContent = label;
    hint.textContent = copy;
    dialog.classList.toggle('chasing', ['chase','swallow','scatter','restore'].includes(name));
  }

  function place(r) {
    const { w, h, fish: f, t } = r;
    const arrival = ease(2.5, 7.6, t);
    f.x = w * (0.745 + 0.083 * arrival);
    f.y = h * (0.52 - 0.12 * arrival);
    f.yaw = 0.31 - 0.16 * arrival;
    f.pitch = -0.15 + 0.05 * sin(t);
    f.roll = 0.16 + 0.12 * sin(t * 1.32);
  }

  // Steering is intentionally slower than pointer motion. Turning toward the
  // camera first lets the animal change sides without flipping its silhouette.
  function hunt(r, dt) {
    const { fish: f, lure, w, h } = r;
    const elapsed = r.t - 7.65;
    const dx = lure.x - f.x, dy = lure.y - f.y;
    const d = hypot(dx,dy);
    const speed = min(w,h) * (0.18 + 0.18 * ease(0, 7, elapsed));
    f.scale = r.length * (1 - 0.29 * ease(0, 2.1, elapsed));
    const facing = Math.atan2(w * 0.10,dx);
    const incline = Math.atan2(dy, hypot(dx, h * 0.22));
    const delta = facing - f.yaw;
    f.turn += (delta * 6 - 4.4 * f.turn) * dt;
    f.yaw += f.turn * dt;
    f.pitch += (incline - f.pitch) * min(1, dt * 2.35);
    f.roll += (0.16 + 0.12*sin(r.t*1.6) + f.turn * 0.21 - f.roll) * min(1,dt * 2.4);
    const swim = speed * ease(0,1.2,elapsed) * (0.88 + 0.12 * sin(2.45 * r.t));
    const facingX = cos(f.yaw) * cos(f.pitch);
    const facingY = sin(f.pitch);
    f.vx += (swim * facingX - f.vx) * min(1,dt * 2.85);
    f.vy += (swim * facingY - f.vy) * min(1,dt * 2.85);
    f.x = max(0.08*w, min(0.92*w, f.x + f.vx * dt));
    f.y = max(0.12*h, min(0.84*h, f.y + f.vy * dt));
    // Ease the view toward the middle of the spine as the animal banks.
    const tailX = f.x - 840 * f.scale * facingX;
    const tailY = f.y - 840 * f.scale * facingY;
    f.x += (max(0.05*w, min(0.95*w,tailX)) - tailX) * min(1,dt * 3.1);
    f.y += (max(0.10*h, min(0.86*h,tailY)) - tailY) * min(1,dt * 3.1);
    const near = max(52, 0.096 * min(w,h));
    f.gape += (ease(near*2,near,d) * 0.48 - f.gape) * min(1,dt*4);
    // Only the lips can capture the light. After ten seconds the current
    // sweeps even an evasive lure through the same intake path.
    if ((elapsed > 1.55 && d < near && abs(delta) < 0.95) || elapsed > 10) {
      r.bite = r.t;
      r.intake = { x: lure.x, y: lure.y, gape: f.gape };
    }
  }

  function swallow(r, dt) {
    const { fish: f, lure, intake } = r;
    const t = r.t - r.bite;
    f.x += f.vx * dt * Math.exp(-3.8 * t);
    f.y += f.vy * dt * Math.exp(-3.8 * t);
    f.gape = mix(intake.gape,1,ease(0,0.52,t)) * ease(1.24,0.88,t);
    f.flash = t > 0.97 ? (t - 0.97) * 830 : 0;
    f.roll += dt * 0.13;
    // Guide the lure through the open lips and down behind the lower jaw.
    const pull = ease(0,0.91,t);
    const along = 86 * (1 - pull) - 68 * ease(0.75,1.08,t);
    const below = f.gape * 30;
    const dx = (along * cos(f.pitch) - below * sin(f.pitch)) * cos(f.yaw);
    const dy = along * sin(f.pitch) + below * cos(f.pitch);
    lure.x = mix(intake.x, f.x + f.scale * dx, pull);
    lure.y = mix(intake.y, f.y + f.scale * dy, pull);
    lure.alpha = ease(1.04,0.89,t);
  }

  function drawLure(r) {
    const { x, y, alpha } = r.lure;
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = alpha;
    const pulse = 1 + 0.12 * sin(r.t * 4);
    glow(ctx,x,y,42*pulse,'#ffb34382');
    glow(ctx,x,y,15*pulse,'#ffcf68e9');
    ctx.strokeStyle = '#ffdd93af';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x,y,12*pulse,0,2*PI);
    ctx.stroke();
    ctx.fillStyle = '#fffadc';
    ctx.beginPath();
    ctx.arc(x,y,4.5,0,2*PI);
    ctx.fill();
    for (let i=0;i<9;i++) {
      const angle = i * 2.4 + r.t * 2.1;
      const d = 15 + 10 * sin(angle * 3 + i);
      ctx.fillRect(x+cos(angle)*d,y+sin(angle)*d,1.75,1.75);
    }
    ctx.restore();
  }

  // Reuse a depth bucket list. Every point retains its page address, its
  // eddy in the scattered cloud and its place on the moving surface.
  function renderPoints(r, retreat, amount) {
    const { points, w, h, t, atlas, bins, links } = r;
    const returning = retreat >= 0;
    const allFormed = !returning && t >= 6;
    const size = max(0.31, r.fish.scale) * Math.sqrt(14500 / points.length);
    const pulse = sin(t * 0.69);
    const angle = 0.71 * t, ax = cos(angle), ay = sin(angle);
    bins.fill(-1);
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const order = amount - p.delay;
      if (order < -0.045) continue;
      const flight = ease(-0.025,0.58,order);
      const assembled = allFormed ? 1 : returning ?
        ease(2.0,0,retreat - p.seed * 0.56 - p.u / 1590) :
        ease(2.8 + 0.92 * p.seed,5.35 + p.seed * 0.62,t);
      const shimmer = 0.92 + 0.08 * sin(2.3*t + p.angle);
      let x = p.px, y = p.py;
      if (assembled < 1) {
        const arc = sin(flight * PI);
        const whirlX = w * (0.5 + (ax * p.sx - ay * p.sy) * 0.44);
        const whirlY = h * (0.48 + (ay*p.sx + ax*p.sy) * 0.41);
        const dx = (p.x - w/2), dy = (p.y - h/2);
        x = mix(mix(p.x,whirlX,flight) + arc * (dy * 0.39 + 82 * sin(p.angle)),x,assembled);
        y = mix(mix(p.y,whirlY,flight) - arc * (dx * 0.27 + 100 * p.seed),y,assembled);
        const release = sin(assembled * PI);
        x += release * w * (p.sx * 0.15 + 0.09 * pulse);
        y += release * h * (p.sy * 0.18 + 0.07 * cos(p.angle+t));
      }
      if (x < -12 || x > w+12 || y < -12 || y > h+12) continue;
      const transmute = max(assembled, ease(0.02,0.62,order));
      if (transmute < 1) {
        const a = ease(-0.045,0.05,order) * (1 - transmute);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = a;
        const s = p.radius * (0.8 + flight * 0.22);
        ctx.fillRect(x-s,y-s,2*s,2*s);
      }
      if (transmute <= 0) continue;
      const bin = max(0,min(63,((p.depth + 1250) / 29) | 0));
      links[i] = bins[bin];
      bins[bin] = i;
      p.screenX = x; p.screenY = y;
      p.diameter = mix(1.7 + p.seed * 4.4, p.size * size * 1.77,assembled);
      p.opacity = transmute * mix(0.48 + 0.51 * p.seed,p.light,assembled) * shimmer;
      p.shade = assembled + p.seed * 0.55 > 0.58 ? p.tone : (p.seed > 0.94 ? 17 : 4 + (p.seed*6 | 0));
    }
    for (let b = 0; b < bins.length; b++) {
      for (let i = bins[b]; i !== -1; i = links[i]) {
        const p = points[i], d = p.diameter;
        ctx.globalAlpha = p.opacity;
        ctx.drawImage(atlas, p.shade*24,0,24,24,p.screenX-d/2,p.screenY-d/2,d,d);
        if (p.seed > 0.984 && p.opacity > 0.48) {
          ctx.globalAlpha = p.opacity * 0.25;
          ctx.drawImage(atlas, p.shade*24,0,24,24,p.screenX-2*d,p.screenY-2*d,4*d,4*d);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  function paint(r, dt) {
    const { w,h,t,fish } = r;
    const retreat = r.bite ? t - r.bite - 1.62 : -1;
    const amount = retreat < 0 ? (t - 0.86) / 2.48 : (5.67 - retreat) / 2.68;
    if (retreat >= 6.06) return finish();
    if (r.still) {
      stage('still','Low Tide   /   Field notes','For a moment, the sky had tides.');
    } else if (t < 0.98) stage('signal');
    else if (t < 3.65) stage('dissolve');
    else if (t < 7.65) stage('form','Low Tide   /   The celestial whale','For a moment, the sky had tides.');
    else if (!r.bite) stage('chase','The whale follows your light', 'Move, touch or use the arrow keys.');
    else if (retreat < 0) stage('swallow');
    else if (retreat < 2.8) stage('scatter');
    else stage('restore');

    if (t <= 7.65) place(r);
    else if (!r.bite) hunt(r,dt);
    else swallow(r,dt);

    ctx.clearRect(0,0,w,h);
    if (amount > -0.08) {
      ctx.drawImage(r.ocean,0,0,w,h);
      r.front(ctx,amount);
      if (t > 2.6 && retreat < 3.1) art.project(r.points,fish,t);
      renderPoints(r, retreat, amount);
    }
    if (t < 2.1) art.signal(ctx,r.lamp,t,w);
    if (t >= 7.65 && retreat < 0) drawLure(r);
  }

  function finish() {
    const r = run;
    if (!r) return;
    run = null;
    cancelAnimationFrame(r.frame);
    dialog.classList.remove('chasing');
    delete dialog.dataset.stage;
    if (dialog.open) dialog.close();
    root.classList.remove('tide-locked','tide-gutter');
    canvas.width = canvas.height = 1;
    window.scrollTo({ left:r.scrollX, top:r.scrollY, behavior:'instant' });
    r.focus?.focus({ preventScroll:true });
    r.signature.setSuspended(false);
  }

  function recover(error) {
    finish();
    console.warn('Whale scene stopped safely.',error);
  }

  function tick(now) {
    const r = run;
    if (!r || r.paused || r.still) return;
    try {
      const dt = r.previous ? min(0.09,max(0,(now - r.previous)/1000)) : 0;
      r.previous = now;
      r.t += dt;
      paint(r,dt);
      if (run === r) r.frame = requestAnimationFrame(tick);
    } catch (error) { recover(error); }
  }

  function pause() {
    if (!run || run.still) return;
    run.paused = !run.paused;
    const label = run.paused ? 'Resume' : 'Pause';
    hold.title = label;
    hold.setAttribute('aria-label',label);
    hold.querySelector('path').setAttribute('d',run.paused ? 'M6 4v16l13-8z' : 'M8 5v14M16 5v14');
    dialog.classList.toggle('chasing', !run.paused &&
      ['chase','swallow','scatter','restore'].includes(dialog.dataset.stage));
    cancelAnimationFrame(run.frame);
    run.previous = 0;
    if (!run.paused) run.frame = requestAnimationFrame(tick);
  }

  function begin(event) {
    if (run || dialog.open || document.hidden) return;
    try {
      const signature = window.BitJackLabsSignature.mount(document.querySelector('.bjl-signature'));
      const w = root.clientWidth, h = root.clientHeight;
      const still = reduced.matches;
      const r = run = {
        w, h, still, signature, focus: trigger, scrollX, scrollY,
        t: still ? 6.24 : 0, frame:0, paused:false, bite:0,
        lure: { x:event.detail ? event.clientX : w * 0.29, y:event.detail ? event.clientY : h * 0.44, alpha:1 },
        fish: { x:0,y:0,turn:0,vx:0,vy:0,scale:min(w * 0.70,h * 1.33)/1000,
          yaw:0,pitch:0,roll:0,gape:0,flash:0 }
      };
      r.length = r.fish.scale;
      signature.setSuspended(true);
      if (innerWidth > w) root.classList.add('tide-gutter');
      root.classList.add('tide-locked');
      const dpr = min(1.75,devicePixelRatio || 1,Math.sqrt(3300000/(w*h)));
      canvas.width = Math.round(w*dpr);
      canvas.height = Math.round(h*dpr);
      ctx.setTransform(canvas.width / w,0,0,canvas.height / h,0,0);
      const count = max(7000,min(18500,Math.round(w * h / 75)));
      const page = art.samplePage(w,h,count);
      r.points = page.home;
      r.lamp = page.lamp;
      r.front = art.front(w,h,r.lamp,r.points);
      art.sculpt(r.points);
      r.atlas = art.atlas();
      r.ocean = art.ocean(w,h);
      r.bins = new Int32Array(64);
      r.links = new Int32Array(count);
      hold.hidden = still;
      hold.title = 'Pause';
      hold.setAttribute('aria-label','Pause');
      hold.querySelector('path').setAttribute('d','M8 5v14M16 5v14');
      dialog.showModal();
      paint(r,0);
      if (!still) r.frame = requestAnimationFrame(tick);
    } catch (error) { recover(error); }
  }

  function steer(e) {
    if (!run || run.bite || run.still || run.paused) return;
    run.lure.x = e.clientX;
    run.lure.y = e.clientY;
  }
  canvas.addEventListener('pointermove', steer);
  canvas.addEventListener('pointerdown', steer);
  canvas.addEventListener('contextlost', finish);
  dialog.addEventListener('keydown', e => {
    if (!run) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      finish();
      return;
    }
    if (run.bite || run.still || run.paused || !e.key.startsWith('Arrow')) return;
    e.preventDefault();
    const { w,h,lure } = run;
    const step = max(26,min(w,h)*0.048);
    if (e.key === 'ArrowUp') lure.y -= step;
    if (e.key === 'ArrowDown') lure.y += step;
    if (e.key === 'ArrowLeft') lure.x -= step;
    if (e.key === 'ArrowRight') lure.x += step;
    lure.x = max(0,min(w,lure.x));
    lure.y = max(0,min(h,lure.y));
  });
  dialog.addEventListener('cancel', e => { e.preventDefault(); finish(); });
  dialog.addEventListener('close', () => { if (!dialog.open) finish(); });
  window.addEventListener('resize',finish);
  window.addEventListener('pagehide',finish);
  window.addEventListener('orientationchange',finish);
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) finish(); });
  reduced.addEventListener('change',finish);
  exit.addEventListener('click',finish);
  hold.addEventListener('click',pause);
  trigger.addEventListener('click',begin);
  trigger.setAttribute('aria-haspopup','dialog');
  trigger.title = 'Launch the celestial whale experience';
  trigger.closest('.sighting').hidden = false;
})();
