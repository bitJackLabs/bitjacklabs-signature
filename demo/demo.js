(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const { mount, defaults, ranges } = window.BitJackLabsSignature;
  const root = document.querySelector('.bjl-signature');

  function showStatus({ phase, count, running, fps }) {
    byId('phase').textContent = phase;
    byId('phase').classList.toggle('running', running);
    byId('total').textContent = count + ' particles';
    byId('fps').textContent = (fps ?? '—') + ' fps';
  }

  document.documentElement.classList.add('ready');
  const motion = byId('preview-motion');
  const territory = byId('preview-territory');
  const create = settings => mount(root, settings, showStatus, {
    motion: motion.value, territory: territory.value, zIndex: 2
  });
  let signature = create({});
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  function availability() {
    const available = signature.available;
    byId('replay').disabled = !available;
    territory.disabled = motion.value !== 'full';
    byId('instructions').textContent = !available ? 'Static preview. The link still works.' :
      motion.value === 'click' ? 'Click the name to set the letters in motion.' :
      territory.value === 'page' && signature.settings.reach
        ? 'Cross the badge, then drift anywhere on the page. Click the name for a supernova.'
        : 'Approach the badge to gather the dots. Click the name for a supernova.';
  }
  availability();
  fine.addEventListener('change', availability);
  reduce.addEventListener('change', availability);

  function remount() {
    const settings = signature.settings;
    signature.destroy();
    signature = create(settings);
    availability();
  }
  motion.addEventListener('change', remount);
  territory.addEventListener('change', remount);

  const groups = [
    ['Particles', 'particles', [
      ['count', 'Particle count'],
      ['structure', 'Structural / free', value => value + '% / ' + (100 - value) + '%'],
      ['size', 'Particle size', value => value.toFixed(2) + ' px'],
      ['ink', 'Lettering'], ['blue', 'Swarm']
    ]],
    ['Proximity', 'bounds', [
      ['distance', 'Activation distance', 'px'],
      ['padding', 'Canvas padding', 'px']
    ]],
    ['Pursuit', 'pointer', [
      ['reach', 'Distance scale', n => n ? n + ' px' : 'Off'],
      ['pursuitTime', 'Pursuit time', 's'],
      ['dropoff', 'Drop-off rate', '×'],
      ['variety', 'Individual variation', n => n + '%'],
      ['returnSpeed', 'Return speed', '×']
    ]],
    ['Ambient light', 'spark', [
      ['ambient', 'Drifting dots', n => n || 'Off'],
      ['drift', 'Drift speed', '×'],
      ['brightness', 'Brightness', n => n + '%']
    ]],
    ['Motion & forces', 'motion', [
      ['assembly', 'Assembly time', 'ms'],
      ['cohesion', 'Letter cohesion', '×'],
      ['pull', 'Cursor attraction', '×'],
      ['radius', 'Cursor radius', 'px'],
      ['separation', 'Swarm separation', '×'],
      ['damping', 'Damping ratio', value => value.toFixed(2)]
    ]],
    ['Collapse & burst', 'spark', [
      ['collapse', 'Collapse time', 'ms'],
      ['compression', 'Collapse strength', '×'],
      ['burst', 'Burst time', 'ms'],
      ['strength', 'Burst strength', '×']
    ]],
    ['Black Hole', 'spark', [
      ['blackHole', 'Black hole enabled'],
      ['gravity', 'Gravitational strength', '×'],
      ['horizon', 'Horizon radius', 'px'],
      ['orbit', 'Orbital influence', '×'],
      ['lifetime', 'Black hole lifetime', 'ms']
    ]],
    ['Badge style', 'type', [
      ['fontSize', 'Wordmark size', 'px'],
      ['background', 'Background'], ['text', 'Wordmark']
    ]]
  ];

  // Copy stays in the lab. Each pair describes the same setting in two voices.
  const explanations = {
    pursuitTime: [
      'Typical patience after leaving the badge. Each dot has its own clock, which runs faster farther away.',
      'How long dot chase? Far from cave, clock eat time faster.'
    ],
    blackHole: [
      'Let the burst become a black hole. Switch off to end with the original outward sparks.',
      'Boom make hungry hole. Or just boom.'
    ],
    gravity: [
      'Pull sparks inward sooner and more strongly. The final pinch waits for the same cue.',
      'More pull. Rock fall harder. Even shiny rock.'
    ],
    horizon: [
      'Set the size of the dark center. A wider rim swallows sparks sooner.',
      'Bigger mouth. More stars fit.'
    ],
    orbit: [
      'Add sideways speed so falling sparks curl around the rim. At zero they fall almost straight in.',
      'Star run sideways. Hole still win.'
    ],
    lifetime: [
      'Time added after the burst for the spiral, final pinch and return of the name.',
      'How long hungry sky stay before name come back?'
    ],
    reach: [
      'In Page-wide mode, a larger scale lets dots go farther before distance wears them out. Zero keeps them home.',
      'Visit cave first. Then dots follow mouse. Zero mean stay in cave.'
    ],
    dropoff: [
      'Higher values spend patience faster as the cursor moves away.',
      'More dots remember they left fire on.'
    ],
    variety: [
      'Spread out the dots’ departure times and return paths. Even at zero they have individual timing.',
      'Low, tribe stay close. High, one dot go find ocean.'
    ],
    returnSpeed: [
      'How quickly the wanderers find their way back and settle.',
      'Slow walk home. Or smell dinner and RUN.'
    ],
    ambient: [
      'How many dots float around the resting badge. Choose zero for a still badge.',
      'How many fireflies stay awake? Zero, all snore.'
    ],
    drift: [
      'Set the pace of the dots before your cursor arrives.',
      'Sleeping dots dream of walking. Or running.'
    ],
    brightness: [
      'Make the resting dots easier to spot or barely visible.',
      'Little moon or big moon inside each dot?'
    ],
    count: [
      'How many dots share the job of spelling the name and following you.',
      'Me count dots. One, two, many. Want more many?'
    ],
    structure: [
      'The first share forms the letters. The rest follow your cursor.',
      'First tribe spell name. Other tribe chase mouse.'
    ],
    size: [
      'Make each dot finer or chunkier.',
      'Slide from grain of sand to tiny boulder.'
    ],
    ink: [
      'Main color of the dots that form the letters.',
      'Pick war paint for name dots.'
    ],
    blue: [
      'Colors the swarm and the </> symbol.',
      'Paint wild dots. Also little </> tracks.'
    ],
    distance: [
      'Turn this up to wake the dots while your cursor is farther away.',
      'Big number, dots smell mouse two caves away.'
    ],
    padding: [
      'Give the dots more room around the badge. The clickable area stays the same.',
      'Bigger cave. More room for boom. Same door.'
    ],
    assembly: [
      'Give the dots a little more time to find their places in the letters.',
      'Short time, dots run to work. Long time, stop for berry.'
    ],
    cohesion: [
      'Turn it up and dots hold their places more firmly and spring back faster.',
      'Strong vine tie dot to letter. Dot try leave. Yoink.'
    ],
    pull: [
      'Tighten tracking and pull more dots from the letters. This leaves their chase time alone.',
      'Rub meat on mouse. More meat, dots chase harder.'
    ],
    radius: [
      'How far your cursor can reach into the letters to tug on dots.',
      'Mouse grow long arms. Grab dots far across name.'
    ],
    separation: [
      'Give the dots in the swarm more space between neighbors.',
      'Dot need elbow room. Dot have no elbow. Still need.'
    ],
    damping: [
      'Lower values let dots bounce past their spots. Higher ones soften the landing.',
      'Low, dot go boing. High, dot land in mud.'
    ],
    collapse: [
      'How long the dots take to gather at the spot you clicked.',
      'How long to stuff all dots into one dot?'
    ],
    compression: [
      'A stronger squeeze brings the dots in sooner, even with the same countdown.',
      'Squeeze harder, dots huddle sooner. Boom still on time.'
    ],
    burst: [
      'How long sparks expand before fading or falling back toward the center.',
      'How long boom glow before dark eat sparks?'
    ],
    strength: [
      'Turn it up to send the sparks flying faster and farther.',
      'Little sneeze, sparks hop. Mammoth sneeze, sparks fly.'
    ],
    fontSize: [
      'Resize the name and the letters the dots build.',
      'Make name big. Now mammoth read too.'
    ],
    background: [
      'The surface behind the name and symbol.',
      'Paint rock behind name.'
    ],
    text: [
      'The color of the name at rest.',
      'Paint name while dots sleep.'
    ]
  };

  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const use = document.createElementNS(ns, 'use');
    use.setAttribute('href', '#' + name);
    svg.setAttribute('aria-hidden', 'true');
    svg.append(use);
    return svg;
  }

  const renderers = [];
  const hints = [];
  for (const [index, [title, symbol, fields]] of groups.entries()) {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    const controls = document.createElement('div');
    const colors = document.createElement('div');
    details.open = index < 2;
    summary.append(icon(symbol), title, icon('chevron'));
    controls.className = 'controls';
    colors.className = 'colors';
    for (const [name, label, unit] of fields) {
      const input = document.createElement('input');
      const value = document.createElement('output');
      const row = document.createElement('div');
      const caption = document.createElement('label');
      const hint = document.createElement('p');
      row.className = 'setting';
      input.id = name;
      caption.htmlFor = input.id;
      caption.textContent = label;
      value.htmlFor.add(input.id);
      hint.className = 'setting-hint';
      hint.id = name + '-hint';
      hints.push({ input, hint });
      row.append(caption);
      const numeric = !!ranges[name];
      const toggle = name === 'blackHole';
      if (toggle) {
        input.type = 'checkbox';
        row.append(input, hint);
        controls.append(row);
      } else if (numeric) {
        const [, min, max, step] = ranges[name];
        Object.assign(input, { type: 'range', min, max, step });
        row.append(value, hint, input);
        controls.append(row);
      } else {
        input.type = 'color';
        const swatch = document.createElement('label');
        swatch.className = 'color-value';
        swatch.append(input, value);
        row.append(hint, swatch);
        colors.append(row);
      }
      function render(settings) {
        const current = settings[name];
        if (toggle) { input.checked = current; return; }
        input.value = current;
        if (numeric) {
          const fraction = (current - input.min) / (input.max - input.min);
          input.style.setProperty('--filled', fraction * 100 + '%');
          value.value = typeof unit === 'function' ? unit(current)
            : unit === '×' ? current.toFixed(2) + unit : (current + ' ' + (unit || '')).trim();
          input.setAttribute('aria-valuetext', value.value);
        } else {
          value.value = current.toUpperCase();
        }
      }
      input.addEventListener('input', () => {
        signature.update({ [name]: toggle ? input.checked : numeric ? input.valueAsNumber : input.value });
        render(signature.settings);
        if (name === 'reach') availability();
      });
      renderers.push(render);
      render(signature.settings);
    }
    if (colors.childElementCount) controls.append(colors);
    details.append(summary, controls);
    byId('panel').append(details);
  }

  function explain(mode) {
    for (const { input, hint } of hints) {
      hint.hidden = mode === 'off';
      if (hint.hidden) {
        input.removeAttribute('aria-describedby');
      } else {
        hint.textContent = explanations[input.id][mode === 'casual' ? 0 : 1];
        input.setAttribute('aria-describedby', hint.id);
      }
    }
  }
  const modes = document.querySelector('.explanations');
  modes.addEventListener('change', event => explain(event.target.value));
  explain(modes.querySelector(':checked').value);
  // Panel height changes can reposition the sticky preview without resizing the badge.
  new ResizeObserver(() => signature.invalidateBounds()).observe(byId('panel'));

  byId('replay').addEventListener('click', () => {
    signature.preview();
  });
  byId('defaults').addEventListener('click', () => {
    signature.update(defaults);
    availability();
    renderers.forEach(render => render(defaults));
  });
  for (const name of ['full', 'narrow']) {
    byId(name).addEventListener('click', () => {
      document.querySelector('.stage-frame').classList.toggle('phone', name === 'narrow');
      byId('narrow').setAttribute('aria-pressed', name === 'narrow');
      byId('full').setAttribute('aria-pressed', name === 'full');
    });
  }

  const dialog = byId('export-dialog');
  const json = byId('json');
  byId('show-export').addEventListener('click', () => {
    json.value = JSON.stringify(signature.settings, null, 2);
    byId('copy-status').textContent = '';
    byId('download').href = URL.createObjectURL(new Blob([json.value], { type: 'application/json' }));
    dialog.showModal();
    json.select();
  });
  byId('copy-json').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(json.value);
      byId('copy-status').textContent = 'Settings copied.';
    } catch {
      json.select();
      byId('copy-status').textContent = 'Clipboard unavailable. Press Ctrl+C or choose Download.';
    }
  });
  byId('dismiss').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => URL.revokeObjectURL(byId('download').href));
})();
