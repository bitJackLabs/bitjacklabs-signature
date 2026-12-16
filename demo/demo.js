(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const root = document.querySelector('.bjl-signature');
  const motion = byId('preview-motion');
  const territory = byId('preview-territory');
  const create = settings => window.BitJackLabsSignature.mount(root, settings, undefined, {
    motion: motion.value, territory: territory.value, zIndex: 2
  });
  const tuner = window.BitJackLabsTuning(document, create({}), state => {
    territory.disabled = motion.value !== 'full';
    byId('instructions').textContent = state.phase === 'ambient' ? 'Gentle drift only on touch screens.' :
      byId('replay').disabled ? 'Static preview. The demo stays on this page.' :
      territory.value === 'page'
        ? 'Approach the badge, then move away. Watch the stars consume and rebuild it. This preview stays on the page.'
        : 'Approach and move away to see the cycle within the badge padding.';
  });
  document.documentElement.classList.add('ready');
  function remount() {
    const previous = window.BitJackLabsSignature.mount(root);
    const settings = previous.settings;
    previous.destroy();
    tuner.connect(create(settings));
  }
  motion.addEventListener('change', remount);
  territory.addEventListener('change', remount);
  for (const controls of document.querySelectorAll('aside, .bar, #export-dialog, .monitor')) {
    controls.addEventListener('pointermove', event => event.stopPropagation());
  }
  for (const name of ['full', 'narrow']) {
    byId(name).addEventListener('click', () => {
      document.querySelector('.stage-frame').classList.toggle('phone', name === 'narrow');
      byId('narrow').setAttribute('aria-pressed', name === 'narrow');
      byId('full').setAttribute('aria-pressed', name === 'full');
    });
  }
})();
