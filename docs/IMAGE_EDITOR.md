# Wardrobe AI — Image Editor (crop + manual background removal)

> Status: implemented alongside Phases 1–5 (post-MVP enhancement). This document
> records the design so the feature can be reviewed and extended. It intentionally
> stays inside the project's hard constraints: **Expo Go compatible, fully
> offline, no native modules, no AI dependency** (ADR-008 / ADR-010).

## 1. Why

The Add / Edit flow used the OS image picker's native crop UI
(`ImagePicker` `allowsEditing: true`). That sheet cannot be extended with a
"remove background" action, and it produces an opaque JPEG. This feature adds an
**in-app image editor** that runs after picking and before saving:

1. **Crop** (replacing the native crop).
2. **Remove background** — manual: brush eraser + magic wand.
3. **Auto-trim** to the remaining content bounding box.

Automatic (model-based) removal is out of scope for now — see §8.

## 2. Constraints that shape the design

- **No dev build.** Only packages bundled in Expo Go are allowed. Skia, ONNX,
  MLKit subject-segmentation and iOS Vision are therefore all rejected (they are
  native modules requiring a development build).
- **No network.** Every pixel operation is local.
- **Transparency ⇒ PNG.** The store historically forced JPEG (ADR-006);
  background-removed items are stored as PNG with an alpha channel. The database
  schema is unchanged: `image_path` / `thumbnail_path` already hold the relative
  filename, so the extension simply varies by item.
- **Pure logic stays testable in Node.** All raster math lives in RN-free modules
  (`src/files/imaging/*`) unit-tested under the `core` jest project. Only the thin
  Expo adapter and the React component touch Expo/RN.

## 3. Pipeline

```
pick (allowsEditing: false)
  └─ ImageEditor
       ├─ load source → ImageManipulator.resize(≤EDITED_MAX_SIZE)
       │                 .renderAsync() → saveAsync({ format: PNG, base64: true })
       ├─ fast-png decode → RGBA (Uint8Array)
       ├─ user edits → mask (Uint8Array, one byte per pixel; 0 = keep, 255 = remove)
       ├─ applyMask   → set alpha 0 where mask ≠ 0
       ├─ contentBounds (auto-trim) + cropRgba
       ├─ fast-png encode → PNG bytes
       ├─ write cache file (expo-file-system File API)
       └─ return { uri, hasTransparency, width, height }
  └─ imageStore.importFrom(uri, id, format)   // png when hasTransparency
```

`hasTransparency` is true when the user removed at least one pixel; otherwise the
editor keeps the JPEG path and the result is byte-identical in spirit to today.

### 3.1 Choosing a working resolution

Editing happens at most at `EDITED_MAX_SIZE` (1080 px on the long edge). This is
deliberately below the stored cap (`FULL_MAX_SIZE` 1600): decoding/encoding a
large PNG in JS is the dominant cost when the editor opens and saves, and 1080px
is ample for a wardrobe photo. The magic wand flood-fills a downscaled copy
(`WAND_MAX_SIZE` 384) and upscales the selection back, so a tap stays snappy.
Brush rasterisation, the checkerboard preview and the final composite are
O(pixels) and run once per stroke / export.

## 4. Pure modules (`src/files/imaging/`)

| Module | Responsibility |
|---|---|
| `types.ts` | `RgbaImage`, `MaskImage`, `CropRect`, `BrushStroke`, `RemovalOperation` |
| `raster.ts` | `createRgba`, `applyMask`, `cropRgba`, `contentBounds`, `cloneRgba`, `hasTransparentPixel`, `downscale` |
| `mask.ts` | `createMask`, `stampBrush`, `floodSelect` (tolerance), `mergeSelection`, `setMaskValues`, `maskHasRemovals` |
| `preview.ts` | `renderCheckerOverlay` — checkerboard where pixels were removed |
| `coordinates.ts` | `containRect`, `mapTouchToImage`, `imageRectToView`, `viewRectToImage`, `resizeCropRect` |
| `png.ts` | `pngToRgba` (1–4 channels, 8/16-bit), `rgbaToPngInput` |
| `base64.ts` | `bytesToBase64` (Hermes has no reliable `btoa`) |

`RgbaImage` is `{ width, height, data: Uint8Array }` with RGBA order.
`MaskImage` has one byte per pixel: `0` keeps the pixel, non-zero removes it.
An undo entry stores the `Uint32Array` of pixel offsets that a brush stroke or
wand tap flipped from 0 → 255, so undo/redo is exact and cheap.

## 5. Expo adapter (`src/files/expo-image-editor.ts`)

Thin, mirrors `expo-image-store.ts`:

- `loadForEditing(uri, size)` → manipulator (decode/EXIF/downscale/PNG) → `File.bytes`
  → `fast-png` decode → `pngToRgba`.
- `saveEditedImage(image)` → `fast-png` encode → cache `File` → `{ uri, width, height }`.
- `maskOverlayDataUri(mask)` → `fast-png`-encoded checkerboard as a `data:` URI,
  rendered over the photo to show the removed area as transparency.

`fast-png` (pure JS, fflate-based) is used for decode/encode. `upng-js` is the
documented fallback if `fast-png` misbehaves under Hermes.

**Hermes text-encoding note:** `fast-png` → `iobuffer` runs `new TextEncoder()`
at module load, and Expo's winter runtime provides only a **UTF-8-only**
`TextDecoder` (it throws `RangeError: Unknown encoding: latin1`). `fast-png`
also does `new TextDecoder('latin1')` for PNG tEXt chunks. So
`src/files/imaging/text-encoding.ts` installs a `TextEncoder` when missing and
**wraps** the runtime `TextDecoder` so unsupported labels fall back to our
decoder. `fast-png` is then imported lazily only *after* this runs.

## 6. Storage changes

- `image-paths.ts` — extension-aware helpers; `MANAGED_IMAGE` regex widened to
  accept `images/items/<id>(.thumb)?.jpg|.png` so the orphan sweep and backup
  guards continue to recognise our files.
- `image-store.ts` / `expo-image-store.ts` — `ImageProcessor.process` takes a
  `format` (`jpg` | `png`) and preserves alpha for PNG.
- `use-save-item.ts` — passes the editor's format through; when an item switches
  format on replace, the previous extension's files are deleted after commit (the
  startup orphan sweep is the backstop).
- `DATA_MODEL.md §5`, `ARCHITECTURE.md` ADR-006 and the Phase 8 backup path regex
  are updated to include `.png`.

## 7. UI (`src/features/image-editor/`)

- `use-image-editor.ts` — state machine: tool (`crop` | `brush` | `wand`), brush
  size, wand tolerance, crop rect, removal history (undo / redo), preview overlay,
  transient notices and export.
- `image-editor.tsx` — full-screen editor. The source photo is laid out
  immediately from the picker dimensions (the pixel buffer loads behind a
  non-blocking "Preparing photo…" caption), so opening feels instant. Gestures
  use React Native's raw responder props (`onResponderGrant/Move/Release`).
  The committed removals are previewed by a checkerboard overlay image, while the
  **in-progress brush drag is drawn live with `react-native-svg`** so the eraser
  follows the finger without any JS re-encode. Crop handles sit in an
  un-clipped layer with a dimmed surround.

Toolbar: tool switch, size / tolerance stepper, **Undo**, **Redo**, **Auto-trim**
(crop tool), **Zoom to crop** (crop tool), **Reset**, **Skip**, **Use photo** and
**Discard**.

- **Wand** has a `Keep tapped` / `Remove tapped` toggle. Default `Keep` floods the
  tapped region and removes everything else (a one-tap cut-out); `Remove` floods
  and removes just the tapped region. Runs on a downscaled copy for speed; a tap
  that changes nothing reports it.
- **Crop zoom** scales the image so the crop rectangle fills the viewport
  (`cropZoomLayout`), re-fitting live as the corners are dragged. The crop handles
  sit in an un-clipped layer above the image.
- **Erase** follows the finger via an SVG path; a stroke is broken when the finger
  leaves the image so re-entering elsewhere never paints a line across it.

Feedback: a spinner covers the image while the wand/save is working, and a
transient caption reports what happened (e.g. "Nothing to trim yet — remove the
background first.").

### Integration

- `use-image-picker.ts`: `allowsEditing: false`; returns the asset's
  `{ uri, width, height }`.
- `(tabs)/add.tsx`: after picking, show the editor; **Use photo** feeds the result
  (and its format) to the existing `useCreateItemWithImage`; **Skip** uses the raw
  pick; **Discard** drops it.
- `item/[id].tsx`: the two "Replace photo" buttons run through the same editor.

## 8. Out of scope — automatic removal (future)

A one-tap "Auto" removal needs a segmentation model, which means a **development
build** and lifting the Expo-Go/offline constraint. Candidate paths (research in
ARCHITECTURE §10): iOS `VNGenerateForegroundInstanceMaskRequest`, Android ML Kit
Subject Segmentation, or ExecuTorch/ONNX with a bundled model. The editor's
result interface (`{ uri, hasTransparency }`) is designed so an "Auto" button can
later plug in behind a dev-build feature flag without touching the storage layer.

The magic wand is the current "assist": a tap selects a contiguous,
colour-similar region and removes it in one action.

## 9. Testing

- `tests/files/imaging/*` (node): brush stamping, wand flood fill + tolerance,
  mask application, crop, content bounds, coordinate/crop maths, PNG
  normalisation and base64.
- `tests/files/image-paths.test.ts` and `tests/files/image-store.test.ts`: PNG
  variants + old-format cleanup on replace.
- `tests/app/image-editor.test.tsx` (jest-expo): toolbar render, tool switching,
  skip, and the `onDone` export path.

## 10. Risks

| Risk | Mitigation |
|---|---|
| JS-thread cost on ~1 MP images (wand + PNG encode) | explicit-stack flood fill; `EDITED_MAX_SIZE` cap; debounced preview; async save with progress indicator |
| `fast-png` under Hermes (TextDecoder / deflate) | uses `fflate` + `iobuffer` only; validated by bundling; `upng-js` fallback documented |
| Gesture/coordinate errors across aspect ratios | Isolated, unit-tested `coordinates.ts` |
| Old jpg↔png file left behind on replace | Post-commit deletion + guarded orphan sweep |
