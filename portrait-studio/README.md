# Interactive 3D Character

A standalone Three.js and TypeScript playground for a depth-mapped portrait. The playground lives in its own directory so it can be tested independently of the portfolio.

## Run locally

Use Node.js 22.12 or newer. From this directory, run:

```sh
npm ci
npm run dev -- --host localhost --port 3000 --strictPort
```

Open [localhost:3000](http://localhost:3000). To build the static site, run `npm run build`. To serve the built version locally, run `npm run preview -- --host localhost --port 3000 --strictPort` after stopping the development server. Vite writes the build to `dist/`.

## Playground

| Control | What it does |
| --- | --- |
| Live | Interactive relief with gaze, blinks, breathing and click reactions |
| Depth | Grayscale inverse depth, with closer surfaces shown lighter |
| Mesh | Wireframe view of the depth-displaced mesh |
| Source | Unanimated source image in its original proportions |
| Motion | Rotation targets, smoothing, relief, perspective and behavior toggles |
| Scene | Camera distance, character scale, background, quality and animation settings |
| Debug | Alternate controls for the diagnostic views |
| Import image | Opens a local image in Source mode. Live mode can preview it using the sample relief |
| Reset defaults | Restores the initial configuration values |
| Restore sample | Switches back to the bundled portrait after an import |

Move the cursor across the page to steer the portrait. Move off the page to return to neutral. On touch devices, drag on the portrait or tap for a small reaction. The stage allows vertical page scrolling. Image imports remain in browser memory and are discarded when you leave or reload the page.

## Component integration

Copy `src/{portrait,settings,motion,shaders}.ts` and the desired assets into your site. The component takes an existing host element and has no dependency on the playground controls. Give its host a defined height and a positioned layout. Port the `#portrait`, `#portrait canvas`, `.portrait-fallback` and `.ready .portrait-fallback` rules from `src/style.css` to the host's selector. The background and grid rules are optional.

```ts
import { Portrait } from './portrait'
import { defaults, bundledPortrait } from './settings'

const host = document.querySelector<HTMLElement>('#portrait')
if (!host) throw new Error('Missing portrait host')

const settings = { ...defaults, horizontal: 12, quality: 'Medium' }
const portrait = new Portrait(host, {
  ...bundledPortrait,
  image: '/portrait-assets/portrait.webp',
  map: '/portrait-assets/depth.webp',
  cutout: '/portrait-assets/cutout.webp',
}, settings)

// Pass a complete settings object for live changes.
portrait.update({ ...settings, breathing: false })

// Call on route teardown or from a React effect cleanup.
// portrait.dispose()
```

A source specifies the image URL, packed map URL, width-to-height aspect ratio, two eye regions, and optionally a cutout and `extracted: true`. Each eye region is `[centerX, centerY, radiusX, radiusY]` in normalized UV coordinates with the origin at the lower left. Call `setSource()` to replace the textures without remounting. The optional constructor callback receives load and fallback status. In React, instantiate once from a ref in an effect and dispose it during cleanup.

## Asset pipeline

The bundled asset is a provisional recreation based on the image visible in the original brief. The exact original texture and the five reference photos were unavailable as workspace files. The sample uses a Depth Anything V2 Small ONNX depth model and the U²-Net lightweight segmentation model. The optional sample refinement adds local relief at the nose, glasses, ears and collar. For another source, run the same pipeline without that positional refinement, then calibrate the eye regions in `settings.ts`.

```sh
python -m venv .venv
# Activate .venv using the command appropriate for your shell.
python -m pip install pillow numpy onnxruntime
curl -fL -o depth-model.onnx https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/main/onnx/model_quantized.onnx
curl -fL -o matte-model.onnx https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx
python scripts/prepare_assets.py your-portrait.png --depth depth-model.onnx --matte matte-model.onnx
```

| Generated asset | Purpose |
| --- | --- |
| `portrait.webp` | Original projection texture and source comparison |
| `cutout.webp` | Immediately visible alpha-matted fallback |
| `depth.webp` | Lossless packed map with inverse depth in red and foreground matte in green |
| `depth-preview.png` | Grayscale depth image for visual inspection or refinement |

Keep the two model weights outside the repository. The shipped application uses precomputed assets and does not download or run either model in the browser.

## Rendering and motion

- `portrait.ts` owns the scene, camera, textures, subdivided plane, animation loop, sizing, visibility and teardown.
- `shaders.ts` applies depth displacement and neutral-camera projection compensation. The fragment shader preserves baked source lighting and uses local eye texture sampling for gaze and eyelid closure.
- `motion.ts` handles pointer normalization, exponential smoothing and randomized blinks. Gaze is sampled within two separate bounded regions. Breathing displaces lower mesh vertices, and the click reaction adds a small timed tilt.
- `settings.ts` defines public defaults and the sample source. `panel.ts` and `main.ts` implement the standalone controls and import workflow.
- Render quality sets the mesh density and caps pixel ratio. The loop pauses when the canvas is out of view or the document is hidden. Reduced motion uses a stationary render. The static fallback is available during initialization and WebGL loss.

## Validation and limitations

Checked the standalone build and exercised the browser controls on desktop and a 390 px touch viewport in Chromium. Captured neutral, left, right, up, down, return, click and depth views for inspection. The WebGL-disabled path was tested separately. Software rendering in Chromium validates behavior and does not establish frame rates on physical desktop or mobile hardware.

The portrait is a single-view reconstruction. The displayed rotation settings are input targets, with conservative rendering angles and depth-based parallax to protect the source proportions. Profile views, accessory backs and occluded skin are unavailable from this input. The stage fills revealed areas with its own background, and the lower edge inherits the original crop. The glasses and reflections come from the source photo. Gaze and blinking are localized texture approximations. Hover adds mild gaze engagement and click adds tilt. Imported images use approximate sample geometry until a matching depth map is generated.

For higher fidelity, start with the exact source file, regenerate its depth and matte, retune the eye regions, and create closed-eyelid and glasses layers. Use the additional face views for multi-view reconstruction if wider angles are required. Benchmark on target mobile and desktop hardware before portfolio integration.
