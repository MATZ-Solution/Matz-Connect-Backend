/** Writes the demo company (demo-company.ts) into a connected, empty database. */
import { addDays, startOfDayInZone, todayIn, type CalendarDate } from '@matz/shared';
import type { Types } from 'mongoose';
import { EmployeeModel } from '../../models/employee.model.js';
import { LogEntryModel } from '../../models/log-entry.model.js';
import { ProjectModel } from '../../models/project.model.js';
import { SkillModel } from '../../models/skill.model.js';
import { TeamModel } from '../../models/team.model.js';
import { DEMO_PEOPLE, DEMO_SKILLS, DEMO_TEAMS, buildDemoEntries } from './demo-company.js';

/** Past entries look as if they were logged at the end of their day. */
const LOGGED_AT_HOUR = 17.75;
const HOUR_MS = 3_600_000;

function byName(documents: readonly { _id: Types.ObjectId; name: string }[]) {
  const ids = new Map(documents.map((document) => [document.name, document._id]));
  return (name: string): Types.ObjectId => {
    const id = ids.get(name);
    if (!id) throw new Error(`Demo data refers to an unknown name: ${name}`);
    return id;
  };
}

export async function seedDemoCompany(options: {
  passwordHash: string;
  timeZone: string;
  now: Date;
}): Promise<{ people: number; entries: number }> {
  const today: CalendarDate = todayIn(options.timeZone, options.now);

  const skillId = byName(
    await SkillModel.insertMany(
      DEMO_SKILLS.map((skill) => ({
        name: skill.name,
        category: skill.category,
        status: skill.active ? 'active' : 'inactive',
      })),
    ),
  );
  const teams = await TeamModel.insertMany(
    DEMO_TEAMS.map((team) => ({ name: team.name, status: 'active' })),
  );
  const projectId = byName(
    await ProjectModel.insertMany(
      DEMO_TEAMS.flatMap((team, index) =>
        team.projects.map((project) => ({
          name: project.name,
          status: project.status,
          teamId: teams[index]?._id,
        })),
      ),
    ),
  );
  const people = await EmployeeModel.insertMany(
    DEMO_PEOPLE.map((member) => ({
      name: member.name,
      email: member.email,
      passwordHash: options.passwordHash,
      role: member.role,
      teamId: member.team === null ? null : teams[member.team]?._id,
      status: member.status,
      joinedAt: addDays(today, -member.joinedDaysAgo),
    })),
  );

  const entries = buildDemoEntries(today).map((entry) => {
    const employee = people[entry.person];
    if (!employee) throw new Error(`No demo person ${entry.person}`);
    const loggedAt = entry.loggedToday
      ? options.now
      : new Date(
          startOfDayInZone(entry.date, options.timeZone).getTime() + LOGGED_AT_HOUR * HOUR_MS,
        );
    return {
      employeeId: employee._id,
      // D01: the team they were in when they logged it.
      teamId: employee.teamId,
      date: entry.date,
      entryType: entry.entryType,
      projectId: entry.projectName === null ? null : projectId(entry.projectName),
      skillId: entry.skillName === null ? null : skillId(entry.skillName),
      description: entry.description,
      startTime: entry.startTime,
      endTime: entry.endTime,
      minutes: entry.minutes,
      days: entry.entryType === 'leave_off' ? 1 : null,
      status: entry.status,
      notes: entry.notes,
      createdAt: loggedAt,
      updatedAt: loggedAt,
    };
  });
  await LogEntryModel.insertMany(entries, { timestamps: false });

  return { people: people.length, entries: entries.length };
}
