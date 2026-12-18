# Pixel Pairs for Android

The app runs the repository's memory game in Android System WebView.
It supports Android 8.0 (API 26) and newer with a current WebView.
All four modes and both decks work locally. The app requests no permissions.

## Build

Open this directory in Android Studio, or use JDK 17 with Android SDK
Platform 35 and Build Tools 35.0.0. Set `ANDROID_HOME` to the SDK directory
or set `sdk.dir` in an untracked `local.properties` file here.

From this directory on Windows, run

```powershell
.\gradlew.bat :app:assembleDebug :app:lintDebug
```

On macOS or Linux, run `./gradlew :app:assembleDebug :app:lintDebug`.
The first build downloads Gradle and Android build tools. Install the debug
APK from `app/build/outputs/apk/debug/app-debug.apk` on a test device.
Run `node --test` in the repository root to test the shared game logic.

## How it works

The `bundleGame` task copies the game files into generated assets before
each build. Edit the web files in the repository root. If adding a new
asset type, update the build list and the MIME mapping in `MainActivity`.

The app serves the APK assets through a local WebView request handler.
It blocks external navigation and network loads. Best scores and settings
live in the app's own storage, separate from the browser version.

## Device checks

1. Turn on airplane mode, open the game, and try both decks.
2. Start a timed round and press Back. Resume and check the remaining time.
3. Switch apps, return, and rotate the screen. Check that the same round remains.
4. Finish a round, reopen the app, and check the best score.
5. From the main menu, press Back to exit.
