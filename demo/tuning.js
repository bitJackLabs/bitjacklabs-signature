// Development UI shared by the Lab and the isolated Studio preview.
window.BitJackLabsTuning = function (root, initial, status, beforeReplay) {
  'use strict';

  const byId = id => root.getElementById(id);
  const { defaults, ranges, choices } = window.BitJackLabsSignature;
  let signature, unsubscribe;
  function showStatus(state) {
    const { phase, running, count, fps, absorbed, following, restored, regions } = state;
    byId('phase').textContent = phase;
    byId('phase').classList.toggle('running', running);
    byId('total').textContent = following ? following+' chasing' :
      phase === 'collapse' ? absorbed+' absorbed' :
      phase === 'redistribution' ? restored+'/'+regions+' built' : count+' particles';
    byId('fps').textContent = (fps ?? '—') + ' fps';
    byId('replay').disabled = !signature.available;
    status?.(state);
  }
  function connect(instance) {
    unsubscribe?.();
    signature = instance;
    unsubscribe = instance.subscribe(showStatus);
    redraw();
  }
  function redraw() {
    const settings = signature.settings;
    renderers.forEach(render => render(settings));
  }

  const groups = [
    ['Particle field', 'particles', [
      ['count', 'Particle count'],
      ['structure', 'Letters / followers', value => value + '% / ' + (100 - value) + '%'],
      ['size', 'Particle size', value => value.toFixed(2) + ' px'],
      ['letterSize', 'Letter dot size', n => n.toFixed(2) + ' px'],
      ['letterOpacity', 'Letter dot opacity', n => n+'%'],
      ['ink', 'Lettering'], ['blue', 'Swarm']
    ]],
    ['Awakening', 'bounds', [
      ['distance', 'Activation distance', 'px'],
      ['assembly', 'Assembly time', 'ms'],
      ['stagger', 'Stagger', n => n + '%'],
      ['curvature', 'Path curvature', '×']
    ]],
    ['Light & contrast', 'spark', [
      ['contrast', 'Dark rim', '×'],
      ['opacity', 'Flight opacity', n => n + '%'],
      ['brightness', 'Core light', n => n + '%'],
      ['glow', 'Glow intensity', n => n + '%'],
      ['halo', 'Glow radius', '×'],
      ['trails', 'Motion trails', '×'],
      ['shadow', 'Rim color']
    ]],
    ['Pursuit & return', 'pointer', [
      ['reach', 'Distance scale', n => n ? n + ' px' : 'Off'],
      ['pursuitTime', 'Pursuit time', 's'],
      ['dropoff', 'Drop-off rate', '×'],
      ['variety', 'Individual variation', n => n + '%'],
      ['returnSpeed', 'Return speed', '×']
    ]],
    ['Motion & forces', 'motion', [
      ['cohesion', 'Letter cohesion', '×'],
      ['pull', 'Cursor attraction', '×'],
      ['radius', 'Cursor radius', 'px'],
      ['separation', 'Swarm separation', '×'],
      ['damping', 'Damping ratio', value => value.toFixed(2)]
    ]],
    ['Black hole', 'spark', [
      ['blackHole', 'Show horizon & rings'],
      ['gravity', 'Gravitational strength', '×'],
      ['horizon', 'Horizon radius', 'px'],
      ['orbit', 'Rotation', '×'],
      ['lifetime', 'Spiral time', 'ms'],
      ['core', 'Horizon'], ['accretion', 'Accretion disk']
    ]],
    ['Destruction', 'bounds', [
      ['destruction', 'Consumption time', 'ms'],
      ['twist', 'Shard rotation', '×']
    ]],
    ['Reconstruction', 'particles', [
      ['builders', 'Structural share', n => n+'%'],
      ['sequence', 'Reveal order'],
      ['reconstruction', 'Rebuild time', 'ms'],
      ['excursion', 'Outbound arc', '×'],
      ['builderSize', 'Builder size', '×']
    ]],
    ['Arrival effects', 'spark', [
      ['effect', 'Effect'],
      ['intensity', 'Intensity', n => n+'%'],
      ['duration', 'Duration', 'ms'],
      ['probability', 'Probability', n => n+'%'],
      ['fragments', 'Fragments'],
      ['palette', 'Palette'],
      ['impactColor', 'Custom tint']
    ]],
    ['Touch screens', 'mobile', [
      ['mobileCount', 'Drifting stars'],
      ['mobileDrift', 'Drift speed', '×']
    ]],
    ['Redistribution', 'spark', [
      ['dispersal', 'Flight time', 'ms'],
      ['strength', 'Launch strength', '×'],
      ['fade', 'Fade window', n => n + '%'],
      ['ejecta', 'Outgoing stars']
    ]],
    ['Badge style', 'type', [
      ['fontSize', 'Wordmark size', 'px'], ['padding', 'Stage padding', 'px'],
      ['background', 'Background'], ['text', 'Wordmark']
    ]]
  ];

  // Each pair describes the same setting in two voices.
  const explanations = {
    letterSize: ['Set the diameter of the small dots that make up the name.', 'Big dot make thick letter.'],
    letterOpacity: ['Blend the dotted name with the original type. Lower values show more type.', 'Turn down dots. See more name.'],
    builders: ['Reserve part of the swarm for the rebuild. The grid fits up to 360 regions.', 'Some stars go far. Some fix badge.'],
    destruction: ['Set how long the hole takes to tear the badge apart.', 'How long hole chew?'],
    twist: ['Wind fragments more tightly around the hole as they fall in.', 'Tiny bits spin more.'],
    sequence: ['Start in the center, at the edges, on the left or at scattered points.', 'Pick where fixing start.'],
    reconstruction: ['Set the return window for builders. Shorten it to finish before the other stars disperse.', 'Small time, badge come back fast.'],
    excursion: ['Send builders farther out before they curve home.', 'Star take long way home.'],
    builderSize: ['Scale the stars carrying pieces of the badge.', 'Big builder easy to see.'],
    effect: ['Add a local effect when a star lands. Randomized mixes the four visible effects.', 'Pick little boom. Silent skip boom.'],
    intensity: ['Set the strength of each impact. Zero turns them off.', 'How bright little boom?'],
    duration: ['Set how long each impact glows before fading away.', 'Glow go away slow or fast.'],
    probability: ['Chance per arrival, limited by space and the shared effect budget.', 'More lucky stars make boom. Room still limited.'],
    fragments: ['Set the number of pieces in a fragmentation burst, including in Randomized mode.', 'How many crumbs fly off?'],
    palette: ['Use ink and disk colors, a custom tint, a color family or a random mix. Effect choice stays independent.', 'Pick colors for boom.'],
    impactColor: ['Choose a single tint for the Custom palette.', 'All booms wear this color.'],
    mobileCount: ['Set the number of stars on touch-only devices. Zero stops the drift.', 'Phone stars. Zero make them sleep.'],
    mobileDrift: ['Set the drift speed on touch-only devices. Touching the screen leaves the motion alone.', 'Phone stars float faster. Finger do nothing.'],
    pursuitTime: [
      "Typical time followers spend chasing after you leave the activation zone. Distance speeds up the clock.",
      "Dot chase until tired. Far mouse tire dot fast."
    ],
    blackHole: [
      "Show the dark center and rotating arcs as the returning stars spiral inward.",
      "Hungry sky wear rings. Take rings off, sky still hungry."
    ],
    gravity: [
      "Increase the inward acceleration so stars reach the horizon earlier.",
      "Strong pull. Stars take shortcut to middle."
    ],
    horizon: [
      "Set the size of the dark center. A wider rim swallows sparks sooner.",
      "Bigger mouth. More stars fit."
    ],
    orbit: [
      "Add sideways speed so falling sparks curl around the rim. At zero they fall almost straight in.",
      "Star run sideways. Hole still win."
    ],
    lifetime: [
      "Extend the spiral before and after the badge breaks apart.",
      "How long shiny soup stir before big sneeze?"
    ],
    reach: [
      "In Page-wide mode, larger values let followers travel farther. Zero skips the chase.",
      "Big number, mouse go far with friends. Zero, no chase."
    ],
    dropoff: [
      "Higher values spend patience faster as the cursor moves away.",
      "More dots remember they left fire on."
    ],
    variety: [
      "Spread out the dots’ departure times and return paths. Even at zero they have individual timing.",
      "Low, tribe stay close. High, one dot go find ocean."
    ],
    returnSpeed: [
      "How quickly the wanderers sweep back into orbit around the badge.",
      "Slow walk home. Or smell dinner and RUN."
    ],
    brightness: [
      "Add white light inside each colored star. Set to zero for pure color.",
      "Put tiny sun in middle of dot."
    ],
    count: [
      "How many dots share the job of spelling the name and following you.",
      "Me count dots. One, two, many. Want more many?"
    ],
    structure: [
      "The first share forms the letters. The rest follow your cursor.",
      "First tribe spell name. Other tribe chase mouse."
    ],
    size: [
      "Make each dot finer or chunkier.",
      "Slide from grain of sand to tiny boulder."
    ],
    ink: [
      "Main color of the dots that form the letters.",
      "Pick war paint for name dots."
    ],
    blue: [
      "Colors the swarm and the </> symbol.",
      "Paint wild dots. Also little </> tracks."
    ],
    distance: [
      "Turn this up to wake the dots while your cursor is farther away.",
      "Big number, dots smell mouse two caves away."
    ],
    padding: [
      "Reserve space around the badge. In Local mode this also sets the drawing area.",
      "Bigger cave. Same door."
    ],
    assembly: [
      "Set how long the field takes to gather into the name and the cursor swarm.",
      "Short time, dots run to work. Long time, stop for berry."
    ],
    cohesion: [
      "Turn it up and dots hold their places more firmly and spring back faster.",
      "Strong vine tie dot to letter. Dot try leave. Yoink."
    ],
    pull: [
      "Tighten tracking and gently tug the letters. Zero skips pursuit.",
      "Rub meat on mouse. More meat, dots chase harder."
    ],
    radius: [
      "How far your cursor can reach into the letters to tug on dots.",
      "Mouse grow long arms. Grab dots far across name."
    ],
    separation: [
      "Give the dots in the swarm more space between neighbors.",
      "Dot need elbow room. Dot have no elbow. Still need."
    ],
    damping: [
      "Lower values let dots bounce past their spots. Higher ones soften the landing.",
      "Low, dot go boing. High, dot land in mud."
    ],
    strength: [
      "Give stars a faster launch and more time to coast into place.",
      "Big push now. Lazy float later."
    ],
    fontSize: [
      "Resize the name and the letters the dots build.",
      "Make name big. Now mammoth read too."
    ],
    background: [
      "The surface behind the name and symbol.",
      "Paint rock behind name."
    ],
    text: [
      "The color of the name at rest.",
      "Paint name while dots sleep."
    ],
    stagger: [
      "Spread the first glimmers over the gathering time. At zero, stars wake together but travel at different speeds.",
      "All stars wake at once? Or some hit snooze?"
    ],
    curvature: [
      "Bend the routes toward the badge and back out to the field.",
      "Straight path or scenic goat trail?"
    ],
    contrast: [
      "Thicken the dark outline around flying dots to keep them visible on pale pages.",
      "Dark crust on shiny pebble. Good in snow."
    ],
    opacity: [
      "Set how solid the flying stars look. The letters have their own opacity.",
      "See through flying rock? You choose."
    ],
    glow: [
      "Set the strength of the soft light around each moving star.",
      "More light leak out of dot."
    ],
    halo: [
      "Extend the glow in units of the star’s radius. Requires some glow.",
      "How far little sun reach? Need glow first."
    ],
    trails: [
      "Stretch fine streaks behind a few fast-moving stars. Zero leaves only dots.",
      "Fast rock grow tail. Zero, tail fall off."
    ],
    shadow: [
      "Choose a dark outline that stands out on your lightest surface.",
      "Paint edge of shiny pebble."
    ],
    core: [
      "Choose the color inside the event horizon.",
      "Pick color of bottomless pit."
    ],
    accretion: [
      "Color the hottest orbiting stars, the rim and the final compressed light.",
      "Pick fire color for hungry sky."
    ],
    ejecta: [
      "Set the main color of the stars scattering back across the page.",
      "Paint stars that fly away."
    ],
    dispersal: [
      "Time for the last stars to reach their new resting positions.",
      "How long stars fly before nap?"
    ],
    fade: [
      "Set how much of each outward journey is spent fading to invisible.",
      "Big number, stars start hiding sooner."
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
      const options = choices[name];
      const input = document.createElement(options ? 'select' : 'input');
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
      if (options) {
        for (const key of options) input.add(new Option(key[0].toUpperCase()+key.slice(1),key));
        row.append(input, hint);
        controls.append(row);
      } else if (toggle) {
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
        if (title === 'Arrival effects' && name !== 'effect') {
          input.disabled = settings.effect === 'silent' ||
            (name === 'impactColor' && settings.palette !== 'custom') ||
            (name === 'fragments' && !['fragmentation','randomized'].includes(settings.effect));
        }
        if (toggle) { input.checked = current; return; }
        input.value = current;
        if (options) return;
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
        if (options) redraw();
        else render(signature.settings);
      });
      renderers.push(render);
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
  const modes = root.querySelector('.explanations');
  modes.addEventListener('change', event => explain(event.target.value));
  explain(modes.querySelector(':checked').value);
  connect(initial);
  new ResizeObserver(() => signature.invalidateBounds()).observe(byId('panel'));
  byId('replay').addEventListener('click', () => {
    beforeReplay?.();
    signature.preview();
  });
  byId('defaults').addEventListener('click', () => {
    signature.update(defaults);
    redraw();
  });

  // Validate a complete patch before changing a single setting. Legacy click
  // timings have no direct equivalent. Missing fields use this build's defaults.
  const limit = 16384;
  const retired = { ambient:[0,48], drift:[0.2,3], collapse:[90,260], compression:[0.55,2], burst:[180,480] };
  function parse(text) {
    if (text.length > limit || new Blob([text]).size > limit) throw Error('Maximum size is 16 KiB.');
    let data;
    try { data = JSON.parse(text.replace(/^\uFEFF/, '')); }
    catch { throw Error('Check the JSON syntax.'); }
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('Expected a settings object.');
    const patch = {};
    let skipped = 0;
    for (const [key,value] of Object.entries(data)) {
      if (Object.hasOwn(retired,key)) {
        const [min,max] = retired[key];
        if (!Number.isFinite(value) || value < min || value > max) throw Error('Invalid legacy value for '+key+'.');
        skipped++;
        continue;
      }
      if (!Object.hasOwn(defaults,key)) throw Error('Unknown setting “'+key.slice(0,48)+'”.');
      const valid = ranges[key] ? Number.isFinite(value) && value>=ranges[key][1] && value<=ranges[key][2] :
        choices[key] ? choices[key].includes(value) : key === 'blackHole' ? typeof value === 'boolean' :
        typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
      if (!valid) throw Error('Invalid value for '+key+'.');
      patch[key] = value;
    }
    if (!Object.keys(patch).length) throw Error('No supported settings found.');
    return { settings:{ ...defaults, ...patch }, skipped };
  }

  const dialog = byId('export-dialog'), json = byId('json'), file = byId('preset-file');
  const feedback = byId('copy-status'), download = byId('download');
  let blob, revision = 0;
  function release() {
    if (blob) URL.revokeObjectURL(blob);
    blob = null;
    download.removeAttribute('href');
    download.setAttribute('aria-disabled','true');
  }
  function exportCurrent() {
    release();
    json.value = JSON.stringify(signature.settings, null, 2);
    blob = URL.createObjectURL(new Blob([json.value], { type: 'application/json' }));
    download.href = blob;
    download.removeAttribute('aria-disabled');
  }
  byId('show-export').addEventListener('click', () => {
    exportCurrent();
    feedback.textContent = '';
    dialog.showModal();
    json.select();
  });
  json.addEventListener('input', () => {
    revision++;
    release();
    feedback.textContent = 'Apply to validate and enable download.';
  });
  file.addEventListener('change', async () => {
    const source = file.files[0];
    if (!source) return;
    const pending = ++revision;
    file.value = '';
    if (source.size > limit || !/\.json$/i.test(source.name)) {
      feedback.textContent = 'Choose a .json file up to 16 KiB.';
      return;
    }
    try {
      const text = await source.text();
      if (pending !== revision) return;
      release();
      json.value = text;
      feedback.textContent = 'File loaded. Choose Apply JSON to use it.';
    } catch {
      if (pending === revision) feedback.textContent = 'Could not read the file.';
    }
  });
  byId('apply-json').addEventListener('click', () => {
    revision++;
    try {
      const { settings, skipped } = parse(json.value);
      signature.update(settings);
      redraw();
      exportCurrent();
      feedback.textContent = 'Settings applied.'+(skipped ? ' Ignored '+skipped+' retired settings.' : '');
    } catch (error) {
      feedback.textContent = error.message;
    }
  });
  byId('copy-json').addEventListener('click', async () => {
    const token = revision;
    try {
      await navigator.clipboard.writeText(json.value);
      if (revision === token) feedback.textContent = 'Settings copied.';
    } catch {
      if (revision !== token) return;
      json.select();
      feedback.textContent = 'Text selected. Use your device’s Copy command.';
    }
  });
  byId('dismiss').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { revision++; release(); });
  return { connect };
};
