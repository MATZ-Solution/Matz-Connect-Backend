# Install the app (DEC-033, DEC-034)

MATZ Daily Log is a website that can also be installed as an app. The installed app is the same
website in its own window, so it is always up to date and needs no app store.

## The Get the app button (DEC-035)

After signing in, **Get the app** is a round glowing button in the bottom right corner of every
page on a computer, and a plain white button on the right of the top bar on a phone. It is always there.

**On a computer, one click opens the browser's own install popup**, the same as the install icon at
the right end of the address bar. If the browser has no popup to give (you already installed it,
closed the popup, or the browser cannot install it), the click opens a panel instead. **On a
phone, it always opens the panel.** The panel has a button for each device:

- **Install on this computer** (Windows and Mac, and also on a phone's panel): opens the browser's
  install popup. If the browser has not offered it, the button shows the browser steps instead.
- **Download Android app:** the `.apk` file, straight from the site.
- **Add to Home Screen** (iPhone and iPad): opens Safari's Share sheet and shows the steps.

The button is hidden only inside the installed app itself.

## Computer (Chrome or Edge)

1. Open the site and sign in.
2. Select **Get the app**: the browser's install popup opens. (Chrome and Edge also show an install
   icon at the right end of the address bar.)
3. The app gets its own window, and an icon in the Start menu.

## Android phone

Either:

- Open the site in Chrome, sign in, select **Get the app**, then **Install on this computer**; or
- Select **Get the app**, then **Download Android app**, and open the downloaded file. Android
  asks once to allow installing from that source. It needs Android 7.0 or newer. See
  [android/README.md](../android/README.md) for how the file is made and replaced.
- The Admin can switch on alerts for unseen logs in the bell (see the Admin guide). This needs the
  version of the app downloaded after 2 Dec 2026; an older one keeps working but cannot alert.

## iPhone and iPad

Safari has no install prompt. Select **Get the app**, then **Add to Home Screen**: it opens
Safari's Share sheet and shows the steps (Share, **Add to Home Screen**, Add). Apple does not allow
an iPhone app to be downloaded as a file; that needs the App Store.

## Notes

- **Get the app** goes away once that browser has installed the app or downloaded the Android file
  (DEC-075). Chrome and Edge bring it back if the installed app is removed. After a download it
  stays away; clearing the site's data in the browser brings it back. An iPhone gives no signal
  when the app is added to the home screen, so Safari keeps showing it.
- The one-tap install is offered only when the browser allows it (not in Incognito or private
  windows, and a browser gives each prompt once); the download and the steps are in the panel.
- The app stores nothing on the device: every page comes from the server, so no one's data stays
  on a lost phone, and a new release shows at once.
- Installing needs the secure (https) address. A phone cannot install from a laptop's `localhost`.
- The Android app opens one fixed address. When the site moves to a new address, rebuild it
  (steps in `android/README.md`); a phone that installed the old file keeps opening the old
  address until it is replaced.
- Windows and Mac use the install button in the panel. There is no separate Windows or Mac installer
  file; installing from the browser gives the same result (its own window and icon, always up to date).
