# bitJackLabs Signature 1.0.0

An HTML credit link with optional Canvas 2D motion. No dependencies, build step or tracking.

[Live Demo](https://bitjacklabs.github.io/bitjacklabs-signature/) · Availability pending deployment verification.
[Source](https://github.com/bitJackLabs/bitjacklabs-signature) · [Standalone example](example.html) · [MIT license](LICENSE) · [Assets](NOTICE.md) · [Security](SECURITY.md)

## Try it

Open `index.html` from disk or a static server. Cross the badge, move away and hold still as particles return. The badge opens the linked profile immediately. **Replay effect** shows the complete click sequence without navigation. **Signal the lighthouse** runs the separate Lab scene. Use Escape to leave.

## Install

Copy the two `src/` files, preserve the license and use the footer markup from [example.html](example.html). Set a trusted absolute HTTPS destination in the anchor. Keep its accessible name, new-tab attributes, wordmark and decorative canvas. Load the CSS in the head and the classic script after the markup.

```html
<link rel="stylesheet" href="src/signature.css">
<!-- Place the footer here, inside the body. -->
<script src="src/signature.js"></script>
<script>
  const root = document.querySelector('.bjl-signature');
  const signature = BitJackLabsSignature.mount(root, {}, undefined, {
    motion: 'full', territory: 'local'
  });
</script>
```

For a strict content security policy, put initialization in a permitted external script. Credit text inherits the host font and color. Set `--bjl-focus` on the component for contrast with the surrounding surface.

## Configure

1. The first argument selects one root. Repeated mounts return its controller. Call `destroy()` before removing or remounting.
2. Pass the Lab’s **Export JSON** object as the second argument. `signature.settings` returns a copy. Use `signature.update({ ambient: 0 })` for a partial change and `signature.update(BitJackLabsSignature.defaults)` to reset. Missing values use defaults on mount. See [ranges and defaults](src/signature.js) for all 33 options.
3. An optional status callback receives phase, count, running, fps and following. Use `signature.preview()` for a local replay.
4. The fourth argument contains host policy. It stays out of presets, along with Lab preferences. Remount to change it.

| Option | Behavior |
| --- | --- |
| `motion` | `full` by default, `click` for primary-pointer clicks only, `static` for the native link. Invalid motion strings select Static. |
| `territory` | `local` by default. Explicit `page` allows travel after real engagement in Full mode. Invalid options and legacy element arrays keep travel local. |
| `host`, `zIndex` | Connected HTML element, default body. Integer stacking priority from −100000 to 100000, default 2. Keep below important UI. Restrictive ancestors or invalid hosts can prevent page travel. |

Distance wakes local assembly. Padding reserves space. Reach scales how quickly distance drains individual pursuit time. Zero reach keeps particles local. Return speed and damping control settlement. Set ambient to zero for still idle. The default click takes about 1.42 s. Set `blackHole: false` for the 570 ms burst alone.

Use `invalidateBounds()` after host layout changes and `setSuspended(true)` during modal experiences. Resume with `setSuspended(false)`. The temporary layer ignores pointer events. Each script copy limits concurrent flight layers to three and local surfaces to twelve. Drawing failures restore the native link. Remount after correcting the cause.

## Limitations

Reduced motion and unsuitable pointer capabilities suppress animation. Keyboard activation, modified clicks and new-tab navigation remain native and may interrupt the effect. Test focus, contrast, touch and layout on the target host. System fonts affect fine lettering.

Full mode drifts continuously without a built-in pause control. Assess [Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html), [interaction animation](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html) and [flash limits](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html). Where appropriate, offer a host-level pause mechanism or choose Click only or Static. Reduced motion alone does not establish compliance.
