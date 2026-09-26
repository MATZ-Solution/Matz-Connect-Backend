import {
  ENTRY_TYPES,
  OPEN_PROJECT_STATUSES,
  endOfMonth,
  endOfWeek,
  isWorkedTime,
  minutesToHours,
  startOfMonth,
  startOfWeek,
  todayIn,
  type CalendarDate,
  type DashboardDto,
  type DashboardTilesDto,
  type DateRangeDto,
  type EmployeeHoursRow,
  type EmployeeLearningRow,
  type EntityRef,
  type EntryStatus,
  type EntryType,
  type ProjectHoursRow,
  type ReportsDto,
  type SkillSummaryRow,
} from '@matz/shared';
import { Types } from 'mongoose';
import type { Clock } from '../../core/time/clock.js';
import { EmployeeModel } from '../employees/employee.model.js';
import { LogEntryModel } from '../entries/log-entry.model.js';
import { ProjectModel } from '../projects/project.model.js';
import { SkillModel } from '../skills/skill.model.js';
import { TeamModel } from '../teams/team.model.js';

const WORKED_TYPES = ENTRY_TYPES.filter(isWorkedTime);
const RAW_EXPORT_BATCH_SIZE = 1000;

type NameLookup = ReadonlyMap<string, string>;

function toNameLookup(records: readonly { _id: Types.ObjectId; name: string }[]): NameLookup {
  return new Map(records.map((record) => [record._id.toString(), record.name]));
}
/** Shown if a referenced record has gone, which the app's rules should never allow. */
const UNKNOWN_NAME = 'Unknown';
const byName = new Intl.Collator('en', { sensitivity: 'base' }).compare;

/** A report's reach: one team's entries (D01: the team stored on each entry) or the company. */
export interface ReportScope {
  teamId: string | null;
  range: DateRangeDto;
}

export interface RawEntryRow {
  date: CalendarDate;
  employee: string;
  team: string;
  entryType: EntryType;
  project: string;
  skill: string;
  description: string;
  startTime: string;
  endTime: string;
  hours: number;
  status: EntryStatus;
  notes: string;
}

/** Minutes per entry type for one employee, as grouped in MongoDB. */
type MinutesByType = Record<EntryType, number>;

interface Completion {
  employeeId: string;
  skillId: string;
  date: CalendarDate;
  startTime: string;
}

/** Dashboards and the four Section 7 reports, computed in the database. */
export class ReportsService {
  constructor(
    private readonly clock: Clock,
    private readonly companyTimezone: string,
  ) {}

  /** A missing range means this month, in the company timezone (Section 7, D05). */
  resolveRange(query: {
    from?: CalendarDate | undefined;
    to?: CalendarDate | undefined;
  }): DateRangeDto {
    const today = todayIn(this.companyTimezone, this.clock.now());
    const from = query.from ?? startOfMonth(query.to ?? today);
    const to = query.to ?? endOfMonth(query.from ?? today);
    return { from, to };
  }

  async dashboard(scope: ReportScope): Promise<DashboardDto> {
    const [team, tiles, reports] = await Promise.all([
      scope.teamId ? teamRef(scope.teamId) : null,
      this.tiles(scope.teamId),
      this.reports(scope),
    ]);
    return { team, range: scope.range, tiles, ...reports };
  }

  async reports(scope: ReportScope): Promise<ReportsDto> {
    const [employeeHours, projectHours, learning] = await Promise.all([
      this.employeeHours(scope),
      this.projectHours(scope),
      this.learning(scope),
    ]);
    return { employeeHours, projectHours, ...learning };
  }

  /**
   * ADM03: every entry in the scope, in date and time order, streamed from a cursor so an export
   * of any size (NFR03: five years) runs in flat memory. Names come from lookup tables loaded
   * once; the rosters are small next to the entries.
   */
  async *rawEntries(scope: ReportScope): AsyncGenerator<RawEntryRow> {
    const [employees, teams, projects, skills] = await Promise.all([
      EmployeeModel.find().select('name').lean(),
      TeamModel.find().select('name').lean(),
      ProjectModel.find().select('name').lean(),
      SkillModel.find().select('name').lean(),
    ]).then((lists) => lists.map(toNameLookup));
    const nameOf = (lookup: NameLookup | undefined, id: Types.ObjectId | null) =>
      (id && lookup?.get(id.toString())) ?? '';

    const cursor = LogEntryModel.find(entryMatch(scope))
      .sort({ date: 1, startTime: 1, _id: 1 })
      .lean()
      .cursor({ batchSize: RAW_EXPORT_BATCH_SIZE });
    for await (const entry of cursor) {
      yield {
        date: entry.date,
        employee: nameOf(employees, entry.employeeId),
        team: nameOf(teams, entry.teamId),
        entryType: entry.entryType,
        project: nameOf(projects, entry.projectId),
        skill: nameOf(skills, entry.skillId),
        description: entry.description,
        startTime: entry.startTime,
        endTime: entry.endTime,
        hours: minutesToHours(entry.minutes),
        status: entry.status,
        notes: entry.notes ?? '',
      };
    }
  }

  /** TL01, ADM01: this week and month are fixed periods, whatever the range filter says. */
  private async tiles(teamId: string | null): Promise<DashboardTilesDto> {
    const today = todayIn(this.companyTimezone, this.clock.now());
    const week = { from: startOfWeek(today), to: endOfWeek(today) };
    const month = { from: startOfMonth(today), to: endOfMonth(today) };
    const [hoursThisWeek, hoursThisMonth, entriesThisWeek, activeProjects] = await Promise.all([
      workedMinutes({ teamId, range: week }),
      workedMinutes({ teamId, range: month }),
      LogEntryModel.countDocuments(entryMatch({ teamId, range: week })),
      ProjectModel.countDocuments({
        status: { $in: [...OPEN_PROJECT_STATUSES] },
        ...(teamId && { teamId }),
      }),
    ]);
    return {
      hoursThisWeek: minutesToHours(hoursThisWeek),
      hoursThisMonth: minutesToHours(hoursThisMonth),
      activeProjects,
      entriesThisWeek,
      week,
      month,
    };
  }

  /** Employee Hours Summary (Section 7, D17): Leave/Off is shown but not counted as worked. */
  private async employeeHours(scope: ReportScope): Promise<EmployeeHoursRow[]> {
    const minutesPerType = Object.fromEntries(
      ENTRY_TYPES.map((type) => [
        type,
        { $sum: { $cond: [{ $eq: ['$entryType', type] }, '$minutes', 0] } },
      ]),
    );
    const rows = await LogEntryModel.aggregate<{ _id: Types.ObjectId } & MinutesByType>([
      { $match: entryMatch(scope) },
      { $group: { _id: '$employeeId', ...minutesPerType } },
    ]);
    const names = await employeeNames(rows.map((row) => row._id));

    return rows
      .map((row) => {
        const worked = WORKED_TYPES.reduce((total, type) => total + row[type], 0);
        return {
          employee: refOf(row._id, names),
          workedHours: minutesToHours(worked),
          hoursByType: Object.fromEntries(
            ENTRY_TYPES.map((type) => [type, minutesToHours(row[type])]),
          ) as Record<EntryType, number>,
          learningShare: worked > 0 ? round(row.learning / worked, 4) : 0,
        };
      })
      .sort((a, b) => byName(a.employee.name, b.employee.name));
  }

  /** Project Hours Summary (Section 7): man-hours and number of entries per project. */
  private async projectHours(scope: ReportScope): Promise<ProjectHoursRow[]> {
    const rows = await LogEntryModel.aggregate<{
      _id: Types.ObjectId;
      minutes: number;
      entries: number;
    }>([
      { $match: { ...entryMatch(scope), projectId: { $type: 'objectId' } } },
      { $group: { _id: '$projectId', minutes: { $sum: '$minutes' }, entries: { $sum: 1 } } },
    ]);
    const projects = await ProjectModel.find({ _id: { $in: rows.map((row) => row._id) } })
      .select('name teamId')
      .populate<{ teamId: { _id: Types.ObjectId; name: string } }>('teamId', 'name')
      .lean();
    const byId = new Map(projects.map((project) => [project._id.toString(), project]));

    return rows
      .flatMap((row) => {
        const project = byId.get(row._id.toString());
        if (!project) return [];
        return [
          {
            project: { id: project._id.toString(), name: project.name },
            team: { id: project.teamId._id.toString(), name: project.teamId.name },
            hours: minutesToHours(row.minutes),
            entries: row.entries,
          },
        ];
      })
      .sort((a, b) => b.hours - a.hours || byName(a.project.name, b.project.name));
  }

  /**
   * Employee Learning Summary and Skill Summary (Section 7), with D02 as adopted: an employee's
   * first Completed entry for a skill closes it, and the hours it took are everything they logged
   * on that skill up to and including that entry. A completion belongs to the range and team in
   * which its closing entry was logged (DEC-011).
   */
  private async learning(
    scope: ReportScope,
  ): Promise<{ learning: EmployeeLearningRow[]; skills: SkillSummaryRow[] }> {
    const [sessions, completions] = await Promise.all([
      LogEntryModel.aggregate<{
        _id: { employeeId: Types.ObjectId; skillId: Types.ObjectId };
        minutes: number;
        sessions: number;
      }>([
        { $match: { ...entryMatch(scope), entryType: 'learning' } },
        {
          $group: {
            _id: { employeeId: '$employeeId', skillId: '$skillId' },
            minutes: { $sum: '$minutes' },
            sessions: { $sum: 1 },
          },
        },
      ]),
      firstCompletions(scope),
    ]);
    const minutesToComplete = await completionMinutes(completions);

    const employeeIds = new Set<string>();
    const skillIds = new Set<string>();
    for (const row of sessions) {
      employeeIds.add(row._id.employeeId.toString());
      skillIds.add(row._id.skillId.toString());
    }
    for (const completion of completions) {
      employeeIds.add(completion.employeeId);
      skillIds.add(completion.skillId);
    }
    const [names, skills] = await Promise.all([
      employeeNames([...employeeIds]),
      SkillModel.find({ _id: { $in: [...skillIds] } })
        .select('name category')
        .lean(),
    ]);
    const skillById = new Map(skills.map((skill) => [skill._id.toString(), skill]));

    const perEmployee = summarise(
      sessions.map((row) => ({
        key: row._id.employeeId.toString(),
        minutes: row.minutes,
        sessions: row.sessions,
      })),
      completions.map((completion) => ({
        key: completion.employeeId,
        minutes: minutesToComplete.get(pairKey(completion)) ?? 0,
      })),
    );
    const perSkill = summarise(
      sessions.map((row) => ({
        key: row._id.skillId.toString(),
        minutes: row.minutes,
        sessions: row.sessions,
      })),
      completions.map((completion) => ({
        key: completion.skillId,
        minutes: minutesToComplete.get(pairKey(completion)) ?? 0,
      })),
    );

    const learning = [...perEmployee]
      .map(([id, totals]) => ({
        employee: { id, name: names.get(id) ?? UNKNOWN_NAME },
        learningHours: minutesToHours(totals.minutes),
        sessions: totals.sessions,
        completedSkills: totals.completions.length,
        averageHoursPerCompletedSkill: averageHours(totals.completions),
      }))
      .sort((a, b) => byName(a.employee.name, b.employee.name));

    const skillRows = [...perSkill]
      .map(([id, totals]) => ({
        skill: { id, name: skillById.get(id)?.name ?? UNKNOWN_NAME },
        category: skillById.get(id)?.category ?? '',
        learningHours: minutesToHours(totals.minutes),
        sessions: totals.sessions,
        completions: totals.completions.length,
        averageHoursPerCompletedSkill: averageHours(totals.completions),
      }))
      .sort((a, b) => byName(a.skill.name, b.skill.name));

    return { learning, skills: skillRows };
  }
}

function entryMatch(scope: ReportScope) {
  return {
    date: { $gte: scope.range.from, $lte: scope.range.to },
    ...(scope.teamId && { teamId: new Types.ObjectId(scope.teamId) }),
  };
}

async function workedMinutes(scope: ReportScope): Promise<number> {
  const [total] = await LogEntryModel.aggregate<{ minutes: number }>([
    { $match: { ...entryMatch(scope), entryType: { $in: WORKED_TYPES } } },
    { $group: { _id: null, minutes: { $sum: '$minutes' } } },
  ]);
  return total?.minutes ?? 0;
}

/**
 * D02: each employee's first Completed entry per skill, kept if it falls in the scope. Entries
 * after the range cannot change which completion came first, so they are never read.
 */
async function firstCompletions(scope: ReportScope): Promise<Completion[]> {
  const rows = await LogEntryModel.aggregate<{
    _id: { employeeId: Types.ObjectId; skillId: Types.ObjectId };
    date: CalendarDate;
    startTime: string;
  }>([
    {
      $match: {
        entryType: 'learning',
        status: 'completed',
        skillId: { $type: 'objectId' },
        date: { $lte: scope.range.to },
      },
    },
    { $sort: { date: 1, startTime: 1, _id: 1 } },
    {
      $group: {
        _id: { employeeId: '$employeeId', skillId: '$skillId' },
        date: { $first: '$date' },
        startTime: { $first: '$startTime' },
        teamId: { $first: '$teamId' },
      },
    },
    { $match: entryMatch(scope) },
  ]);
  return rows.map((row) => ({
    employeeId: row._id.employeeId.toString(),
    skillId: row._id.skillId.toString(),
    date: row.date,
    startTime: row.startTime,
  }));
}

/** Minutes each employee logged on a skill up to and including the entry that closed it (D02). */
async function completionMinutes(completions: Completion[]): Promise<Map<string, number>> {
  const result = new Map<string, number>();
  if (completions.length === 0) return result;
  const history = await LogEntryModel.find({
    entryType: 'learning',
    $or: completions.map((completion) => ({
      employeeId: completion.employeeId,
      skillId: completion.skillId,
      date: { $lte: completion.date },
    })),
  })
    .select('employeeId skillId date startTime minutes')
    .lean();
  const byPair = new Map(completions.map((completion) => [pairKey(completion), completion]));
  for (const entry of history) {
    if (!entry.skillId) continue;
    const key = pairKey({
      employeeId: entry.employeeId.toString(),
      skillId: entry.skillId.toString(),
    });
    const completion = byPair.get(key);
    if (!completion) continue;
    const beforeOrAt =
      entry.date < completion.date ||
      (entry.date === completion.date && entry.startTime <= completion.startTime);
    if (beforeOrAt) result.set(key, (result.get(key) ?? 0) + entry.minutes);
  }
  return result;
}

interface LearningTotals {
  minutes: number;
  sessions: number;
  /** Minutes it took for each completion attributed here. */
  completions: number[];
}

function summarise(
  sessions: { key: string; minutes: number; sessions: number }[],
  completions: { key: string; minutes: number }[],
): Map<string, LearningTotals> {
  const totals = new Map<string, LearningTotals>();
  const at = (key: string) => {
    let entry = totals.get(key);
    if (!entry) {
      entry = { minutes: 0, sessions: 0, completions: [] };
      totals.set(key, entry);
    }
    return entry;
  };
  for (const row of sessions) {
    const entry = at(row.key);
    entry.minutes += row.minutes;
    entry.sessions += row.sessions;
  }
  for (const completion of completions) at(completion.key).completions.push(completion.minutes);
  return totals;
}

function averageHours(minutes: number[]): number | null {
  if (minutes.length === 0) return null;
  return minutesToHours(minutes.reduce((sum, value) => sum + value, 0) / minutes.length);
}

function pairKey(pair: { employeeId: string; skillId: string }): string {
  return `${pair.employeeId}:${pair.skillId}`;
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

async function employeeNames(ids: (Types.ObjectId | string)[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const employees = await EmployeeModel.find({ _id: { $in: ids } })
    .select('name')
    .lean();
  return new Map(employees.map((employee) => [employee._id.toString(), employee.name]));
}

function refOf(id: Types.ObjectId, names: Map<string, string>): EntityRef {
  return { id: id.toString(), name: names.get(id.toString()) ?? UNKNOWN_NAME };
}

async function teamRef(teamId: string): Promise<EntityRef | null> {
  const team = await TeamModel.findById(teamId).select('name').lean();
  return team ? { id: team._id.toString(), name: team.name } : null;
}
