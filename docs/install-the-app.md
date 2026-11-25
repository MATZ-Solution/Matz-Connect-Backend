# Install the app (DEC-033, DEC-034)

MATZ Daily Log is a website that can also be installed as an app. The installed app is the same
website in its own window, so it is always up to date and needs no app store.

## Computer (Chrome or Edge)

1. Open the site and sign in.
2. Select **Install app** at the top right of the page. (Chrome and Edge also show an install icon
   at the right end of the address bar.)
3. The app gets its own window, and an icon in the Start menu.

## Android phone

Either:

- Open the site in Chrome, sign in, and select **Install app** in the top bar; or
- Install the Android app file (`.apk`): send it to the phone and open it. Android asks once to
  allow installing from that source. See [android/README.md](../android/README.md) for how it is
  made and rebuilt.

## iPhone and iPad

Safari has no install prompt. Select **Install app** at the top and follow the two steps it shows:
Share, then **Add to Home Screen**.

## Notes

- The **Install app** button appears only when the browser can install the app, and never inside
  the installed app. It is not offered in Incognito or private windows.
- The app stores nothing on the device: every page comes from the server, so no one's data stays
  on a lost phone, and a new release shows at once.
- Installing needs the secure (https) address. A phone cannot install from a laptop's `localhost`.
- The Android app opens one fixed address. When the site moves to a new address, rebuild it
  (steps in `android/README.md`); a phone that installed the old file keeps opening the old
  address until it is replaced.
- Windows and Mac use the install button above. There is no separate Windows installer.
