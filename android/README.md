# Android app (DEC-034)

The Android app is the live website in a thin shell, so it needs no code of its own and is always
up to date with the site. It is made with Google's Bubblewrap from `twa-manifest.json`.

- **Address it opens:** `https://matz-daily-log.vercel.app`. When the site moves to its company
  address, change `host`, `iconUrl`, `webManifestUrl` and `fullScopeUrl` in `twa-manifest.json` to
  the new address, raise `appVersionCode` by one, and rebuild (below). An app built for the old
  address keeps opening the old address.
- **Proof it belongs to the site:** `frontend/public/.well-known/assetlinks.json` lists the app's
  package name and the fingerprint of its signing key. While that file is live, the app opens
  full-screen. Without it the app still works but shows a browser address bar at the top.
- **The signing key** is in `signing/` (never committed). **Back it up.** Without it, a new
  version cannot replace an installed one, and every phone would have to uninstall first. The
  passwords are in `signing/passwords.txt`.

## Notifications (DEC-081)

`enableNotifications` is on, so the app can show the Admin's alerts under its own name and icon.
Android 13 and newer ask once for permission when the Admin switches alerts on. Turning this on
changed the app itself, so every phone has to install the new file once (same signing key, version
code 2 or higher) to get alerts; older installs keep working without them.

## Rebuild after changing the settings

You need Node.js. The first run offers to download the Android build tools (about 1 GB); answer Yes.

```bash
cd android
export BUBBLEWRAP_KEYSTORE_PASSWORD=<password from signing/passwords.txt>
export BUBBLEWRAP_KEY_PASSWORD=<the same password>
npx @bubblewrap/cli build
```

This writes `app-release-signed.apk` (install it on a phone) and `app-release-bundle.aab` (only
for the Play Store). Neither stays in this folder's repository. **To publish the new file, copy
the `.apk` to `frontend/public/downloads/matz-daily-log.apk` and push:** the site's Get the app
button downloads it from there, and that copy is the one that is committed.

### If the build cannot find `gradlew.bat` on Windows

Some shells set `NoDefaultCurrentDirectoryInExePath`, which stops Windows from running
`gradlew.bat` from the current folder. Unset it for the build (`set NoDefaultCurrentDirectoryInExePath=`
in Command Prompt) and run the build again.

## Install on a phone

The app needs Android 7.0 or newer. Send the `.apk` to the phone (cable, email or a shared folder) and open it. Android asks to allow
installing from that source once; allow it. If the signing key ever changes, update the
fingerprint in `assetlinks.json` too: `keytool -list -v -keystore signing/matz-daily-log.keystore`.
