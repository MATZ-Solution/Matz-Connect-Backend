# Test report: DEC-031 to DEC-034 (25 Nov 2026)

What was added, how it was tested, and what could not be tested. The decisions are in
[decisions.md](decisions.md); the requirements they change are in
[acceptance-traceability.md](acceptance-traceability.md).

| Change                                                                   | Decision |
| ------------------------------------------------------------------------ | -------- |
| The Admin logs two entry types: Talked with a team, and Other            | DEC-031  |
| Skills are personal: employees add and see their own, the Admin sees all | DEC-032  |
| The website can be installed as an app (Install app, top right)          | DEC-033  |
| An Android app (.apk) built from the live site                           | DEC-034  |

## Automated tests (every push)

Formatting, type checks and lint are clean for the whole repository. The test suites:

| Suite    | Tests | Result |
| -------- | ----: | ------ |
| Shared   |   124 | Passed |
| Frontend |   181 | Passed |
| Backend  |   283 | Passed |

Covered for the new behaviour:

- **Admin entry types:** the Admin is offered only the two types; the server refuses the six
  employee types for the Admin and the two admin types for anyone else; the team must exist and be
  active; no status is asked for; both types count as worked time; an Admin correcting an employee's
  entry still uses the employee types; reports and exports show the two types only once hours exist.
- **Personal skills:** an employee creates a skill with just a name; two people may share a name
  but one person may not repeat it (ignoring capitals); an employee is offered only their own
  active skills; the server refuses another person's skill or an old company skill, including on an
  Admin correction; only the Admin lists all skills (with owners); employees and Team Leads get
  403 on that list; the Admin can no longer add skills for everyone; the company Skill Summary adds
  up the same skill name from different people as one row.
- **Install app:** the button is hidden until the browser offers installing, appears, installs on
  a tap, disappears once installed, is hidden inside the installed app, and explains Add to Home
  Screen on an iPhone. The manifest, icons, page link and service worker are checked, and the
  service worker is checked to store nothing.
- **Android:** the verification file `/.well-known/assetlinks.json` is served as JSON (not as the
  web app), and it matches the Android app's package name and settings.

## Real-browser checks (Microsoft Edge engine, local demo company)

15 checks, all passed. They sign in as the Admin, an employee, another employee and a Team Lead
and use the real screens:

- The Admin is offered only Talked with a team and Other, no status; the team list holds the real
  teams; both entries save and show in history with the team; Manage Skills shows an Owner column.
- An employee keeps the six types and none of the Admin ones; adds a new skill on the form and has
  it chosen straight away; the entry shows against that skill; the employee is offered only their
  own skill, not the old company list.
- Another employee does not see that skill. The Team Lead sees it on their member's entries.
- The Install app button sits at the top right on a computer and in the top bar on a phone, and
  the phone screen does not scroll sideways.
- The service worker registers in Edge, and Edge reports no problems with the web app manifest.

## Get the app button (DEC-035)

The one-shot Install app button was replaced by a permanent **Get the app** button, a round glowing
button in the bottom right corner on a computer and a plain white button in the top bar on a phone
(DEC-036), with a panel that has a button for each device.
Tests check that the button is there before the browser offers an install and after every use
(installed, dismissed, closed and reopened three times), that the panel has an install button for Windows and Mac and an Add to Home Screen button for iPhone (which opens the Share sheet only on an iPhone), that it links to the Android file
at `/downloads/matz-daily-log.apk` with a download name, that the iPhone steps and the browser
steps show, that it is hidden only inside the installed app, and that the Android file in the
site is a real `.apk`.

## One-click install (DEC-037)

On a computer, one click on **Get the app** opens the browser's own install popup. A bug found while
checking this: Chrome and Edge announce that the app can be installed once, as the page loads, and
the first version only listened after sign-in, so it missed the announcement. The page now listens
from the start. Tests check that the popup opens on one click, still opens when the announcement
came before the button existed, that the button stays and then opens the panel after the popup has
been used or closed, and that a phone opens the panel instead. In a real, visible Edge window the
announcement arrived on the sign-in page and one click after sign-in opened the popup.

## What could not be tested

- **The install prompt itself.** Browsers do not offer it in automated or Incognito windows, so
  the button was tested by simulating the browser's install event. The real prompt needs a normal
  Chrome or Edge window on the https address.
- **The Android app running on a phone.** There is no phone or emulator here, so the app was
  inspected and signature-checked but never opened on a device (see the section below). Open it on
  one phone before sending it round.
- **The browser end-to-end suite (`npm run e2e`).** It needs Playwright's own browsers, which are
  not installed on this PC. The new features were checked with Edge instead (above).

## Android app

Built from `android/twa-manifest.json` (a 1.3 MB file) with the Android build tools and signed
with a key kept outside the repository. Checked without a device:

- **Package and name:** `com.matzsolutions.dailylog`, "MATZ Daily Log", launcher name "Daily Log".
- **Address:** it opens `https://matz-daily-log.vercel.app` and is set to verify against that site.
- **Android versions:** Android 7.0 and newer (it was first set to 5.0 and the build refused:
  a library it uses needs 7.0).
- **Signature:** verified with Google's signing tool. Its fingerprint matches the one in
  `/.well-known/assetlinks.json`, which the live site serves as JSON, so the app can open
  full-screen without a browser address bar.
- **Permissions:** only the internal one Android adds for the app itself; no camera, location,
  contacts or storage.

The `.apk` is not kept in the repository (it is rebuilt from the settings). See
`android/README.md` for how to rebuild it and `docs/install-the-app.md` for installing it.

## Additions of 28 Nov 2026 (DEC-039 to DEC-042)

Built test-first: each change began with failing tests.

- **Hours and minutes:** durations read "1h 30m"; the server's two-decimal hours give back exact
  minutes for every minute of a day, and totals are added in minutes.
- **Admin categories:** create, choose, log under, remove (with confirmation), re-add; names refused
  when taken or permanent; past entries keep a removed category; only the Admin can manage them.
- **Phones:** tables become one column of cards with a Sort by choice; secondary values fold under
  "More details"; grids and entry-type tiles are one full-width column.

A scripted walkthrough in Microsoft Edge, on a 1280 px computer and a 360 px phone, signed in as the
Admin, an employee and a Team Lead and used the real screens: **91 checks, all passed**, with no page
errors. It also checks that no phone screen scrolls sideways or still holds a table.

Later the same day (DEC-043, DEC-044): icons on date, time and email fields and the view-only date;
and the "Something went wrong" crash after a release, reproduced on the live host's behaviour (a
missing script returned the home page) and fixed. Every page was also opened as each account, on
computer and phone, on a local copy of the live data with names and e-mails replaced: no broken page.
The burndown chart was removed (DEC-041).
