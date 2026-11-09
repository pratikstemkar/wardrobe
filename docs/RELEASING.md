# Releasing Wardrobe (Android)

Every release is a GitHub Release tagged `vX.Y.Z` that carries an installable
Android APK. The version is stamped into the build, so any APK can be identified
from inside the app.

## Where the version lives

| Place | Field | Meaning |
|---|---|---|
| `app.json` | `expo.version` | Marketing version (e.g. `1.2.0`) |
| `app.json` | `expo.android.versionCode` | Monotonic integer Android stores (e.g. `10200`) |
| App UI | Profile tab footer | Shows `Wardrobe vX.Y.Z (versionCode)` |

The release workflow derives both from the git tag (`v1.2.0` → `1.2.0`, and
`versionCode = major*10000 + minor*100 + patch` = `10200`), then stamps them into
`app.json` before the native build. `src/lib/app-version.ts` formats the label
shown in the app.

## Cutting a release

1. Make sure `main` is green and you are on the latest commit.
2. Bump the version in `app.json` (`expo.version`, and `expo.android.versionCode`
   if you are not tagging immediately) and commit:

   ```sh
   # e.g. 1.0.0 → 1.1.0
   git commit -am "chore(release): v1.1.0"
   ```

3. Tag and push the tag:

   ```sh
   git tag v1.1.0
   git push origin main --tags
   ```

   Pushing the tag triggers
   [`.github/workflows/release-android.yml`](../.github/workflows/release-android.yml).

4. Watch the **Release Android APK** workflow. When it finishes, the GitHub
   Release for the tag contains `wardrobe-1.1.0.apk`.

### Manual run

You can also start the workflow from **Actions → Release Android APK → Run
workflow** and pass a version. If you leave it blank the current `app.json`
version is used. The run creates/updates the matching `vX.Y.Z` release, unless
you untick **publish**, which makes a test build that is only uploaded as a
workflow artifact. A test run on `main` also warms the Gradle cache that later
tag builds read from.

## What the workflow does

1. Installs with the frozen Bun lockfile (Bun and Gradle caches restored).
2. Resolves the version (tag or manual input) and the Android `versionCode`.
3. Stamps `app.json` and runs `expo prebuild --platform android --clean`.
4. Checks that the size settings from `plugins/with-android-release-size.js`
   landed in the generated project (fails fast, before Gradle).
5. Builds `./gradlew :app:assembleRelease` for **arm64-v8a only** by default
   (Java 17 + the GitHub-hosted Android SDK).
6. Reports the APK breakdown (`scripts/apk-size.mjs`) in the job summary and
   uploads the APK as a workflow artifact.
7. Publishes the APK to the GitHub Release with generated release notes (tag
   pushes always; manual runs only when **publish** is ticked).

## APK size and build time

The APK is sideloaded from a GitHub Release, so the download size is what
matters. Three settings keep it small, applied on every prebuild by the
`plugins/with-android-release-size.js` config plugin (so local release builds
match CI):

| Setting | Effect |
|---|---|
| Single ABI (`-PreactNativeArchitectures=arm64-v8a`, CI only) | Native code for one ABI instead of four. Covers every 64-bit ARM phone. Also the biggest build-time win: Skia/Reanimated/worklets C++ is compiled once. |
| `android.enableMinifyInReleaseBuilds=true` | R8 shrinks and optimises the dex. |
| `expo.useLegacyPackaging=true` | Native libraries are compressed in the APK (about half the size). Trade-off: Android extracts them on install, so on-device size is larger. |

R8 also needs **keep rules** for classes reached from C++/JSI by reflection
(worklets, Reanimated, gesture handler, Skia, Fabric/TurboModules). The plugin
appends them to `proguard-rules.pro`. Without them the build succeeds but the
app crashes on the first animated or Skia screen, so **install and open a new
APK before tagging** after any native dependency change. If you add a native
library that does not ship `consumerProguardFiles`, add its keep rule to the
plugin.

Resource shrinking is left off on purpose: React Native stores `require()`d
images under `res/` and looks them up by name, which the shrinker cannot see.

Need an APK for an old 32-bit phone or an emulator? Run the workflow manually
and pick a different **architectures** option.

Check any APK locally:

```sh
node scripts/apk-size.mjs path/to/wardrobe-X.Y.Z.apk
```

The workflow warns when the APK passes `APK_MAX_MB` (40 MB). For reference,
`v0.0.2` (all four ABIs, uncompressed native libs) was 117.7 MB, 92.6 MB of
it native libraries.

## Signing

The APK is signed with the **debug keystore** that `expo prebuild` generates, so
it installs on any device without storing secrets. That is fine for internal
testing and sideloading but is **not** suitable for Google Play.

To ship a properly signed release:

1. Generate a keystore and add it plus its passwords as repository **secrets**
   (`ANDROID_KEYSTORE_BASE64`, `ANDROID_STORE_PASSWORD`, `ANDROID_KEY_ALIAS`,
   `ANDROID_KEY_PASSWORD`).
2. Decode the keystore and wire a `signingConfigs.release` in
   `android/app/build.gradle` (a config plugin or a small script after
   `prebuild`).
3. Point `buildTypes.release.signingConfig` at it.

Until then, treat every APK as a debug-signed build.

## Version code

Android refuses to install a build whose `versionCode` is not greater than the
installed one. The tag-derived `major*10000 + minor*100 + patch` scheme keeps
codes increasing as long as versions move forward. If you ever need a
monotonic-only counter, switch to `github.run_number`.
