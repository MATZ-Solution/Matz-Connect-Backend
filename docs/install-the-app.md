# Install the app (DEC-033, DEC-034)

MATZ Daily Log is a website that can also be installed as an app. The installed app is the same
website in its own window, so it is always up to date and needs no app store.

## The Get the app button (DEC-035)

After signing in, **Get the app** is at the top right of every page (in the top bar on a phone). It
is always there, and it opens a panel with every way to get the app:

- **Install on this device:** one tap in Chrome and Edge, on a computer or an Android phone. If
  the browser has not offered the install, the panel shows the browser steps instead.
- **Android phone: download the app:** the `.apk` file, straight from the site.
- **iPhone and iPad:** the Add to Home Screen steps.

The button is hidden only inside the installed app itself.

## Computer (Chrome or Edge)

1. Open the site and sign in.
2. Select **Get the app**, then **Install on this device**. (Chrome and Edge also show an install
   icon at the right end of the address bar.)
3. The app gets its own window, and an icon in the Start menu.

## Android phone

Either:

- Open the site in Chrome, sign in, select **Get the app**, then **Install on this device**; or
- Select **Get the app**, then **Download Android app**, and open the downloaded file. Android
  asks once to allow installing from that source. It needs Android 7.0 or newer. See
  [android/README.md](../android/README.md) for how the file is made and replaced.

## iPhone and iPad

Safari has no install prompt. Select **Get the app** and follow the steps it shows: Share, then
**Add to Home Screen**.

## Notes

- **Get the app** never goes away after it is used. The one-tap install is offered only when the
  browser allows it (not in Incognito or private windows, and a browser gives each prompt once);
  the download and the steps are always in the panel.
- The app stores nothing on the device: every page comes from the server, so no one's data stays
  on a lost phone, and a new release shows at once.
- Installing needs the secure (https) address. A phone cannot install from a laptop's `localhost`.
- The Android app opens one fixed address. When the site moves to a new address, rebuild it
  (steps in `android/README.md`); a phone that installed the old file keeps opening the old
  address until it is replaced.
- Windows and Mac use the install in the panel. There is no separate Windows installer.
