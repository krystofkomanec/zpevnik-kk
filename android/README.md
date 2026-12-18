# Zpěvník KK for Android

The installed app opens the repository's standalone `index.html` in a fullscreen Android WebView. The APK includes the songs and opens without a connection. Changes to search, layout, chords and library updates belong in the existing web project. Regenerate the root HTML before building Android.

## Build a local APK

Use Windows, PowerShell 7, JDK 21, Android SDK Build Tools 36.0.0 and Android platform 37. Set `JAVA_HOME` and `ANDROID_HOME`. The build calls SDK tools directly and needs no package downloads once these tools are installed.

From the repository root run

```powershell
./android/build.ps1
adb install -r ./android/build/Zpevnik-KK.apk
```

If your SDK uses another folder name, pass the name under `platforms`, for example `-Platform android-36`. Pass `-Html path/to/index.html` to test a different self-contained build. Keep the WebView provider enabled. The minimum OS is Android 7.0. Test with a recent WebView because the songbook uses modern JavaScript.

## On the tablet

- Open the app once. On Android 7–9 choose automatic startup or manual launch. Hold the system Back button to change it. Android 10 and newer restrict background activity launches, so this build uses manual launch on those versions.
- On the Lenovo Tab 4 10 Plus, also enable **Settings → Apps → Configure apps (gear) → Background app refresh → Zpěvník KK**. The tablet may block the startup event without this setting. The app does not dismiss a lock screen.
- Play mode keeps the screen awake while visible. Leaving Play mode restores the device's normal timeout. Swipe in from the screen edge to reveal system controls.
- Use Library tools to check for songs over Wi-Fi. A newer library persists in local web storage. An app update requires a new signed APK.
- Chrome and the app have separate storage. Use the existing JSON settings export and import if needed. Export settings and reports before uninstalling. A settings export does not include reports.

## Implementation and review

`Songbook.java` handles lifecycle, Back and Android document pickers. `Startup.java` handles the opt-in boot event without a background service. `LocalContent.java` serves the packaged page under a stable HTTPS origin, blocks file access and limits update requests to the repository's version and library endpoints. Selected GitHub links open in the external browser. `platform.js` adapts Play mode and JSON exports without editing the generated HTML.

The only requested permissions are internet access and boot completion. There is no storage permission or app analytics SDK. The app uses the device WebView, so the APK cannot supply browser security fixes on obsolete Android releases.

## Signing and distribution

The default build creates a local test key and password under `android/.local/`. Keep both private and out of version control. Reuse the key for subsequent installs on that device. For distribution, use a securely backed-up release key from the first release, increment the manifest version code and run

```powershell
./android/build.ps1 -KeyStore D:\private\release.p12 -Alias songbook
```

Switching signing keys normally requires uninstalling the previous build. This command produces a sideloadable APK. It does not publish to GitHub or Google Play.

## Device checks before release

Run `node --test android/contract.test.js` to check the packaged page interface and native adapter against the current web build.

1. Confirm the bundled count and version against `version.json`. Open the library with Wi-Fi off.
2. Search with the keyboard, open a result and enter Play mode. Check the header and bottom controls after the keyboard closes. Back should return to the song, then the library.
3. Check updates over Wi-Fi. Test JSON export and import using a test profile and confirm canceling the picker leaves the page intact.
4. Choose automatic startup on a compatible tablet and reboot. Repeat with manual launch selected. Test rotation and confirm the screen can sleep outside Play mode.
5. Install the next version over the old build with the same signing key and check that local settings survive.
