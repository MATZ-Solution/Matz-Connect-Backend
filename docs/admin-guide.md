# MATZ Daily Log — Admin guide

This guide is for Admins. It covers the Admin area: people, teams, projects and skills, account
access, correcting entries, reports and exports, and the audit log. Employees and Team Leads need
no guide; the app explains itself as they use it.

You log your own time like everyone else, from **Today**, **New entry** and **My history**.

## Contents

- [Employees](#employees)
- [Teams](#teams)
- [Projects](#projects)
- [Skills](#skills)
- [Correcting or removing an entry](#correcting-or-removing-an-entry)
- [Dashboards](#dashboards)
- [Pop-ups for new entries](#pop-ups-for-new-entries)
- [Reports and exports](#reports-and-exports)
- [The Team area](#the-team-area)
- [Audit log](#audit-log)
- [When something goes wrong](#when-something-goes-wrong)

## Employees

**Admin → Employees** lists everyone with their email, team, role and status. Search by name or
email, or filter by team, role or status.

### Add someone

1. Select **Add employee**.
2. Enter their full name and work email. The name takes letters, spaces, apostrophes, hyphens and
   full stops, not numbers or symbols. The email is their username and must be unique.
3. Choose a role:
   - **Employee** logs their own time.
   - **Team Lead** also sees their team's dashboard and members.
   - **Admin** can do everything in this guide.
4. Choose their team. Every Employee and Team Lead needs one; for an Admin it is optional.
5. Choose **Onboarding** or **Active**. Both use the app in the same way; the status only
   describes where they are in joining.
6. Select **Add and invite**.

They receive an email with a link to set their own password. The link works once and expires
after 72 hours. You never see or set anyone's password.

If the email could not be sent, you are told so. Use **Resend invitation** from the row's menu (⋮).
An "Invitation pending" label shows who has not set a password yet.

### Change someone's details, team or role

Select **Edit** from the row's menu. Changes apply on the person's next action; they do not need to
sign out.

- **Changing team** does not move their past entries. Hours already logged stay with the team
  they were logged in, so each team's history stays accurate.
- **Making someone a Team Lead** is a role change. A team can have any number of Team Leads.
- Role and team changes are recorded in the audit log.

### Reset a forgotten password

Select **Send password reset link**. The employee receives a link that works once and expires
after 1 hour. The reset is recorded in the audit log.

People can also reset their own password with **Forgot password?** on the sign-in page.

### Someone who leaves

Select **Deactivate**, then confirm. They are signed out at once and cannot sign in again. All the
time they logged stays in reports, and they no longer appear in dropdowns.

**Reactivate** gives them access again. Both changes are recorded in the audit log.

Two safety rules apply:

- You cannot deactivate your own account.
- The last active Admin cannot be deactivated or changed to another role, so the app always has
  an Admin.

### See someone's entries

Select a person's name, or **View entries** from the row's menu, to open their full history,
whatever their team. From there you can correct entries (see
[Correcting or removing an entry](#correcting-or-removing-an-entry)).

### See someone's overview

Choose **View overview** from the row's menu, or the **Overview** tab on a person's page, to see their
work and learning for a period: worked hours, days logged, where the time went, day by day, the
projects they worked on, and the skills they have learned. It works from their entries only.

- Each figure is set against **their own** previous period, never against another person, and there
  is no score or ranking. Hours logged say nothing about the quality or the results of the work.
- A skill is completed by the first learning entry marked Completed, and the page shows how many
  hours that took (see [How a completed skill is counted](#how-a-completed-skill-is-counted)).
- The person sees the same page about themselves under **My profile**. Their colleagues cannot.
  A Team Lead sees only the work a member logged in their own team, and no email address.

## Teams

**Admin → Teams** lists each team with its number of members.

- **Add team** creates one. It can be chosen for employees and projects straight away.
- **Rename** changes the name everywhere, including past reports.
- **Deactivate** hides a team from new choices. Its history stays in reports.

A team that still has active members cannot be deactivated. Move them to another team first.

## Projects

**Admin → Projects** lists each project with its team and status. New projects can be chosen on
**New entry** straight away.

| Status    | Accepts new time? |
| --------- | ----------------- |
| Active    | Yes               |
| Starting  | Yes               |
| Reviving  | Yes               |
| Dormant   | No                |
| Completed | No                |

Setting a project to **Dormant** or **Completed** asks you to confirm. Time already logged against it
stays in reports, and you can set it back to Active at any time.

Employees can log time against any open project, not only their own team's. Their own team's
projects are listed first. Help given to other teams therefore counts on the right project.

## Skills

There are two kinds of skill:

- **Company skills.** Select **Add skill** on **Admin → Skills** and give a name and category.
  Every employee and Team Lead is offered it (DEC-068). Skills from before skills became personal
  are company skills too. They show **Company** as the owner.
- **Personal skills.** Each employee adds their own on the New entry form, under
  **Learning/Upskilling**: they choose one from their list, or type a new name and select **Add**.
  They cannot add a copy of a company skill, and they do not see other people's. Team Leads see
  the skills on their members' entries and in the team's learning reports (DEC-032).

**Admin → Skills** lists **every** skill with its **Owner**, category and status. You can edit a
skill's name or category and **Deactivate** it, which hides it from new learning entries; time
already logged against it stays in reports.

In the company reports, the same skill name from different people (ignoring capital letters) is
added up as one skill, for example "React" from five people. A completed skill is still counted
per person, as described below.

### How a completed skill is counted

A skill counts as completed for an employee at their **first** learning entry for it marked
**Completed**. "Average hours per completed skill" adds up everything they logged on that skill
until then. The New entry form explains this under the Status field.

## Your own entries as the Admin

As the Admin you log time with two entry types only (DEC-031):

- **Talked with a team:** choose the team you talked with, add a description and the start and end
  time.
- **Other:** anything else, with a description and times.

Neither asks for a status (it is set to Completed), and both count as worked time. They appear in
a report or export only once there are hours logged against them. Employees and Team Leads do not
see these two types, and you do not see theirs.

### Your own categories (DEC-040)

Choose **Other**, type a name in **Save as a new category** and select **Add category**. It is saved
and chosen straight away, and appears with your two permanent choices from then on. Select the small
cross on a category to remove it: it asks first, and past entries keep it. **Talked with a team** and
**Other** cannot be removed.

## Correcting or removing an entry

Employees can change their own entries only on the day they logged them. After that, only an
Admin can correct them.

1. Open the person's history: **Admin → Employees**, then select their name.
2. Open the entry's menu (⋮) and choose **Edit** or **Delete**.
3. **Edit** opens the same form the employee uses:
   - You may use any past date.
   - Hours are recalculated from the start and end times.
   - The usual checks still apply: no future dates, no end time before the start, no overlapping
     entries.
4. **Delete** asks you to confirm first.

Every correction and deletion is recorded in the audit log with the values before and after (select
**Details** to see a long one). The
entry's owner is not notified, so tell them when you change their records.

## Dashboards

Every dashboard starts with four figures for **this week** (Monday to Sunday) and **this month**:

- worked hours this week;
- worked hours this month;
- active projects (Active, Starting or Reviving);
- entries this week.

These four figures always cover this week and this month. The date filter changes the sections
below them.

- **Admin → Company dashboard** covers every team. You can narrow it to one team.
- **Team → Team dashboard** covers one team. Choose the team at the top.

Each dashboard shows:

- **Hours per member:**
  - Worked hours per person, split by type.
  - **Leave/Off** is shown in its own column and not counted as worked. **Bench** counts as
    worked.
  - "Learning share" is the part of their worked hours spent learning.
- **Hours per project:** hours and number of entries per project, including other teams'
  projects that members helped on.
- **Learning per member:** learning hours, sessions, completed skills and average hours per
  completed skill.
- **Skills** (Company dashboard and Reports): the same measures for each skill, showing which take
  longest to learn.

Every chart has a table under it with the same figures, which you can sort and page through.

### Date filter

Choose the period with the buttons above the figures: This month (the default), Last month, This
week, Last week or This year. For your own dates, choose **Custom range**; the **From** and **To**
fields then appear, already filled with the range you were looking at.

Figures follow the team an entry was logged in. Someone who changed team keeps their earlier hours
in their old team's figures.

## Pop-ups for new entries

While the app is open, a pop-up appears in the bottom-right corner each time an employee or Team
Lead logs work, with a sound (DEC-069). It shows who, what kind of work and the start of their
description, and goes away after a few seconds. Team Leads get them for their own team only.

- The app looks every 20 seconds, so a pop-up can arrive a little after the entry.
- The browser plays the sound only after you have clicked or typed on the page since opening it.
- Nothing appears while the app is closed.

The bell in the top right corner lists everything logged today, including what came in while the app
was closed (DEC-072). It swings and shows a number while some of it you have not looked at; opening
it marks that as seen. The list starts afresh at midnight, company time, and holds the whole day,
newest first. On a day with more than 100 logs it shows the newest 100 and says how many there
were; the rest are in the dashboards and reports. What you have seen is remembered by each browser
separately.

### Alerts on your phone (Android app)

If you have not opened the app, the Android app can still tell you that logs are waiting: a short
notification such as **"3 new logs to review"**. It never shows who logged or what, so nothing
private appears on a locked screen. Only the Admin gets these, and only on a phone where the Admin
turned them on.

- **Turn on:** open the bell inside the Android app and switch on **Alert me on this phone**. Allow
  notifications when the phone asks.
- It counts only logs you have not seen (the number the bell would show), sends at most one every
  15 minutes, and a new one replaces the old one.
- Nothing is sent while the app is open on screen, because the bell and pop-ups already tell you.
- **Turn off:** switch it off in the bell. Signing out also stops it on that phone, and a Team Lead
  or employee who signs in on the same phone never receives it.
- It needs the Android app downloaded after 2 Dec 2026 ([Install the app](install-the-app.md)).

## Reports and exports

**Admin → Reports & export** shows the four summary reports for any date range, across every team.

Every report view has an **Export** button, and so does each view on the dashboards. Each export
offers two formats:

- **CSV (.csv)**
- **Excel (.xlsx)**

The export contains exactly the view on screen, with the same dates and team.

**Raw log entries** exports every entry in the period, one row per entry, for your own analysis.

File names say what they contain and for which dates, for example
`matz-employee-hours-2026-09-01-to-2026-09-30.xlsx`.

Text that a spreadsheet could run as a formula is prefixed with an apostrophe (`'`). This is
deliberate: it stops a name or description such as `=HYPERLINK(...)` from running when the file is
opened.

Team Leads can export their own team's views from the Team dashboard. Their exports never include
other teams.

## The Team area

The Team area is what Team Leads see for their team. As an Admin you can open it for any team:
choose the team at the top of the page.

- **Team dashboard** is described under [Dashboards](#dashboards).
- **Team members** lists the team with each person's status. Select a name to see their history,
  read-only. To correct an entry, use **Admin → Employees** instead. The **Overview** tab on a
  person's page shows their work and learning, as described under
  [See someone's overview](#see-someones-overview).

## Audit log

**Admin → Audit log** records every change an Admin makes that affects other people:

- role and team changes;
- deactivations and reactivations;
- password reset links and re-sent invitations;
- corrections and deletions of other people's entries.

Each record shows when it happened, who made the change, what changed, and the values before and
after. Filter by the kind of change and by date.

Nobody can edit or delete audit records, including Admins. They are kept for the life of the
system.

## When something goes wrong

- **"Something went wrong. Reference: …"** The error has been logged. Send the reference to the
  developer, who can find the details from it.
- **"You appear to be offline."** Nothing was sent. What you entered is still on screen, so try
  again when you are back online.
- **Someone is locked out.** After 5 wrong passwords in a row, sign-in is paused for 15 minutes.
  They can wait, or reset their password with **Forgot password?**.
- **Someone did not get their invitation or reset email.** Check the address in **Edit**, then use
  **Resend invitation** or **Send password reset link**.
