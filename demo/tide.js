(() => {
  'use strict';
  const { sin, cos, PI, random, floor } = Math;
  const clamp = n => Math.max(0, Math.min(1, n));
  function ease(a, b, x) {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  }
  function surface(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c.getContext('2d');
  }

  // Build a small inventory of the visible page once, before opening the dialog.
  // The only pixel read is of text we paint ourselves, never of an image or SVG.
  function samplePage(w, h, count) {
    const visible = r => r.width && r.height && r.left < w && r.right > 0 && r.top < h && r.bottom > 0;
    const cover = document.querySelector('.cover').getBoundingClientRect();
    const scale = Math.max(cover.width / 1200, cover.height / 600);
    const left = cover.left + (cover.width - scale * 1200) * (cover.width <= 570 ? 0.85 : 0.5);
    const top = cover.top + (cover.height - scale * 600) / 2;
    const lamp = { x: left + scale * 1023, y: top + scale * 194 };
    const glyphs = [], edges = [], scenery = [], panels = [];
    const ratio = Math.min(1, Math.sqrt(2000000 / (w * h)));
    const pen = surface(Math.ceil(w * ratio), Math.ceil(h * ratio));
    pen.scale(ratio, ratio);
    pen.textBaseline = 'middle';

    function stroke(x1, y1, x2, y2, color, radius = 1) {
      const steps = Math.min(1100, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 4));
      for (let i = 0; i < steps; i++) {
        const t = (i + random()) / steps;
        const x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
        if (x > 0 && y > 0 && x < w && y < h) edges.push({ x, y, color, radius });
      }
    }

    function fill(rect, n, emit) {
      const x0 = Math.max(0, rect.left), y0 = Math.max(0, rect.top);
      const width = Math.min(w, rect.right) - x0, height = Math.min(h, rect.bottom) - y0;
      if (width <= 0 || height <= 0) return;
      const step = Math.sqrt(width * height / n);
      for (let y = 0; y < height; y += step) {
        for (let x = 0; x < width; x += step) {
          emit(x0 + x + step * random(), y0 + y + step * random());
        }
      }
    }

    const range = document.createRange();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      if (!node.data.trim() || el.closest('svg,script,noscript,dialog,.sighting-status')) continue;
      if (!visible(el.getBoundingClientRect())) continue;
      const style = getComputedStyle(el);
      if (!parseFloat(style.fontSize) || style.visibility !== 'visible') continue;
      pen.font = [style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily].join(' ');
      pen.fillStyle = style.color;
      pen.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
      for (const match of node.data.matchAll(/\S+/g)) {
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        const r = range.getBoundingClientRect();
        if (!visible(r)) continue;
        const text = style.textTransform === 'uppercase' ? match[0].toUpperCase() : match[0];
        pen.fillText(text, r.left, r.top + r.height / 2, r.width);
      }
    }
    const tw = pen.canvas.width, th = pen.canvas.height;
    const pixels = pen.getImageData(0, 0, tw, th).data;
    for (let y = 0; y < th; y += 2) {
      for (let x = y % 4 ? 0 : 1; x < tw; x += 2) {
        const i = 4 * (y * tw + x);
        if (pixels[i + 3] > 50) glyphs.push({ x: x / ratio, y: y / ratio, radius: 0.9 + random() * 0.6,
          color: 'rgb(' + pixels[i] + ',' + pixels[i + 1] + ',' + pixels[i + 2] + ')' });
      }
    }

    const boxes = '.mast, .journal, .journal-footer, #panel, details, button, .modes, .color-value, .bjl-badge, .monitor';
    for (const el of document.querySelectorAll(boxes)) {
      const r = el.getBoundingClientRect();
      if (!visible(r)) continue;
      const style = getComputedStyle(el);
      const color = el.matches('button,.bjl-badge') ? '#849dbb' : '#465974';
      stroke(r.left, r.top, r.right, r.top, color);
      stroke(r.left, r.bottom, r.right, r.bottom, color);
      stroke(r.left, r.top, r.left, r.bottom, color);
      stroke(r.right, r.top, r.right, r.bottom, color);
      if (style.backgroundColor !== 'rgba(0, 0, 0, 0)') {
        fill(r, Math.min(1600, r.width * r.height / 132), (x, y) => {
          panels.push({ x, y, radius: 2 + random() * 2, color: style.backgroundColor });
        });
      }
    }
    for (const el of document.querySelectorAll('input[type=range]')) {
      const r = el.getBoundingClientRect();
      if (!visible(r)) continue;
      const y = r.top + r.height / 2;
      const x = r.left + 7 + (r.width - 14) * (el.value - el.min) / (el.max - el.min);
      stroke(r.left, y, x, y, '#83baff', 1.9);
      stroke(x, y, r.right, y, '#52637a', 1.5);
      for (let j = 0; j < 20; j++) {
        edges.push({ x: x + 6 * cos(j), y: y + 6 * sin(j), radius: 1.8, color: '#b4daff' });
      }
    }
    for (const el of document.querySelectorAll('svg:not(.symbols) path')) {
      if (!visible(el.getBoundingClientRect())) continue;
      const m = el.getScreenCTM();
      if (!m) continue;
      const length = el.getTotalLength();
      const color = getComputedStyle(el).color;
      for (let i = 0; i < length; i += 1.5) {
        const pt = el.getPointAtLength(i).matrixTransform(m);
        edges.push({ x: pt.x, y: pt.y, radius: 1.35, color });
      }
    }

    const table = window.LowTide.coast;
    fill(cover, count * 0.42, (x, y) => {
      const col = Math.min(127, floor(clamp((x - left) / (1200 * scale)) * 128));
      const row = Math.min(63, floor(clamp((y - top) / (600 * scale)) * 64));
      const i = (row * 128 + col) * 2;
      const rgb = (table.charCodeAt(i) << 8) | table.charCodeAt(i + 1);
      const color = 'rgb(' + ((rgb >> 11) * 8) + ',' + (((rgb >> 5) & 63) * 4) + ',' + ((rgb & 31) * 8) + ')';
      scenery.push({ x, y, radius: 1 + random() * 2.9, color });
    });
    fill({left:0, right:w, top:0, bottom:h}, count * 0.15, (x,y) => {
      panels.push({ x, y, radius: 1.5 + random() * 1.7, color: '#22324b' });
    });

    // Sample without replacement while possible. Shuffle to distribute text,
    // borders and scenery across the entire animal instead of by body part.
    function shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = floor(random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    }
    const points = [
      ...shuffle(glyphs).slice(0, count * 0.29),
      ...shuffle(edges).slice(0, count * 0.19),
      ...shuffle(scenery).slice(0, count * 0.32)
    ];
    shuffle(panels);
    for (let i = 0; points.length < count; i++) points.push({ ...panels[i % panels.length] });
    return { home: shuffle(points), lamp };
  }

  // One front drives both the actual DOM occlusion and the release time of
  // every grain. Reverse the front to put the live page back underneath it.
  function front(w, h, lamp, home) {
    const step = Math.max(3, w / 460, h / 340);
    const cols = Math.ceil(w / step), rows = Math.ceil(h / step);
    const layer = surface(cols, rows);
    const image = layer.createImageData(cols, rows);
    const field = new Float32Array(cols * rows);
    const far = Math.hypot(Math.max(lamp.x, w - lamp.x), Math.max(lamp.y, h - lamp.y));
    for (let i = 0; i < field.length; i++) {
      const x = (i % cols) * step, y = floor(i / cols) * step;
      const u = x / 63, v = y / 59;
      const noise = 0.044 * sin(u + 2 * sin(0.7 * v)) + 0.038 * cos(v + sin(3 * u)) +
        0.022 * cos(u * 4.9 + v * 3.2 + sin(3 * v)) + 0.03 * (random() - 0.5);
      field[i] = 0.1 + 0.75 * Math.hypot(x - lamp.x, y - lamp.y) / far + noise;
    }
    for (const p of home) {
      const x = Math.min(cols - 1, Math.max(0, floor(p.x / step)));
      const y = Math.min(rows - 1, Math.max(0, floor(p.y / step)));
      p.delay = field[y * cols + x];
      p.seed = random();
      p.angle = 2 * PI * random();
      // Two loosely braided spirals break up the rectilinear page layout.
      const radius = random() ** 0.62;
      const a = radius * 6.5 + (random() > 0.5 ? PI : 0) + 1.35 * sin(p.angle);
      p.sx = radius * cos(a);
      p.sy = radius * sin(a);
    }
    return (ctx, amount) => {
      if (amount >= 1.04) return;
      for (let i = 0; i < field.length; i++) {
        image.data[4 * i + 3] = 255 * ease(-0.06, 0.06, amount - field[i]);
      }
      layer.putImageData(image, 0, 0);
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(layer.canvas, 0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    };
  }

  function glow(ctx, x, y, r, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }

  // Paint the deep water once at a bounded resolution. Surface light and
  // distant plankton give the foreground cloud a stable sense of scale.
  function ocean(w, h) {
    const pen = surface(Math.min(1600,w), Math.min(1100,h));
    pen.scale(pen.canvas.width / w, pen.canvas.height / h);
    const g = pen.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0d3153');
    g.addColorStop(0.35, '#05172f');
    g.addColorStop(0.74, '#03091b');
    g.addColorStop(1, '#05061a');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
    pen.globalCompositeOperation = 'screen';
    glow(pen, w*0.42, -h*0.12, h*0.68, '#118a9c52');
    glow(pen, w*0.92, h*0.55, h*0.64, '#5545a921');
    for (let i = 0; i < 110; i++) {
      const x = w * (random() * 0.85 + 0.12);
      const reach = h * (0.25 + random() * 0.65);
      const ray = pen.createLinearGradient(x, 0, x, reach);
      ray.addColorStop(0, '#5eddfb');
      ray.addColorStop(1, '#407fff00');
      pen.fillStyle = ray;
      pen.globalAlpha = random() * 0.036;
      pen.beginPath();
      pen.moveTo(x,0);
      pen.lineTo(x + w * random() * 0.035, 0);
      pen.lineTo(x - h * 0.27 + random() * 50, reach);
      pen.lineTo(x - h * 0.31, reach);
      pen.fill();
    }
    for (let i = 0; i < 1550; i++) {
      const x = w * random(), y = h * random();
      pen.globalAlpha = random() ** 2 * 0.54;
      if (i < 90) glow(pen, x, y, random() * 6 + 2, '#62d4ff7f');
      pen.fillStyle = '#9cdeff';
      pen.fillRect(x,y,1.2,1.2);
    }
    return pen.canvas;
  }

  function signal(ctx, lamp, t, width) {
    ctx.save();
    ctx.translate(lamp.x, lamp.y);
    const bright = ease(0, 0.58, t) * ease(2.1, 1.15, t);
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = bright;
    glow(ctx, 0, 0, 135, '#fdb76981');
    glow(ctx, 0, 0, 26, '#fffae2');
    ctx.rotate(-0.06 + 1.23 * ease(0,1.9,t));
    const ray = ctx.createLinearGradient(0,0,-width*0.7,0);
    ray.addColorStop(0,'#fff3c6ce');
    ray.addColorStop(1,'#ffe29700');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(0,0);
    ctx.lineTo(-width, -width*0.12);
    ctx.lineTo(-width, width*0.09);
    ctx.fill();
    ctx.strokeStyle = '#ffedb4';
    ctx.lineWidth = 1;
    ctx.globalAlpha *= 0.5;
    ctx.beginPath();
    ctx.arc(0,0,165 * ease(0.35, 2, t),0,2 * PI);
    ctx.stroke();
    ctx.restore();
  }

  Object.assign(window.LowTide, { ease, clamp, glow, surface, front, samplePage, ocean, signal });
})();
