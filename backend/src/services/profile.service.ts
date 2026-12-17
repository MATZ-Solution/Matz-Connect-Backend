import {
  type PersonalDetailsDto,
  ENTRY_TYPES,
  isWorkedTime,
  minutesToHours,
  todayIn,
  type CalendarDate,
  type DateRangeDto,
  type EntityRef,
  type EntryType,
  type ProfileDto,
  type ProfileProjectRow,
  type ProfileSkillRow,
  type ProfileSummaryDto,
  type ReportQuery,
} from '@matz/shared';
import type { Types } from 'mongoose';
import type { AuthContext } from '../utils/auth-context.js';
import { Errors } from '../utils/errors.js';
import { requireTeamScope } from '../utils/team-scope.js';
import type { Clock } from '../utils/clock.js';
import { EmployeeModel } from '../models/employee.model.js';
import { LogEntryModel } from '../models/log-entry.model.js';
import { ProjectModel } from '../models/project.model.js';
import {
  averageHours,
  completionMinutes,
  entryMatch,
  firstCompletions,
  pairKey,
  type EntryScope,
} from './learning-efficiency.js';
import { resolveReportRange } from './report-range.js';
import { SkillModel } from '../models/skill.model.js';
import { TeamModel } from '../models/team.model.js';
import {
  bucketDays,
  bucketWeeks,
  countWeekdayDates,
  countWeekdays,
  elapsedRange,
  hoursByType,
  previousRangeOf,
  type DayTypeRow,
} from './profile-metrics.js';

/** Whose entries a profile covers, and whether only one team's may be shown (D01). */
interface ProfileSubject {
  employeeId: string;
  teamId: string | null;
  /** A Team Lead sees a member's work, not their email (TL03). */
  showEmail: boolean;
}

const BEGINNING: CalendarDate = '0000-01-01';
const UNKNOWN_NAME = 'Unknown';
const byName = new Intl.Collator('en', { sensitivity: 'base' }).compare;

const round = (value: number, decimals: number) => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};
const inRange = (date: CalendarDate, range: DateRangeDto) => date >= range.from && date <= range.to;

/**
 * One person's logged work and learning (EMP18, TL06, ADM16). It answers three different questions
 * about who may look: anyone at their own, a Team Lead at their own team's members (only the work
 * logged in that team), and an Admin at anyone's, exactly as for entry histories (Section 2).
 */
export class ProfileService {
  constructor(
    private readonly clock: Clock,
    private readonly companyTimezone: string,
  ) {}

  /** DEC-086: a person's own ID and personal details. */
  async detailsOf(employeeId: string): Promise<PersonalDetailsDto> {
    const employee = await EmployeeModel.findById(employeeId)
      .select('employeeCode cnic phone currentAddress permanentAddress dateOfBirth')
      .lean();
    if (!employee) throw Errors.notFound();
    return {
      employeeCode: employee.employeeCode ?? null,
      cnic: employee.cnic ?? null,
      phone: employee.phone ?? null,
      currentAddress: employee.currentAddress ?? null,
      permanentAddress: employee.permanentAddress ?? null,
      dateOfBirth: employee.dateOfBirth ?? null,
    };
  }

  /** EMP18: the caller's own profile. */
  forSelf(auth: AuthContext, query: ReportQuery): Promise<ProfileDto> {
    return this.build({ employeeId: auth.employeeId, teamId: null, showEmail: true }, query);
  }

  /** TL06: a current member of the viewer's team; Admins name the team (D20). */
  async forTeamMember(
    auth: AuthContext,
    memberId: string,
    query: ReportQuery,
  ): Promise<ProfileDto> {
    const teamId = requireTeamScope(auth, query.teamId);
    if (!(await EmployeeModel.exists({ _id: memberId, teamId }))) throw Errors.notFound();
    return this.build({ employeeId: memberId, teamId, showEmail: auth.role === 'admin' }, query);
  }

  /** ADM16: any employee's profile, across every team. */
  async forEmployee(employeeId: string, query: ReportQuery): Promise<ProfileDto> {
    if (!(await EmployeeModel.exists({ _id: employeeId }))) throw Errors.notFound();
    return this.build({ employeeId, teamId: null, showEmail: true }, query);
  }

  private async build(subject: ProfileSubject, query: ReportQuery): Promise<ProfileDto> {
    const today = todayIn(this.companyTimezone, this.clock.now());
    const range = resolveReportRange(query, today);
    const elapsed = elapsedRange(range, today);
    const asOf = elapsed?.to ?? today;
    const previousRange = previousRangeOf(elapsed ?? range);
    const scope = (dates: DateRangeDto): EntryScope => ({
      employeeId: subject.employeeId,
      teamId: subject.teamId,
      range: dates,
    });

    const [employee, rows, previousRows, projects, learning] = await Promise.all([
      loadEmployee(subject.employeeId),
      elapsed ? dayTypeRows(scope(elapsed)) : [],
      dayTypeRows(scope(previousRange)),
      elapsed ? projectRows(scope(elapsed)) : [],
      skillRows(scope({ from: BEGINNING, to: asOf }), elapsed),
    ]);

    const byType = hoursByType(rows);
    const days = bucketDays(rows);
    const workedHours = sumWorked(byType);
    const workedDays = days.filter((day) => day.workedHours > 0).length;
    const previousByType = hoursByType(previousRows);
    const { skills, minutesToCompleteInPeriod } = learning;

    const summary: ProfileSummaryDto = {
      workedHours,
      previousWorkedHours: sumWorked(previousByType),
      learningHours: byType.learning,
      previousLearningHours: previousByType.learning,
      learningShare: workedHours > 0 ? round(byType.learning / workedHours, 4) : 0,
      entries: rows.reduce((total, row) => total + row.entries, 0),
      daysLogged: countWeekdayDates(rows),
      weekdays: elapsed ? countWeekdays(elapsed.from, elapsed.to) : 0,
      averageHoursPerWorkedDay: workedDays > 0 ? round(workedHours / workedDays, 2) : null,
      hoursByType: byType,
      completedSkills: minutesToCompleteInPeriod.length,
      averageHoursPerCompletedSkill: averageHours(minutesToCompleteInPeriod),
    };

    return {
      employee: {
        id: subject.employeeId,
        name: employee.name,
        email: subject.showEmail ? employee.email : null,
        role: employee.role,
        status: employee.status,
        team: employee.team,
        joinedAt: employee.joinedAt,
      },
      range,
      asOf,
      previousRange,
      teamScope: subject.teamId ? await teamRef(subject.teamId) : null,
      summary,
      weeks: elapsed ? bucketWeeks(rows, elapsed) : [],
      days,
      projects,
      skills,
    };
  }
}

/** Worked hours: every type except Leave/Off (D17). */
function sumWorked(byType: Record<EntryType, number>): number {
  return round(
    ENTRY_TYPES.filter(isWorkedTime).reduce((total, type) => total + byType[type], 0),
    2,
  );
}

async function loadEmployee(id: string) {
  const employee = await EmployeeModel.findById(id)
    .select('name email role status teamId joinedAt')
    .lean();
  if (!employee) throw Errors.notFound();
  return {
    name: employee.name,
    email: employee.email,
    role: employee.role,
    status: employee.status,
    joinedAt: employee.joinedAt,
    team: employee.teamId ? await teamRef(employee.teamId.toString()) : null,
  };
}

async function teamRef(teamId: string): Promise<EntityRef | null> {
  const team = await TeamModel.findById(teamId).select('name').lean();
  return team ? { id: team._id.toString(), name: team.name } : null;
}

/** Minutes and entry counts per day and entry type: the grain the period figures are built from. */
async function dayTypeRows(scope: EntryScope): Promise<(DayTypeRow & { entries: number })[]> {
  const rows = await LogEntryModel.aggregate<{
    _id: { date: CalendarDate; entryType: EntryType };
    minutes: number;
    entries: number;
  }>([
    { $match: entryMatch(scope) },
    {
      $group: {
        _id: { date: '$date', entryType: '$entryType' },
        minutes: { $sum: '$minutes' },
        entries: { $sum: 1 },
      },
    },
  ]);
  return rows.map((row) => ({
    date: row._id.date,
    entryType: row._id.entryType,
    minutes: row.minutes,
    entries: row.entries,
  }));
}

/** Where the project time went in the period, most first. */
async function projectRows(scope: EntryScope): Promise<ProfileProjectRow[]> {
  const rows = await LogEntryModel.aggregate<{
    _id: Types.ObjectId;
    minutes: number;
    entries: number;
    lastWorked: CalendarDate;
  }>([
    {
      $match: { ...entryMatch(scope), entryType: 'project_work', projectId: { $type: 'objectId' } },
    },
    {
      $group: {
        _id: '$projectId',
        minutes: { $sum: '$minutes' },
        entries: { $sum: 1 },
        lastWorked: { $max: '$date' },
      },
    },
  ]);
  if (rows.length === 0) return [];

  const projects = await ProjectModel.find({ _id: { $in: rows.map((row) => row._id) } })
    .select('name teamId')
    .lean();
  const teams = await TeamModel.find({ _id: { $in: projects.map((project) => project.teamId) } })
    .select('name')
    .lean();
  const projectById = new Map(projects.map((project) => [project._id.toString(), project]));
  const teamName = new Map(teams.map((team) => [team._id.toString(), team.name]));

  return rows
    .map((row) => {
      const project = projectById.get(row._id.toString());
      const teamId = project?.teamId.toString() ?? '';
      return {
        project: { id: row._id.toString(), name: project?.name ?? UNKNOWN_NAME },
        team: { id: teamId, name: teamName.get(teamId) ?? UNKNOWN_NAME },
        hours: minutesToHours(row.minutes),
        entries: row.entries,
        lastWorked: row.lastWorked,
      };
    })
    .sort((a, b) => b.hours - a.hours || byName(a.project.name, b.project.name));
}

/**
 * Every skill the person has logged learning against up to the end of the period, open or closed.
 * A skill closes with the first Completed entry for it (D02), and the hours it took are the hours
 * logged up to and including that entry.
 */
async function skillRows(
  scope: EntryScope,
  period: DateRangeDto | null,
): Promise<{ skills: ProfileSkillRow[]; minutesToCompleteInPeriod: number[] }> {
  const [sessions, completions] = await Promise.all([
    LogEntryModel.aggregate<{
      _id: Types.ObjectId;
      minutes: number;
      sessions: number;
      firstLogged: CalendarDate;
      lastLogged: CalendarDate;
    }>([
      { $match: { ...entryMatch(scope), entryType: 'learning', skillId: { $type: 'objectId' } } },
      {
        $group: {
          _id: '$skillId',
          minutes: { $sum: '$minutes' },
          sessions: { $sum: 1 },
          firstLogged: { $min: '$date' },
          lastLogged: { $max: '$date' },
        },
      },
    ]),
    firstCompletions(scope),
  ]);
  if (sessions.length === 0) return { skills: [], minutesToCompleteInPeriod: [] };

  const [minutesToComplete, skills] = await Promise.all([
    completionMinutes(completions),
    SkillModel.find({ _id: { $in: sessions.map((row) => row._id) } })
      .select('name category')
      .lean(),
  ]);
  const skillById = new Map(skills.map((skill) => [skill._id.toString(), skill]));
  const completionOf = new Map(completions.map((completion) => [completion.skillId, completion]));

  const rows = sessions
    .map((row): ProfileSkillRow => {
      const id = row._id.toString();
      const skill = skillById.get(id);
      const completion = completionOf.get(id);
      const minutes = completion
        ? minutesToComplete.get(pairKey({ employeeId: completion.employeeId, skillId: id }))
        : undefined;
      return {
        skill: { id, name: skill?.name ?? UNKNOWN_NAME },
        category: skill?.category ?? '',
        hours: minutesToHours(row.minutes),
        sessions: row.sessions,
        firstLogged: row.firstLogged,
        lastLogged: row.lastLogged,
        completedOn: completion?.date ?? null,
        hoursToComplete: minutes === undefined ? null : minutesToHours(minutes),
        completedInPeriod: Boolean(completion && period && inRange(completion.date, period)),
      };
    })
    .sort((a, b) => (a.lastLogged < b.lastLogged ? 1 : -1) || byName(a.skill.name, b.skill.name));

  // The same minutes the Reports page averages, so one person's figure is the same on both screens.
  const minutesToCompleteInPeriod = completions
    .filter((completion) => period && inRange(completion.date, period))
    .map((completion) => minutesToComplete.get(pairKey(completion)) ?? 0);
  return { skills: rows, minutesToCompleteInPeriod };
}
