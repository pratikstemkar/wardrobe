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
       ├─ load source → ImageManipulator (decode + EXIF, resize ≤EDITED_MAX_SIZE)
       │                 → saveAsync(JPEG) → Skia decode → readPixels → RGBA
       ├─ user edits → mask (Uint8Array, one byte per pixel; 0 = keep, 255 = remove)
       │               shown as an Alpha_8 Skia image (no encode per edit)
       ├─ nothing erased → native crop of the working JPEG (or use it as-is)
       ├─ otherwise applyMask → cropRgba → Skia encodeToBytes(PNG) → cache file
       └─ return { uri, hasTransparency, width, height }
  └─ imageStore.importFrom(uri, id, format)   // png when hasTransparency
```

`hasTransparency` is true when the user removed at least one pixel; otherwise the
editor keeps the JPEG path and the result is byte-identical in spirit to today.

### 3.1 Choosing a working resolution

Editing happens at most at `EDITED_MAX_SIZE` (1080 px on the long edge), below
the stored cap (`FULL_MAX_SIZE` 1600), so brush/wand maths on the ~1 MP mask stay
instant. All decoding and encoding is native (manipulator + Skia); JS only
touches pixels for the mask maths and the final composite. The magic wand
flood-fills a downscaled copy (`WAND_MAX_SIZE` 384) and upscales the selection
back. A brush stroke is stamped into the mask **once, on release**.

## 4. Pure modules (`src/files/imaging/`)

| Module | Responsibility |
|---|---|
| `types.ts` | `RgbaImage`, `MaskImage`, `CropRect`, `BrushStroke`, `MaskValue`, `RemovalOperation` |
| `raster.ts` | `createRgba`, `applyMask`, `cropRgba`, `contentBounds`, `cloneRgba`, `hasTransparentPixel`, `downscale`, `resizeToLongEdge` |
| `mask.ts` | `createMask`, `stampBrush` (erase or restore), `stampSegments`, `splitPointBuffer`, `floodSelect`, `mergeSelection`, `applyOperation` / `revertOperation`, `maskHasRemovals` |
| `coordinates.ts` | `containRect`, `cropZoomLayout`, `mapTouchToImage`, `imageRectToView`, `viewRectToImage`, `resizeCropRect` |
| `colors.ts` | `dominantColors` (in-store colour detection) |

`RgbaImage` is `{ width, height, data: Uint8Array }` with RGBA order.
`MaskImage` has one byte per pixel: `0` keeps the pixel, non-zero removes it.
An undo entry stores the `Uint32Array` of pixel offsets an edit changed plus the
`value` it wrote (`255` erase/wand, `0` restore); undo writes the opposite value,
so undo/redo is exact and cheap.

## 5. Expo/Skia adapter (`src/files/expo-image-editor.ts`)

- `loadForEditing(uri, size)` → manipulator decode (with a decode-size hint),
  resize on the *decoded* long edge (Android can report pre-EXIF picker sizes)
  → JPEG → `Skia.Image.MakeImageFromEncoded` → `readPixels` (RGBA, unpremul).
  Returns `{ raster, image, uri }`: pixels for the maths, an `SkImage` to draw,
  and the working JPEG for crop-only saves.
- `maskToImage(mask)` → `Alpha_8` `SkImage` straight from the mask bytes.
- `saveEditedImage(image)` → Skia `MakeImage` → `encodeToBytes(PNG)` → cache file.
- `saveCroppedImage(uri, rect)` → native manipulator crop (nothing erased).
- `loadRaster(uri, size, max)` → small RGBA raster (in-store colour detection).

This replaced the old `fast-png` + base64 + TextDecoder-polyfill stack, which
decoded/encoded PNGs in JS on open, after every edit and on save.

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

- `use-image-editor.ts` — state machine: tool (`erase` | `restore` | `wand` |
  `crop`), brush size, wand tolerance, crop rect, edit history (undo / redo),
  the mask `SkImage`, transient notices and export. `commitStroke(buffer,
  radius, mode)` receives a finished drag from the canvas.
- `editor-canvas.tsx` — Skia canvas + Gesture Handler. Drawn in image-pixel
  space inside one transformed group: backdrop → layer[photo, mask (`dstOut`),
  strokes]. The live stroke, brush cursor and pinch-zoom are Reanimated shared
  values on the UI thread, so a drag never re-renders React; released strokes
  stay drawn as "pending" paths until the new mask image lands (no flicker).
  Gesture Handler reports touches relative to the canvas even outside it, so an
  off-image point breaks the stroke (this fixed the Android bug where dragging
  below the photo erased near its top — `locationY` was relative to the view
  under the finger).
- `brush-size-slider.tsx` — drag slider with ± buttons and a size preview.
- `image-editor.tsx` — layout, crop handles (plain views on top), overlay
  buttons and toolbar. The photo is shown from the picker dimensions while
  pixels decode.

Toolbar: **Erase · Restore · Wand · Crop**, brush-size slider / tolerance
stepper, **Undo**, **Redo**, **Reset**, **Skip**, **Use photo**, **Discard**.
Over the canvas: **hold to compare** with the original, **backdrop** cycle
(checkerboard / white / dark, colours from `EDITOR_COLORS` in `palettes.ts`) and
**reset zoom** while zoomed.

- **Erase / Restore** paint with one finger; **pinch** (1×–6×, focal-anchored,
  two-finger pan) zooms for detail. A second finger cancels the stroke in
  progress instead of painting. A brush cursor ring shows the size.
- **Wand** has a `Keep tapped` / `Remove tapped` toggle; taps are ignored while a
  fill is running.
- **Crop zoom** scales the image so the crop rectangle fills the viewport
  (`cropZoomLayout`); pinch-zoom is disabled in crop mode.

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

- `tests/files/imaging/*` (node): erase/restore stamping, stroke segments and
  breaks, undo/redo operations, wand flood fill + tolerance, mask application,
  crop, content bounds, long-edge resize, coordinate/crop maths.
- `tests/files/image-paths.test.ts` and `tests/files/image-store.test.ts`: PNG
  variants + old-format cleanup on replace.
- `tests/app/image-editor.test.tsx` (jest-expo, Skia canvas mocked): tool
  switching incl. Restore, skip/discard, JPEG fast path, PNG export after an
  erase, undo/redo state, off-image strokes, compare and backdrop controls.

## 10. Risks

| Risk | Mitigation |
|---|---|
| JS-thread cost on ~1 MP images | native decode/encode (Skia); one stamp per stroke; wand on a 384px copy; `EDITED_MAX_SIZE` cap |
| Skia/Reanimated/RNGH API churn | all three are Expo SDK modules bundled in Expo Go; pinned via `bunx expo install` |
| Gesture/coordinate errors across aspect ratios | Isolated, unit-tested `coordinates.ts` |
| Old jpg↔png file left behind on replace | Post-commit deletion + guarded orphan sweep |
