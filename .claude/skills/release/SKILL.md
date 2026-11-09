---
name: release
description: Cut and publish an Android release for the Wardrobe app — choose a semver version, bump app.json, run the checks, tag vX.Y.Z, and let the Android release workflow build and attach the signed APK. Use whenever the user asks to make, cut, ship, or publish a release, or to bump the app version.
---

# Release (Android)

Publish a versioned Android APK via
[`.github/workflows/release-android.yml`](../../../.github/workflows/release-android.yml).
The full reference is [`docs/RELEASING.md`](../../../docs/RELEASING.md) — read it if
anything here is unclear.

## Versioning model

| Place | Field | Rule |
|---|---|---|
| `app.json` | `expo.version` | semver, e.g. `0.0.1` |
| `app.json` | `expo.android.versionCode` | `major*10000 + minor*100 + patch` |
| git tag | `vX.Y.Z` | must match `expo.version` |
| GitHub Release | tag | `vX.Y.Z`, carries `wardrobe-X.Y.Z.apk` |

The workflow **re-derives** the version from the tag and stamps `app.json`, so the
tag is the source of truth. Still bump `app.json` in the same commit so the repo
and the running app agree.

`versionCode` must strictly increase between installs; the formula keeps it
monotonic as long as versions move forward.

## Preconditions

1. On `main` with a clean tree and the latest changes:
   ```sh
   git checkout main && git pull --ff-only origin main
   git status --short          # must be empty
   ```
2. The Android release workflow exists on `main`.
3. Checks are green locally (CI also runs them on `main`):
   ```sh
   bun run lint && bun run typecheck && bun run test   # not `bun test` (that skips Jest)
   ```

## Make the release

Pick the next version. For the very first release use `0.0.1`.

1. **Bump `app.json`** — set `expo.version` to `X.Y.Z` and
   `expo.android.versionCode` to `major*10000 + minor*100 + patch`
   (e.g. `0.0.1` → `1`; `1.2.0` → `10200`).

2. **Commit** (do not tag yet):
   ```sh
   git add app.json
   git commit -m "chore(release): vX.Y.Z"
   ```

3. **Tag and push** — pushing the tag triggers the build:
   ```sh
   git tag vX.Y.Z
   git push origin main
   git push origin vX.Y.Z
   ```

   > Never reuse or force-push a published tag. If the build fails, fix it, bump
   > to the next patch (`X.Y.(Z+1)`), and tag again.

4. **Watch the run**:
   ```sh
   gh run list --workflow=release-android.yml --limit 3
   gh run watch                 # follow the newest run to completion
   ```
   The first run takes ~15–25 min (Gradle + SDK downloads); later runs are cached.

5. **Verify the release and asset**:
   ```sh
   gh release view vX.Y.Z
   gh release download vX.Y.Z --pattern 'wardrobe-*.apk' --dir "${TMPDIR:-/tmp}/wardrobe-apk"
   ls -lh "${TMPDIR:-/tmp}/wardrobe-apk"
   ```
   Confirm the release notes list the version and the APK is attached.

## Manual run (no tag)

For a rebuild or a test release, run the workflow directly. It creates/updates the
matching tag:

```sh
gh workflow run release-android.yml -f version=X.Y.Z
gh run list --workflow=release-android.yml --limit 1
```

Omit `-f version=` to use the current `app.json` version. Add `-f publish=false`
for a test build that is only uploaded as a workflow artifact (no release), and
`-f architectures=armeabi-v7a,arm64-v8a,x86,x86_64` if a universal APK is
needed (the default is arm64-v8a only).

## If the build fails

- Read the failing step: `gh run view --log-failed`.
- Common causes and fixes:
  - **Missing SDK/NDK platform** → add a `sdkmanager` install step (the runner
    already ships a licensed SDK; do **not** use `android-actions/setup-android`,
    which fails trying to install the removed `tools` package).
  - **Java version** → the workflow pins Temurin 17; keep it in sync with the RN
    requirement.
  - **Signing** → the APK is debug-signed (installable, not Play-ready); see
    `docs/RELEASING.md` for a real keystore.
- After fixing, re-run with the same tag only if the run was a manual dispatch;
  otherwise bump the patch version and tag anew.

## Report back

State the version, the release URL, the APK asset name, and the workflow run
result. Confirm the version shown in the app's Profile tab matches the tag.
