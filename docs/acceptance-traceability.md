# Acceptance criteria traceability

Every user story in the SRS (Section 13), each acceptance criterion word for word, and what shows
it is met. Checked on 26 Sep 2026. The criteria still have to be demonstrated on
staging before acceptance (VA01).

## Summary

All 37 stories and all 130 acceptance criteria are met. None is missing or only
partly done. Three stories added afterwards, at the owner's request, are listed at the end
(EMP18, TL06, ADM16: 9 criteria, all met by tests).

| Status          | Criteria | Meaning                                                                                          |
| --------------- | -------- | ------------------------------------------------------------------------------------------------ |
| Met (test)      | 98       | An automated test checks it.                                                                     |
| Met (test, new) | 20       | It worked, but had no dedicated test; one was added with this review.                            |
| Met (decision)  | 5        | The criterion defers to D01 or D02, both adopted (DEC-001, DEC-002); the adopted rule is tested. |
| Met (by design) | 7        | Holds because of how the app is built (named in the evidence), rather than by a separate test.   |

Test names are quoted from the test files; `<…>` stands for the value a repeated test runs with. Prefixes:

- **A:** API integration and unit tests, `backend/test/`
- **W:** Web app tests, `frontend/src/` (next to each screen)
- **S:** Shared validation tests, `shared/src/`
- **E:** End-to-end tests in real browsers, `e2e/tests/`

## Stories

### EMP01

As an employee, I want to log in with my email and password, so that I can reach the screens my role allows.

| #   | Acceptance criterion                                                                                     | Status     | Evidence                                                                                                                                       |
| --- | -------------------------------------------------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Valid email and password log me in and take me to the Employee area (Home / Today).                      | Met (test) | A:auth 'signs in with a valid email and password…'; E:sign-in 'signs in … and lands on Today'                                                  |
| 2   | A wrong email or password is refused without revealing which one was wrong.                              | Met (test) | A:auth 'refuses a wrong password without saying which field was wrong', 'answers an unknown email exactly like a wrong password'; E:sign-in    |
| 3   | A deactivated employee cannot log in.                                                                    | Met (test) | A:auth 'refuses a deactivated employee even with the right password'                                                                           |
| 4   | After 5 failed attempts within 15 minutes, further attempts for that account are refused for 15 minutes. | Met (test) | A:auth 'locks the account for 15 minutes after 5 failed attempts within 15 minutes', 'does not count failures older than the 15-minute window' |

### EMP02

As an employee who has forgotten my password, I want to request a reset email from the Login screen, so that I can get back into my account.

| #   | Acceptance criterion                                                                             | Status          | Evidence                                                                        |
| --- | ------------------------------------------------------------------------------------------------ | --------------- | ------------------------------------------------------------------------------- |
| 1   | The Login screen has a "Forgot password" action.                                                 | Met (test, new) | W:login 'offers "Forgot password?", which opens the reset request'              |
| 2   | Using it emails a single-use reset link to my registered address; the link expires after 1 hour. | Met (test)      | A:auth 'emails a single-use reset link…', 'expires the reset link after 1 hour' |
| 3   | The response looks the same whether or not the email address is registered.                      | Met (test)      | A:auth 'gives the same response for an unregistered email and sends nothing'    |

### EMP03

As an employee, I want to see my name, email, team and role on My Profile, so that I can check my account details.

| #   | Acceptance criterion                                          | Status          | Evidence                                                                                                                          |
| --- | ------------------------------------------------------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| 1   | My Profile shows my name, email, team and role.               | Met (test)      | A:profile 'shows my name, email, team and role'; W:a11y renders My Profile                                                        |
| 2   | These fields are read-only; only the password can be changed. | Met (by design) | The only self-service write route is POST /me/password (route table, checked by A:access); My Profile has no other editable field |

### EMP04

As an employee, I want to change my password, so that I can keep my account secure.

| #   | Acceptance criterion                                                               | Status          | Evidence                                                                                                                       |
| --- | ---------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 1   | I can change my password from My Profile after entering my current password.       | Met (test)      | A:profile 'needs the current password'                                                                                         |
| 2   | The new password must be at least 8 characters.                                    | Met (test)      | A:profile 'applies the password rules to the new password' (expects 'Use at least 8 characters'); S:entry changePasswordSchema |
| 3   | After the change, the new password works at login and the old one does not.        | Met (test)      | A:profile 'switches to the new password…' (old password 401, new password 200)                                                 |
| 4   | The password is stored only as a bcrypt hash (password_hash), never as plain text. | Met (test, new) | A:profile 'stores the new password only as a bcrypt hash, never as text'; A:config bcrypt cost 12                              |

### EMP05

As an employee, I want Home / Today to show today's date, the entries I have logged today and my running total of hours, so that I can see at a glance what I have recorded.

| #   | Acceptance criterion                                                                                               | Status          | Evidence                                                                                                                  |
| --- | ------------------------------------------------------------------------------------------------------------------ | --------------- | ------------------------------------------------------------------------------------------------------------------------- |
| 1   | Shows today's date and the list of entries I have logged today, where "today" is the date in the company timezone. | Met (test, new) | W:home 'lists today's entries, in the company timezone…'; W:format weekday in the company timezone; A:entries own entries |
| 2   | Shows a running total equal to the sum of today's entry hours.                                                     | Met (test, new) | W:home '…with a running total of their hours'                                                                             |
| 3   | A "+ New Entry" button opens New Log Entry.                                                                        | Met (test, new) | W:home 'opens New Log Entry from the "New entry" button'                                                                  |

### EMP06

As an employee, I want to log an entry with a date, entry type, description, start and end time, status and optional notes, so that each task or activity I do is recorded.

| #   | Acceptance criterion                                                                                                                                                                   | Status          | Evidence                                                                                                                                             |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Date defaults to today and is locked to it (DEC-030, replacing D04's seven days back); future dates are refused.                                                                       | Met (test)      | W:new-entry 'locks the date to today'; A:entries 'logs for today only: yesterday and any earlier day are refused, and so is the future'              |
| 2   | Employee Name is locked to me; the server saves the entry against the logged-in employee whatever the request contains.                                                                | Met (test)      | W:new-entry '…locked to the signed-in employee'; A:entries 'always saves the entry for the signed-in employee, whatever the request says'            |
| 3   | Entry Type offers: Project Work, Learning/Upskilling, Meeting, Admin/Documentation, Leave/Off, Bench; the Admin is offered only Talked with a team and Other (DEC-031).                | Met (by design) | S:entry-types 'entry types by role'; A:admin-entry-types; W:new-entry 'as the Admin'                                                                 |
| 4   | Status offers: Completed, In Progress, Blocked, Ongoing, Not Started, for Project Work, Learning/Upskilling and Admin/Documentation; Meeting, Leave/Off and Bench take none (DEC-030). | Met (test)      | W:new-entry 'asks a meeting for its times but not for a status'; S:entry 'what each entry type asks for'; A:entries 'still requires a status for %s' |
| 5   | Date, entry type and description are required, with start and end time and status (only for Project Work, Learning/Upskilling and Admin/Documentation); notes are optional (DEC-030).  | Met (test)      | S:entry entrySchema tests (required fields, 'what each entry type asks for'); A:entries 'what each entry type asks for'; W:new-entry validation      |

### EMP07

As an employee logging project work, I want to choose the project from a dropdown, so that my hours count toward the right project.

| #   | Acceptance criterion                                                                                                                             | Status     | Evidence                                                                                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 1   | The Project dropdown appears, and is required, only when Entry Type = Project Work; otherwise it is hidden and optional.                         | Met (test) | W:new-entry 'shows the project field only for Project Work…'; S:entry 'requires a project for Project Work'                      |
| 2   | The dropdown is read live from the database: a project added in Manage Projects is selectable immediately, with no redeploy.                     | Met (test) | A:entries 'lists open projects from every team…' (read from the database on every request; the web app does not cache them)      |
| 3   | It lists projects from every team with status Active, Starting or Reviving, my own team's first. Dormant and Completed projects are not offered. | Met (test) | A:entries 'lists open projects from every team with my team's first', 'refuses a dormant project', 'refuses a completed project' |

### EMP08

As an employee spending time on learning, I want to choose the skill I am learning, so that time without an assigned project is still recorded against a skill.

| #   | Acceptance criterion                                                                                                                                                        | Status     | Evidence                                                                                                   |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------- |
| 1   | The Skill dropdown appears, and is required, only when Entry Type = Learning/Upskilling; otherwise it is hidden and optional.                                               | Met (test) | W:new-entry '…the skill field only for learning'; S:entry 'requires a skill for Learning/Upskilling'       |
| 2   | The dropdown lists the employee's own active skills, read live from the database; a skill added on the form is selectable immediately (DEC-032, replacing the shared list). | Met (test) | A:private-skills 'offers an employee only their own active skills'; W:new-entry 'adding a skill of my own' |
| 3   | Only Active skills are offered.                                                                                                                                             | Met (test) | A:entries 'logs learning time against an active skill and refuses an inactive one'                         |

### EMP09

As an employee, I want my hours calculated automatically from my start and end times, so that I never have to type or add up hours myself.

| #   | Acceptance criterion                                                                                                                   | Status          | Evidence                                                                                                                                       |
| --- | -------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | There is no hours field to type into.                                                                                                  | Met (by design) | New Log Entry has no hours input; hours appear as text (W:new-entry)                                                                           |
| 2   | The calculated hours are shown on the form before I submit.                                                                            | Met (test)      | W:new-entry 'shows the hours before saving, calculated from the times'; E:phone                                                                |
| 3   | The server calculates and saves hours from start and end time when the entry is saved; any hours value sent by the browser is ignored. | Met (test)      | A:entries 'saves the entry with hours calculated by the server, ignoring any hours sent'; S:entry 'ignores an hours value sent by the browser' |

### EMP10

As an employee, I want the form to clear and stay open after each submit, so that I can log several tasks in one sitting.

| #   | Acceptance criterion                                                                         | Status     | Evidence                                                                             |
| --- | -------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------ |
| 1   | After a successful submit the entry is saved, the form clears, and New Log Entry stays open. | Met (test) | W:new-entry 'saves, then clears the form and stays open for the next entry'; E:phone |
| 2   | I can save more than one entry for the same day.                                             | Met (test) | A:entries 'allows several entries on the same day'                                   |

### EMP11

As an employee logging learning time, I want the form to explain what "Completed" means for learning entries, so that my learning-efficiency figures are correct.

| #   | Acceptance criterion                                                                                                                        | Status         | Evidence                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ---------------------------------------------------------------- |
| 1   | A hint under the Status field explains that marking a Learning/Upskilling entry "Completed" closes out that skill's efficiency calculation. | Met (test)     | W:new-entry 'explains what Completed means for learning entries' |
| 2   | The hint is shown in the form itself, not only in a manual.                                                                                 | Met (test)     | Same test: the hint is rendered under the Status field           |
| 3   | The hint's wording follows D02 once it is confirmed.                                                                                        | Met (decision) | D02 adopted (DEC-002); LEARNING_COMPLETED_HINT uses its wording  |

### EMP12

As an employee, I want to log my entries from my phone, so that I can record my day at the end of it.

| #   | Acceptance criterion                                                                                                                                                                                                  | Status     | Evidence                                                                                                                                            |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | All New Log Entry fields and the Submit button are usable on a phone-sized screen without horizontal scrolling.                                                                                                       | Met (test) | E:phone (Pixel 7 and iPhone 13: every field and Save, no sideways scrolling); E:widths (every screen at 360 px)                                     |
| 2   | The app is responsive; no native mobile app is required. A Get the app button offers installing it from the browser on a phone or computer (DEC-033) and an Android .apk downloaded from the site (DEC-034, DEC-035). | Met (test) | Responsive web app only; E:phone, E:widths; W:install-app; S:manifest; S:manifest (Android links); A:platform (assetlinks); W:get-app               |
| 3   | It works in the current versions of Chrome, Edge, Firefox and Safari, including Safari on iPhone.                                                                                                                     | Met (test) | E2E runs in Chromium, Firefox and WebKit, and on Pixel 7 and iPhone 13 profiles (CI), and in Edge locally. Also try a real iPhone on staging (VA01) |

### EMP13

As an employee, I want to see my past entries in My History, so that I can review what I have logged.

| #   | Acceptance criterion                                                                          | Status          | Evidence                                                                           |
| --- | --------------------------------------------------------------------------------------------- | --------------- | ---------------------------------------------------------------------------------- |
| 1   | The table shows date, type, project/skill, hours and status for each entry.                   | Met (test, new) | W:history 'shows the date, type, project or skill, hours and status of each entry' |
| 2   | Only my own entries are returned; the server limits the database query to employee_id = self. | Met (test)      | A:entries 'returns only my own entries, newest first'                              |

### EMP14

As an employee, I want to filter My History by date range, project or skill, so that I can find particular entries.

| #   | Acceptance criterion        | Status     | Evidence                                                                           |
| --- | --------------------------- | ---------- | ---------------------------------------------------------------------------------- |
| 1   | I can filter by date range. | Met (test) | A:entries 'filters by date range, project and skill'; S:entry entryListQuerySchema |
| 2   | I can filter by project.    | Met (test) | Same test (project filter)                                                         |
| 3   | I can filter by skill.      | Met (test) | Same test (skill filter)                                                           |

### EMP15

As an employee, I want to edit or delete my own entries on the day I logged them, so that I can fix mistakes.

| #   | Acceptance criterion                                                                                                             | Status     | Evidence                                                                                                                                  |
| --- | -------------------------------------------------------------------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Edit and delete are available only on my own entries, and only on the calendar day (company timezone) on which they were logged. | Met (test) | A:entries 'edits an entry on the day it was logged…', 'deletes an entry on the day it was logged', 'answers 404 for someone else's entry' |
| 2   | After that day the entries are locked and the server refuses edits or deletes from me.                                           | Met (test) | A:entries 'locks entries after the day they were logged'                                                                                  |
| 3   | Editing an entry recalculates its hours on the server and applies the same time checks as a new entry (EMP17).                   | Met (test) | A:entries '…recalculating the hours', 'applies the same time checks to edits…'                                                            |

### EMP16

As an employee, I want to log out, so that nobody else can use my session on a shared device.

| #   | Acceptance criterion                                         | Status          | Evidence                                                                                                                             |
| --- | ------------------------------------------------------------ | --------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | A Logout action is available on every screen after login.    | Met (test, new) | W:shell 'offers Sign out on <screen>' for /, /entries/new, /history and /profile (the sidebar is shared by every signed-in screen)   |
| 2   | Logging out ends my session; my refresh token stops working. | Met (test, new) | A:auth 'ends the session: the refresh and access tokens stop working…'; W:shell 'ends the session and returns to the sign-in screen' |

### EMP17

As an employee, I want impossible time entries to be refused, so that my recorded hours are always accurate.

| #   | Acceptance criterion                                                                                            | Status     | Evidence                                                                                                                         |
| --- | --------------------------------------------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 1   | An entry whose end time is not later than its start time is refused; entries across midnight are not supported. | Met (test) | A:entries 'refuses an end time that is not after the start time'; S:entry (D03)                                                  |
| 2   | An entry that overlaps another of my entries on the same date is refused.                                       | Met (test) | A:entries 'refuses an entry that overlaps another of mine…', 'saves only one of two overlapping entries sent at the same moment' |
| 3   | If my total for the day would exceed 12 hours, I see a warning but can still save.                              | Met (test) | A:entries 'warns, but still saves, when the day goes over 12 hours'; the form shows the warning before saving                    |
| 4   | These checks run on the server, not only in the browser.                                                        | Met (test) | The A:entries tests call the API directly; the browser checks are only a convenience                                             |

### TL01

As a Team Lead, I want a Team Dashboard for my team, so that I can see how my team's time is being spent.

| #   | Acceptance criterion                                                                                                                                                | Status         | Evidence                                                                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Starts with stat tiles: team total hours this week (Monday to Sunday) and this month, active projects (status Active, Starting or Reviving), and entries this week. | Met (test)     | A:reports 'leads with this week, this month, active projects and entries this week'; W:dashboards stat tiles; E:dashboard                            |
| 2   | Shows hours per member and hours per project; Leave/Off hours are shown separately and not counted as worked hours.                                                 | Met (test)     | A:reports 'shows Leave/Off and Bench as their own categories…', 'totals hours and entries per project'; W:dashboards                                 |
| 3   | Has a date-range filter that defaults to this month.                                                                                                                | Met (test)     | A:reports (default range: this month); W:dashboards filter row (Period, From, To)                                                                    |
| 4   | Shows only entries by my team's members; the server limits queries to team_id = own team and rejects requests for other teams.                                      | Met (test)     | A:reports 'shows a Team Lead their own team's figures', 'refuses a Team Lead another team's dashboard'                                               |
| 5   | Which entries count as my team's follows Section 6 until D01 is confirmed.                                                                                          | Met (decision) | D01 adopted (DEC-001): entries count for the team stored on them. A:reports 'keeps entries with the team they were logged in after the person moves' |

### TL02

As a Team Lead, I want to see each member's learning hours and average hours per completed skill, so that I can see how efficiently my team is learning.

| #   | Acceptance criterion                                                                                                                                               | Status         | Evidence                                                                                                                 |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------- | ------------------------------------------------------------------------------------------------------------------------ |
| 1   | Shows learning hours and average hours per completed skill for each member.                                                                                        | Met (test)     | A:reports 'closes a skill at its first Completed entry and averages the hours it took'; W:dashboards Learning per member |
| 2   | Average hours per completed skill = total hours logged against that skill ÷ number of entries for that skill marked Completed (Section 7), until D02 is confirmed. | Met (decision) | D02 adopted (DEC-002) replaces the interim formula; same A:reports test                                                  |
| 3   | The figures follow the dashboard's date-range filter.                                                                                                              | Met (test)     | A:reports 'counts a completion in the range it happened in, with all the hours before it'                                |

### TL03

As a Team Lead, I want a list of my team members and their status, so that I know who is in my team.

| #   | Acceptance criterion                                                                | Status     | Evidence                                                                                  |
| --- | ----------------------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------- |
| 1   | Lists the members of my team with their status (Onboarding / Active / Deactivated). | Met (test) | A:team-admin 'lists the Team Lead's team with each member's status, read-only'; W:team    |
| 2   | The list is read-only.                                                              | Met (test) | Same tests: no actions are offered, and Team Leads have no roster write routes (A:access) |

### TL04

As a Team Lead, I want to open a team member's full entry history, so that I can see what they have worked on.

| #   | Acceptance criterion                                                                          | Status         | Evidence                                                                                                                  |
| --- | --------------------------------------------------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------- |
| 1   | Selecting a member opens their full history, read-only.                                       | Met (test)     | A:team-admin 'shows only the entries the member logged in the lead's team, read-only'; W:team (no edit or delete actions) |
| 2   | Only members of my own team can be opened; the server rejects requests for anyone else.       | Met (test)     | A:team-admin 'refuses anyone who is not a current member of the team'                                                     |
| 3   | Team membership is taken from the employee's current team (Section 6) until D01 is confirmed. | Met (decision) | D01 adopted: access uses the current team, figures use the stored team (same tests)                                       |

### TL05

As a Team Lead, I want to export my team's report views to CSV or Excel, so that I can use the figures outside the app.

| #   | Acceptance criterion                                                                                                         | Status          | Evidence                                                                                                                                                   |
| --- | ---------------------------------------------------------------------------------------------------------------------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Each report view on the Team Dashboard can be exported to CSV or Excel (.xlsx) from the same view.                           | Met (test, new) | A:exports 'exports the <view> view as <format>' for all four reports in CSV and Excel; W:dashboards 'downloads the view on screen, with the same filters…' |
| 2   | Exports contain only my own team's data.                                                                                     | Met (test)      | A:exports 'limits a Team Lead's export to their own team', 'refuses a Team Lead another team's export'                                                     |
| 3   | Cells beginning with =, +, -, @, a tab or a carriage return are escaped so spreadsheet programs do not run them as formulas. | Met (test, new) | A:spreadsheet 'prefixes an apostrophe to text starting with' =, +, -, @, a tab, a carriage return; A:exports CSV and Excel escaping                        |

### ADM01

As an Admin, I want a Company Dashboard covering every team, so that I can see company-wide effort in one place.

| #   | Acceptance criterion                                                                                                                  | Status     | Evidence                                                                                                 |
| --- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------- |
| 1   | Same shape as the Team Dashboard, rolled up across every team, with company totals.                                                   | Met (test) | A:reports Company Dashboard tests; W:dashboards 'covers every team by default…'; E:dashboard             |
| 2   | Includes project-level and skill-level breakdowns company-wide.                                                                       | Met (test) | A:reports 'totals hours and entries per project' and the Skill Summary tests; E:dashboard (Skills table) |
| 3   | Starts with stat tiles: total hours, active projects (status Active, Starting or Reviving), and entries this week (Monday to Sunday). | Met (test) | A:reports 'leads with this week, this month, active projects and entries this week'                      |
| 4   | Leave/Off hours are shown separately and not counted as worked hours.                                                                 | Met (test) | A:reports 'shows Leave/Off and Bench as their own categories, counting only Bench as worked'             |
| 5   | Can be filtered by team and by date range (default: this month).                                                                      | Met (test) | A:reports 'filters by date range and by team'; W:dashboards '…can be narrowed to one'                    |
| 6   | Only Admins can open it; the server rejects anyone else.                                                                              | Met (test) | A:access role matrix; W:dashboards 'is refused to a Team Lead, who has no Admin area'                    |

### ADM02

As an Admin, I want the four summary reports, so that I can analyse hours and learning across the company.

| #   | Acceptance criterion                                                                                                                                                                                                                     | Status         | Evidence                                                                                                       |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------- |
| 1   | Employee Hours Summary, per employee: total hours; hours split by Project Work / Learning / Meeting / Admin, with Bench and Leave/Off as their own categories; % of time spent learning. Leave/Off is not counted in total worked hours. | Met (test)     | A:reports D17 test (hours by type, learning share, Leave/Off not worked); A:exports CSV header row             |
| 2   | Project Hours Summary, per project: total man-hours logged; number of log entries.                                                                                                                                                       | Met (test)     | A:reports 'totals hours and entries per project'                                                               |
| 3   | Employee Learning Summary, per employee: total learning hours; number of learning sessions; number of completed skill milestones; average hours per completed skill.                                                                     | Met (test)     | A:reports 'closes a skill at its first Completed entry…' (learning hours, sessions, completed skills, average) |
| 4   | Skill Summary: the same measures, aggregated company-wide per skill.                                                                                                                                                                     | Met (test)     | Same test: the Skill Summary rows                                                                              |
| 5   | Completed skills are counted as Section 7 describes until D02 is confirmed.                                                                                                                                                              | Met (decision) | D02 adopted (DEC-002, DEC-011); A:reports learning tests                                                       |
| 6   | Every report can be filtered by date range (default: this month).                                                                                                                                                                        | Met (test)     | A:reports 'filters by date range and by team' (default: this month); W:dashboards Reports & export             |

### ADM03

As an Admin, I want to export raw entries and summaries for a date range to CSV or Excel, so that I can use company data outside the app.

| #   | Acceptance criterion                                                                                                         | Status          | Evidence                                                                                                                                                                    |
| --- | ---------------------------------------------------------------------------------------------------------------------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Any report view can be exported to CSV or Excel (.xlsx) from the same view.                                                  | Met (test, new) | A:exports all four views in CSV and Excel; W:dashboards 'offers an Admin the raw entries and all four reports on Reports & Export'                                          |
| 2   | Raw entries and summaries can be exported for a chosen date range, for all teams.                                            | Met (test)      | A:exports 'exports raw entries for the chosen range', 'streams every raw entry to CSV, in date and time order', 'streams every raw entry to Excel' (all teams for an Admin) |
| 3   | Cells beginning with =, +, -, @, a tab or a carriage return are escaped so spreadsheet programs do not run them as formulas. | Met (test, new) | A:spreadsheet (all six characters); A:exports formula-escaping tests                                                                                                        |

### ADM04

As an Admin, I want to view any employee's individual entries across all teams, so that I have full visibility of logged work.

| #   | Acceptance criterion                                                                           | Status     | Evidence                                                                                                                                          |
| --- | ---------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Selecting an employee in Manage Employees opens their full entry history, whatever their team. | Met (test) | A:team-admin 'opens any employee's full history, whatever their team'; W:employee-entries 'is opened from Manage Employees by selecting the name' |

### ADM05

As an Admin, I want to add an employee with a name, email, team and role, so that new staff can log in and start logging time.

| #   | Acceptance criterion                                                                                                                                  | Status          | Evidence                                                                                                                                                     |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Manage Employees shows a table of name, email, team, role and status.                                                                                 | Met (test, new) | W:roster-pages /admin/employees: Name, Email, Team, Role, Status                                                                                             |
| 2   | The email is the login username and must be unique, ignoring upper and lower case.                                                                    | Met (test)      | A:employees 'refuses an email that is already registered, ignoring letter case'; A:auth 'ignores letter case in the email address'                           |
| 3   | The role can be employee, team_lead or admin. A team is required for employee and team_lead, and optional for admin.                                  | Met (test)      | A:employees 'requires a team for employees but not for admins'; S:employee createEmployeeSchema                                                              |
| 4   | The Admin sets the starting status to Onboarding or Active, and the joined date (joined_at) is recorded.                                              | Met (test)      | S:employee 'only allows Onboarding or Active as the starting status'; A:employees 'defaults the joined date to today…'                                       |
| 5   | The new employee receives an invitation email with a single-use link, valid for 72 hours, to set their own password. The Admin never sets or sees it. | Met (test)      | A:employees 'creates the employee and emails a 72-hour invitation…', 'never lets the Admin set or see the password', 'expires the invitation after 72 hours' |
| 6   | The new employee appears wherever employees are listed immediately, with no redeploy.                                                                 | Met (test)      | A:employees 'is visible in the list straight away'                                                                                                           |

### ADM06

As an Admin, I want to edit an employee's details, change their team and promote them to Team Lead, so that the roster matches the real organisation.

| #   | Acceptance criterion                                                                                                                          | Status     | Evidence                                                                                                                         |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 1   | An Admin can edit an employee's details, team and role.                                                                                       | Met (test) | A:employees 'updates details…', 'moves an employee to another team…', 'promotes to Team Lead…'                                   |
| 2   | Setting role = team_lead makes the person a Team Lead of their team; no separate account is created. A team can have zero or more Team Leads. | Met (test) | A:employees 'promotes to Team Lead…' (same account; nothing limits the number of Team Leads per team)                            |
| 3   | Changing an employee's team does not rewrite their existing entries.                                                                          | Met (test) | A:reports 'keeps entries with the team they were logged in after the person moves'; A:entries D01 test                           |
| 4   | Role and team changes take effect on the person's next request and are recorded in the audit log.                                             | Met (test) | A:employees 'promotes to Team Lead, audits the change, and applies it on the next request', 'moves… audited with the team names' |
| 5   | The last active Admin cannot be demoted.                                                                                                      | Met (test) | A:employees 'refuses to demote the last active Admin'                                                                            |

### ADM07

As an Admin, I want to deactivate and reactivate employees, so that people who leave lose access while their history stays in reports.

| #   | Acceptance criterion                                                                         | Status          | Evidence                                                                                                                                       |
| --- | -------------------------------------------------------------------------------------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | A deactivated employee cannot log in, and any session they have stops working immediately.   | Met (test)      | A:employees 'deactivates: the session stops at once, login is refused, history is kept, and it is audited'                                     |
| 2   | Their past entries are kept and still appear in reports.                                     | Met (test)      | Same test ('history is kept'); reports include every stored entry, whatever the employee's status                                              |
| 3   | They are hidden from new-entry dropdowns.                                                    | Met (by design) | No new-entry dropdown lists employees (Employee is locked to the signed-in person), and a deactivated person cannot sign in                    |
| 4   | A deactivated employee can be reactivated.                                                   | Met (test)      | A:employees 'reactivates, audited, and the employee can sign in again'                                                                         |
| 5   | Admins cannot deactivate their own account, and the last active Admin cannot be deactivated. | Met (test)      | A:employees 'stops Admins deactivating their own account', 'never leaves the system without an active Admin, even when two Admins act at once' |
| 6   | Every deactivation and reactivation is recorded in the audit log (who, when, what changed).  | Met (test)      | A:employees deactivation and reactivation tests (audited); W:audit-page                                                                        |

### ADM08

As an Admin, I want to reset an employee's forgotten password, so that they can get back into their account.

| #   | Acceptance criterion                                                                                         | Status          | Evidence                                                                      |
| --- | ------------------------------------------------------------------------------------------------------------ | --------------- | ----------------------------------------------------------------------------- |
| 1   | Manage Employees offers a password reset for each employee.                                                  | Met (test, new) | W:roster-pages 'offers a password reset for each employee'                    |
| 2   | The reset emails the employee a single-use link valid for 1 hour; the Admin never sets or sees the password. | Met (test)      | A:employees 'emails a 1-hour reset link…', 'makes earlier links stop working' |
| 3   | Every Admin-triggered reset is recorded in the audit log.                                                    | Met (test)      | A:employees '…and audits it'                                                  |

### ADM09

As an Admin, I want to add, rename and deactivate teams, so that the team structure can change without a developer.

| #   | Acceptance criterion                                                              | Status          | Evidence                                                                                               |
| --- | --------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------ |
| 1   | Manage Teams shows a table of team name, member count and status.                 | Met (test, new) | A:teams 'lists teams by name with a member count…'; W:roster-pages /admin/teams: Team, Members, Status |
| 2   | An Admin can add a team, rename it, and deactivate it (status Active / Inactive). | Met (test)      | A:teams 'adds a team…', 'renames a team', 'deactivates a team… and can reactivate it'                  |
| 3   | A team that still has active members cannot be deactivated until they are moved.  | Met (test)      | A:teams 'will not deactivate a team that still has active members'                                     |
| 4   | No code change or redeploy is needed.                                             | Met (by design) | Teams are data managed on the Teams screen (A:teams); no code change is involved                       |

### ADM10

As an Admin, I want to add and edit projects and set their status, so that employees can log time against current projects.

| #   | Acceptance criterion                                                                                                                                       | Status          | Evidence                                                                                                                                                                            |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Manage Projects shows a table of project name, team and status.                                                                                            | Met (test, new) | W:roster-pages /admin/projects: Project, Team, Status                                                                                                                               |
| 2   | An Admin can add a project, edit it, and change its status (Active / Dormant / Starting / Reviving / Completed).                                           | Met (test, new) | A:projects-skills 'adds a project to a team', 'edits a project's name and moves it to another team', 'changes a project status…'; S:roster 'accepts every Section 3 project status' |
| 3   | A new project is selectable on New Log Entry immediately, with no redeploy.                                                                                | Met (test)      | A:entries 'lists open projects…' (read live)                                                                                                                                        |
| 4   | Only Active, Starting and Reviving projects accept new entries. Setting a project to Dormant or Completed hides it from new entries but keeps its history. | Met (test)      | A:entries 'refuses a dormant project', 'refuses a completed project'; A:projects-skills 'changes a project status, keeping the project'                                             |

### ADM11

As an Admin, I want to add, edit and deactivate skills and set their categories, so that employees log learning time against current skills.

| #   | Acceptance criterion                                                                                                                                                                                                 | Status              | Evidence                                                                                                                                          |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Manage Skills shows a table of skill name, owner, category and status, for every skill (DEC-032).                                                                                                                    | Met (test, new)     | W:roster-pages /admin/skills: Skill, Owner, Category, Status; A:private-skills 'lets the Admin list every skill with its owner'                   |
| 2   | Employees add their own skills (DEC-032, replacing the Admin adding them); an Admin can edit any skill, set its category (e.g. "AI / ML", "MERN / Dev"), and deactivate or reactivate it (status Active / Inactive). | Met (test, changed) | A:private-skills 'creates a skill with just a name'; A:projects-skills 'edits a skill's name and category', 'deactivates and reactivates a skill' |
| 3   | A new skill is selectable on New Log Entry immediately, with no redeploy. Inactive skills are hidden from new entries but keep their history.                                                                        | Met (test)          | A:entries '…only active skills', '…refuses an inactive one'                                                                                       |

### ADM12

As an Admin, I want to correct or remove any employee's entry, even after the same-day edit window, so that records stay accurate.

| #   | Acceptance criterion                                                                                                | Status     | Evidence                                                                                                        |
| --- | ------------------------------------------------------------------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------- |
| 1   | From an employee's history (ADM04), an Admin can edit or delete any entry, including entries locked to their owner. | Met (test) | A:team-admin 'corrects a locked entry…', 'deletes any entry…'; W:employee-entries correction and deletion tests |
| 2   | Hours are recalculated on the server and the same time checks as a new entry apply (EMP17).                         | Met (test) | A:team-admin '…recalculating hours…', 'still applies the time checks to corrections, but not the 7-day window'  |
| 3   | Every edit and deletion is recorded in the audit log with the values before and after.                              | Met (test) | A:team-admin (before and after values in the audit log); W:audit-page                                           |

### ADM13

As an Admin, I want to see the audit log, so that I can check who changed records and when.

| #   | Acceptance criterion                                                                                                                                                                                     | Status          | Evidence                                                                                                                                            |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | An Audit Log page in the Admin area lists Admin edits and deletions of other people's entries, employee deactivations and reactivations, role changes, team changes and Admin-triggered password resets. | Met (test)      | A:team-admin 'lists changes newest first with who, what and the values before and after'; A:employees audit checks for role, team, status and links |
| 2   | Each record shows who made the change, when, and the values before and after.                                                                                                                            | Met (test)      | Same; W:audit-page 'shows who changed what and when…'; W:audit-changes                                                                              |
| 3   | No one can edit or delete audit records.                                                                                                                                                                 | Met (test, new) | A:access 'offers no way to change or delete audit records'                                                                                          |
| 4   | Visible only to Admins; the server rejects everyone else.                                                                                                                                                | Met (test)      | A:access role matrix; W:audit-page 'is not offered to a Team Lead'                                                                                  |

### ADM14

As an Admin, I want every request checked against the user's role on the server, so that no one can see or change data beyond their permissions by calling the API directly.

| #   | Acceptance criterion                                                                                                                           | Status     | Evidence                                                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Every API route checks the caller's role on the server, not only in the UI.                                                                    | Met (test) | A:access 'lets the <role> role reach exactly the routes its permissions allow', 'refuses a signed-out caller on every non-public route'                            |
| 2   | Employee requests are limited to employee_id = self in the database query, and Team Lead requests to team_id = own team.                       | Met (test) | A:entries 'returns only my own entries', 'answers 404 for someone else's entry'; A:reports and A:team-admin team-scope tests                                       |
| 3   | Account status and role are re-checked on every request, so deactivation and role changes apply immediately.                                   | Met (test) | A:employees 'deactivates: the session stops at once…', '…applies it on the next request'                                                                           |
| 4   | The server validates every request's input, sets standard security headers, and accepts cross-origin requests only from the app's own address. | Met (test) | A:platform 'sets standard security headers…', 'accepts cross-origin requests only from the app's own address', validation tests; S:common rejects operator objects |
| 5   | An Employee calling a Team Dashboard endpoint directly is rejected.                                                                            | Met (test) | A:access role matrix (an Employee calling the Team Dashboard gets 403)                                                                                             |

### ADM15

As an Admin, I want the first Admin account created when the system is set up, so that I can sign in and enter the roster myself.

| #   | Acceptance criterion                                                                                                                   | Status          | Evidence                                                                                      |
| --- | -------------------------------------------------------------------------------------------------------------------------------------- | --------------- | --------------------------------------------------------------------------------------------- |
| 1   | A one-time setup script creates the first Admin account from settings supplied at deployment, not from values written in the code.     | Met (test)      | A:first-admin 'creates an active Admin from the deployment settings and emails an invitation' |
| 2   | Running the script again does not create a second Admin.                                                                               | Met (test)      | A:first-admin 'does not create a second Admin when run again'                                 |
| 3   | Teams, projects, skills and employees are then entered through the Admin screens; historical Google Sheets data is not imported in v1. | Met (by design) | There is no import feature; the roster is entered on the Admin screens (ADM05–ADM11)          |

## Added after SRS v0.9: the profile overview (DEC-022)

Three stories were added at the project owner's delegated request, after the SRS was written. The
SRS has no IDs for them yet, so they take the next free numbers. Each criterion is met and tested.

### EMP18

As an employee, I want an overview of my own logged work and learning, so that I can see where my time goes and how my skills are growing.

| #   | Acceptance criterion                                                                                                                     | Status     | Evidence                                                                                                                       |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 1   | My profile shows, for a period (default this month), my worked hours, days logged against weekdays, learning hours and skills completed. | Met (test) | A:person-overview 'adds up their own worked time…'; W:person-overview 'shows the figures…'                                     |
| 2   | Each figure is compared with my own previous period of the same length, never with another person.                                       | Met (test) | A:person-overview (previous range and hours); W:profile-format 'comparing a person with their own previous period'             |
| 3   | Skills lists every skill I logged learning against, completed or open, and how long completion took (D02).                               | Met (test) | A:person-overview 'follows a skill from its first session…'                                                                    |
| 4   | Only my own entries are used, and my account details and password remain one tab away (EMP03, EMP04).                                    | Met (test) | A:person-overview (another person's entries left out); W:person-overview 'keeps the account details and password one tab away' |

### TL06

As a Team Lead, I want an overview of a member of my team, so that I can see their work and learning.

| #   | Acceptance criterion                                                                         | Status     | Evidence                                                                                 |
| --- | -------------------------------------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------- |
| 1   | I can open the overview of a current member of my own team.                                  | Met (test) | A:person-overview 'lets a Team Lead see a member of their own team…'                     |
| 2   | It covers only the work they logged in my team (D01), and does not show their email address. | Met (test) | A:person-overview (same test); W:person-overview 'names the team it is limited to…'      |
| 3   | Anyone outside my team is refused as if they were not there.                                 | Met (test) | A:person-overview 'refuses a Team Lead anyone outside their team…'; A:access role matrix |

### ADM16

As an Admin, I want an overview of any employee, so that I can see their work and learning across every team.

| #   | Acceptance criterion                                                     | Status     | Evidence                                                                               |
| --- | ------------------------------------------------------------------------ | ---------- | -------------------------------------------------------------------------------------- |
| 1   | I can open any employee's overview, whatever their team, from Employees. | Met (test) | A:person-overview 'lets an Admin see anyone, across every team…'; A:access role matrix |
| 2   | Only Admins can reach it; the server rejects everyone else.              | Met (test) | A:access role matrix (every role against every route)                                  |
