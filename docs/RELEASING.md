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
version is used. The run creates/updates the matching `vX.Y.Z` release.

## What the workflow does

1. Installs with the frozen Bun lockfile.
2. Resolves the version (tag or manual input) and the Android `versionCode`.
3. Stamps `app.json` and runs `expo prebuild --platform android --clean`.
4. Builds `./gradlew assembleRelease` (Java 17 + the GitHub-hosted Android SDK).
5. Publishes the APK to the GitHub Release with generated release notes.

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
