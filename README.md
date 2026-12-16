# bitJackLabs Signature 3.0.0

A native footer credit that dissolves into a black hole and rebuilds itself as particles land. Two files add optional Canvas 2D motion. No build step, tracking or runtime dependencies.

[Signature Lab](https://bitjacklabs.github.io/bitjacklabs-signature/) · [Standalone example](example.html) · [Download v3.0.0](https://github.com/bitJackLabs/bitjacklabs-signature/releases/tag/v3.0.0) · [MIT license](LICENSE) · [Credits](NOTICE.md) · [Security](SECURITY.md)

## Try it

Extract the ZIP with its folders intact. Open `index.html` directly in a browser. Move a mouse toward the badge, then across the page. Some stars form the lettering, others follow the pointer and gradually peel away. A black hole consumes the returning swarm and the entire visible badge. As the stars scatter, individual arrivals restore real pieces of the badge, starting at the edges. Once the last sparks fade, desktop animation stops.

**Replay cycle** shows the whole sequence. **Narrow** changes preview width. Choose **Casual** or **Caveman** for control hints. **Signal the lighthouse** starts the separate celestial whale scene. Escape exits the scene or stops the particle cycle. The Lab badge stays on the page. **View Source** opens the repository.

Open `example.html` to try the actual link. Clicks and keyboard activation follow the link immediately, even during destruction. Its hit area, accessible name and keyboard outline remain independent of the moving surface.

## Install

1. Copy [signature.css](src/signature.css) and [signature.js](src/signature.js), retain the license and keep their relative URLs correct.
2. Copy the complete `.bjl-signature` markup from [example.html](example.html) into your footer. Set a trusted absolute HTTPS destination and an accurate accessible name. Keep the decorative canvas, icon and new-tab protections. The credit inherits surrounding text styles. Set `--bjl-focus` on the root to suit the background.
3. Load the stylesheet in the head. Load the classic script once after the markup, followed by your initialization code. For a strict script policy, use two permitted external scripts in dependency order.

```html
<link rel="stylesheet" href="src/signature.css">
<!-- Place the example's credit markup in the body. -->
<script src="src/signature.js"></script>
<script>
  const credit = BitJackLabsSignature.mount(
    document.querySelector('.bjl-signature'),
    {},
    undefined,
    { motion: 'full', territory: 'page', zIndex: 2 }
  );
</script>
```

The second argument accepts visual settings. The optional third argument is a status callback. The fourth argument defines host policy. Mounting the same root again returns its controller. Destroy it first to change policy.

| Host option | Behavior |
| --- | --- |
| `motion` | `full` by default. Use `static` for the ordinary link. Legacy `click`, Click Only and unsupported strings resolve to Static. |
| `territory` | Defaults to `local` within the padded stage. Choose `page` for a temporary, pointer-transparent viewport canvas and pursuit. Old element grants fall back to local rendering. |
| `host`, `zIndex` | Defaults to the document body and 2. Choose a connected HTML element in this document and an integer from −100000 to 100000. Transformed or clipped ancestors can prevent page travel. Keep important controls above the effect. |

### Controller

- `credit.settings` returns a copy. Call `credit.update({ effect: 'neon', palette: 'random' })` for a partial change. Reset with `credit.update(BitJackLabsSignature.defaults)`.
- `credit.available` indicates desktop motion eligibility. `credit.preview()` requests a cycle and returns false when unavailable or out of view. `credit.subscribe(callback)` returns an unsubscribe function. Reports include phase, count, following, absorbed, restored, regions, impacts, running and fps.
- Call `credit.invalidateBounds()` after moving the footer. Use `credit.setSuspended(true)` while a modal is open and `credit.setSuspended(false)` on close. Call `credit.destroy()` when disposing of a component. Failure or suspension restores the normal badge.

### WordPress

Place the credit once in the footer or shared footer part. Enqueue the component stylesheet and classic script with version `3.0.0`. Make a separate initializer depend on the script and run it after the markup is available. Inspect saved template overrides, focus contrast and stacking around menus and the admin bar. Check script order after optimization. The theme only needs the component and initializer. Keep the Lab and its tuning interface separate.

## Presets and the 59 settings

**Preset JSON** displays the effective visual settings. Download a file or select and copy the text. Paste a preset or choose a local JSON file and press **Apply JSON**. Changes last for the current page. To ship a preset, pass its reviewed object to `mount`. The Lab reads files locally and keeps the destination, host policy, preview size and hint preferences outside the preset.

| Group | Keys |
| --- | --- |
| Particle field | `count`, `structure`, `size`, `letterSize`, `letterOpacity`, `ink`, `blue` |
| Awakening | `distance`, `assembly`, `stagger`, `curvature` |
| Light & contrast | `contrast`, `opacity`, `brightness`, `glow`, `halo`, `trails`, `shadow` |
| Pursuit & return | `reach`, `pursuitTime`, `dropoff`, `variety`, `returnSpeed` |
| Motion & forces | `cohesion`, `pull`, `radius`, `separation`, `damping` |
| Black hole | `blackHole`, `gravity`, `horizon`, `orbit`, `lifetime`, `core`, `accretion` |
| Destruction | `destruction`, `twist` |
| Reconstruction | `builders`, `sequence`, `reconstruction`, `excursion`, `builderSize` |
| Arrival effects | `effect`, `intensity`, `duration`, `probability`, `fragments`, `palette`, `impactColor` |
| Touch screens | `mobileCount`, `mobileDrift` |
| Redistribution | `dispersal`, `strength`, `fade`, `ejecta` |
| Badge style | `fontSize`, `padding`, `background`, `text` |

- Numeric definitions in [the runtime](src/signature.js) and `BitJackLabsSignature.ranges` use `[default, min, max, step]`. Values snap to the nearest step. Times use milliseconds except `pursuitTime` in seconds. Distance and padding use CSS pixels. Zero reach skips pursuit. The activation range can extend beyond the padding.
- `sequence` accepts `edges`, `ripple`, `sweep` or `scatter`. `builders` requests a percentage of the existing swarm. Grid fitting caps the number of restoration regions at 360. The layout and timing of a rebuild are determined as collapse starts.
- `effect` accepts `silent`, `sparks`, `fire`, `neon`, `fragmentation` or `randomized`. Independent `palette` choices are `inherit`, `custom` (uses `impactColor`), `aurora`, `solar` and `random`. The default combines Sparks with random colors. Busy arrivals may skip decoration to stay within the limit of 20 impacts and 80 pieces. Every region still returns.
- `blackHole` is a boolean for the visible horizon and rings. Colors are six-digit hex strings such as `#70afff`. Inspect `BitJackLabsSignature.defaults` and `.choices` for the complete definitions.
- The Lab accepts flat objects up to 16 KiB. Missing settings use current defaults. Valid historical `ambient`, `drift`, `collapse`, `compression` and `burst` values are skipped. Unknown keys and invalid values reject the import. In application code, `update` ignores unsupported keys, retains prior values for invalid types and clamps finite numeric inputs.

## Motion and limits

Desktop starts dormant. The default 57 px proximity threshold responds to a primary mouse pointer. Crossing back during pursuit resumes the existing particles. Once the badge starts disappearing, reentry waits for reconstruction to finish. The next cycle uses the new distribution.

Touch-only devices show nine drifting stars close to the intact badge. Touch never steers them. Use `mobileCount: 0` to stop drift. The effect pauses offscreen and in hidden documents. Reduced motion and Static suppress animation. A missing script leaves the HTML link usable.

Each script instance allows three simultaneous viewport layers and twelve local canvases. Browser fonts, canvas support and host CSS affect rendering. Test on your target devices. Review contrast, repeated light pulses and movement over text. Provide a host pause control where needed or select Static. Reduced motion alone does not establish accessibility compliance.
