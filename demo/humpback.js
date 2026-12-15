(() => {
  'use strict';
  const { sin, cos, PI, random, abs, floor } = Math;
  const { clamp, ease } = window.LowTide;
  const tau = PI * 2;

  // Cross sections of a humpback, from rostrum to caudal peduncle.
  // Each row gives distance from the lips, back, belly, and half breadth.
  const hull = [
    [0,-26,-22,3], [8,-34,-2,32], [32,-43,32,55], [86,-61,64,76],
    [156,-85,89,92], [235,-98,103,102], [315,-103,108,107],
    [433,-94,99,102], [559,-72,78,73], [652,-56,55,50],
    [733,-41,35,32], [815,-24,21,16], [890,-16,13,11]
  ];
  function section(x) {
    let i = 1;
    while (hull[i][0] < x && i < hull.length - 1) i++;
    const a = hull[i-1], b = hull[i], c = hull[Math.max(0,i-2)], d = hull[Math.min(i+1,hull.length-1)];
    const span = b[0] - a[0], t = (x - a[0]) / span;
    return [1,2,3].map(k => a[k] + (b[k] - a[k]) * t*t*(3-2*t) +
      t*(1-t)*span*((1-t)*(b[k]-c[k])/(b[0]-c[0]) - t*(d[k]-a[k])/(d[0]-a[0])));
  }
  const jaw = u => -24 + 48 * ease(0,255,u) - 7 * ease(195,265,u);

  function sculpt(points) {
    // Each page sample gets a permanent location on a three-dimensional skin.
    // A little extra sampling on the broad head preserves the facial features.
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const side = i % 2 ? 1 : -1;
      const n = random(), a = random(), r = random();
      let u, y, z, ny, nz, part, band = 0, lower = 0;
      if (n < 0.058) {
        // Higher density along individual ventral grooves. They hinge with
        // the jaw and are projected with the rest of the hull.
        u = 9 + a * 414;
        const [back, belly, breadth] = section(u);
        const angle = (1 + floor(r * 11)) * 0.119;
        y = jaw(u) + (belly - jaw(u)) * (sin(angle) + 0.005 * random());
        ny = clamp((2*y - belly - back) / (belly - back));
        nz = side * Math.sqrt(1 - ny * ny);
        z = (breadth + 2) * nz;
        lower = 1 - ease(0,260,u);
        part = 'pleat';
      } else if (n < 0.64) {
        u = 887 * (a < 0.8 ? a * 0.91 : 0.728 + (a-0.8)*1.36);
        const [back, belly, breadth] = section(u);
        const theta = tau * r;
        ny = sin(theta);
        nz = cos(theta);
        y = (back + belly + (belly - back) * ny) * 0.5;
        z = breadth * nz;
        const mouth = jaw(u);
        const ventral = y > mouth && u < 470;
        part = ventral ? 'throat' : 'skin';
        if (u < 254 && abs(y - mouth) < 4.5) y = mouth + (ventral ? 4.5 : -4.5);
        if (ventral) {
          lower = 1 - ease(0,260,u);
          // Parallel throat folds continue aft from the lower mandible.
          const angle = Math.acos(clamp((y - mouth) / Math.max(1,belly - mouth)));
          band = (0.5 + 0.5 * cos(angle * 58 + u * 0.019)) ** 3;
        } else {
          band = 0.18 * sin(0.021 * u + 7 * theta) + 0.15 * p.seed;
        }
      } else if (n < 0.78) {
        part = 'fin';
        // Long swept pectorals, scalloped leading edge and tapered tips.
        const chord = (42 + 98 * sin(PI * a) ** 0.7) * (1 - 0.71 * a);
        u = 293 + a * 211 + 57 * a*a + chord * r + 5 * sin(a * 51) * (1 - r);
        y = 31 + 204 * a - 86 * a*a + 15 * sin(PI * r);
        z = side * (85 + 232 * a - 25 * r);
        ny = -0.65;
        nz = side * 0.75;
        band = r < 0.11 || a > 0.91 ? 1 : 0.2 + 0.4 * cos(r * 21 + a) ** 6;
      } else if (n < 0.905) {
        part = 'tail';
        // Both flukes lie in a horizontal plane, separated by a central notch.
        const v = a * 203;
        const front = 833 + 157 * a ** 1.7;
        const rear = 943 + 42 * Math.min(1,a*8) + 13*a - 18*sin(a*PI);
        u = front + (rear - front) * r;
        y = -17*a*a + 14 * sin(PI * r) * (1-a);
        z = side * v;
        ny = -0.93;
        nz = side * 0.3;
        band = r < 0.07 || r > 0.96 || a > 0.96 ? 1 : 0.2 + 0.35 * sin(a * 50) ** 8;
      } else if (n < 0.924) {
        part = 'dorsal';
        u = 570 + 105 * r * (1-a) + 101 * a;
        y = section(u)[0] - a * (31 + 8 * r);
        z = side * (1-a) * 10;
        ny = -0.8; nz = side * 0.6;
      } else if (n < 0.961) {
        part = 'lip';
        u = a * 265;
        if (u < 3) u = 3;
        const [back, belly, breadth] = section(u);
        const bottom = r > 0.5;
        y = jaw(u) + (bottom ? 4 : -3) * (1 - a * 0.65) + random() * 1.5;
        lower = bottom ? 1 - ease(0,260,u) : 0;
        ny = (2 * y - belly - back) / (belly - back);
        nz = side * Math.sqrt(Math.max(0,1-ny*ny));
        z = nz * breadth;
        band = bottom ? 0.86 : 0.52;
      } else if (n < 0.975) {
        part = 'eye';
        u = 228 + 10 * cos(PI * 2 * r) * a;
        y = 5 + 6.5 * sin(PI * 2 * r) * a;
        z = side * 104;
        ny = 0; nz = side;
        band = a < 0.44 ? 0 : 1;
      } else {
        part = 'ridge';
        u = a * 820;
        const [back, belly, breadth] = section(u);
        y = back + 1 + random() * 3;
        z = (r - 0.5) * breadth * 0.38;
        ny = -1; nz = 0;
        band = 0.65 + 0.3 * random();
      }
      Object.assign(p, { u, localY: y, z, ny, nz, part, band, lower,
        bend: part === 'fin' ? 0.1 : clamp((u - 230) / 645), side,
        px:0, py:0, depth:0, tone:0, light:0, size:0 });
    }
  }

  // A small atlas gives the points feathered edges without thousands of
  // radial gradients per frame. Dark cores on the near side hide the far skin.
  const shades = ['#0b2352','#10356f','#134991','#1666ae','#1881c7','#219edb','#48c6f6',
    '#79dffb','#96f6ff','#d2faff','#ffffff','#254c82','#3176a2','#3fadc0','#6ae3d9',
    '#9affeb','#daeaff','#ffce81','#fffcda','#091129'];
  function atlas() {
    const pen = window.LowTide.surface(24 * shades.length,24);
    shades.forEach((color,i) => {
      const x = i * 24 + 12;
      const g = pen.createRadialGradient(x,12,0,x,12,12);
      g.addColorStop(0, i === 10 ? '#ffffff' : color);
      g.addColorStop(0.29,color); g.addColorStop(0.49,color+'9a');
      g.addColorStop(0.7,color+'38'); g.addColorStop(1,color+'00');
      pen.fillStyle = g;
      pen.fillRect(x-12,0,24,24);
    });
    return pen.canvas;
  }

  // Project around the animal's lips. The local frame is pitched, rolled and
  // yawed in 3D. The swimming wave travels down the spine in the vertical plane.
  function project(points, fish, t) {
    const { x, y, yaw, pitch, roll, scale, gape, flash } = fish;
    const cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch);
    const beat = t * 2.45;
    const finBeat = sin(t * 1.83);
    const tip = 24;
    for (const p of points) {
      const isTail = p.part === 'tail', isFin = p.part === 'fin';
      const k = p.bend;
      const wave = beat - 3.5 * k;
      const twist = roll + 0.14 * k * sin(wave) + 0.4 * k * k;
      const cr = cos(twist), sr = sin(twist);
      const flex = k*k * (80 * sin(wave) - 66) + 8 * k * sin(beat);
      let dy = p.localY + 58 * gape * p.lower;
      let dz = p.z;
      if (isTail) dy += (p.u - 879) * 0.33 * cos(beat - 3.5);
      if (isFin) {
        const length = (abs(p.z) - 85) / 232;
        dy += length * (42 * finBeat + p.side * 35 * cos(t * 1.56));
        dz *= 1 - 0.12 * sin(t * 1.83);
      }
      const yy = dy * cr + dz * sr + tip + flex;
      const zz = dz * cr - dy * sr + 24 * k * sin(wave - 1);
      const fwd = -p.u * cp - yy * sp;
      const depth = sy * fwd + cy * zz;
      const persp = 1670 / (1670 - depth);
      const factor = scale * persp;
      p.px = x + (cy * fwd - sy * zz) * factor;
      p.py = y + (yy * cp - p.u * sp) * factor;
      p.depth = depth;
      const normalY = p.ny * cr + p.nz * sr;
      const facing = (p.nz * cr - p.ny * sr) * cy - normalY * sp * sy;
      const rim = (1 - abs(facing)) ** 3;
      const iridescence = 0.18 * sin(p.u * 0.047 + p.localY * 0.096 + 0.6 * t);
      let shine = clamp(0.28 - 0.37 * normalY + p.band * 0.55 + 0.23 * p.seed + iridescence);
      let tone = Math.min(9, floor(shine * 8.3 + 1.5 * rim));
      if (p.part === 'throat') tone = 11 + floor(0.5 + 4.5 * p.band + 0.5 * p.seed);
      if (p.part === 'pleat') tone = 8;
      if (isTail || isFin) tone = p.band > 0.84 ? 15 : 2 + floor(p.band * 7 + 1.7 * p.seed);
      if (p.part === 'ridge' || p.part === 'lip') tone = p.band > 0.69 ? 9 : 7;
      if (p.seed > 0.972) tone = 10;
      if (p.part === 'eye') tone = p.band ? 17 : 19;
      if (flash > 0 && abs(p.u - flash) < 84) tone = p.seed < 0.5 ? 17 : 18;
      p.tone = tone;
      const sideLight = isFin ? 0.38 + 0.62 * ease(-0.65,0.4,facing) :
        isTail ? 0.94 : 0.17 + 0.83 * ease(-0.23,0.32,facing);
      p.light = clamp(sideLight * (0.56 + p.seed * 0.57) + rim * 0.14);
      if (p.part === 'eye') p.light = facing > 0 ? 1 : 0;
      p.size = (p.part === 'pleat' ? 3.2 : 2.35 + 2.7 * p.seed + 1.5 * shine) * persp;
    }
  }

  Object.assign(window.LowTide, { sculpt, project, atlas });
})();
