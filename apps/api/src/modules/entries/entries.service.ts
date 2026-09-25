import {
  ENTRY_POLICY,
  ERROR_CODES,
  OPEN_PROJECT_STATUSES,
  addDays,
  durationMinutes,
  isProjectOpen,
  minutesToHours,
  todayIn,
  type CalendarDate,
  type EntityRef,
  type EntryData,
  type EntryFiltersDto,
  type EntryListQuery,
  type EntryOptionsDto,
  type EntryWarning,
  type LogEntryDto,
} from '@matz/shared';
import { Types, type ClientSession, type QueryFilter } from 'mongoose';
import type { AuthContext } from '../../core/auth-context.js';
import { LOCK_KEYS, lockKey } from '../../core/db/locks.js';
import { LIST_COLLATION, mapPage, paginate, type Page } from '../../core/db/pagination.js';
import { withTransaction } from '../../core/db/transaction.js';
import { Errors } from '../../core/errors.js';
import type { Clock } from '../../core/time/clock.js';
import type { PopulatedTeam } from '../employees/employee.presenter.js';
import { ProjectModel } from '../projects/project.model.js';
import { SkillModel } from '../skills/skill.model.js';
import { ENTRY_REFERENCES, toLogEntryDto, type EntryWithRefs } from './entry.presenter.js';
import { LogEntryModel, type LogEntry } from './log-entry.model.js';

export const ENTRY_LOCKED_MESSAGE =
  'Entries can only be changed on the day they were logged. Ask an Admin to correct it.';

export interface SavedEntry {
  entry: LogEntryDto;
  dayTotalHours: number;
  warnings: EntryWarning[];
}

const byName = new Intl.Collator('en', { sensitivity: 'base' }).compare;

/**
 * The signed-in employee's own daily log (Phase 2: EMP05–EMP15, EMP17). Every query is limited
 * to employeeId = the caller, in the database query itself (Section 8, NFR07).
 */
export class EntriesService {
  constructor(
    private readonly clock: Clock,
    private readonly companyTimezone: string,
  ) {}

  async listOwn(auth: AuthContext, query: EntryListQuery): Promise<Page<LogEntryDto>> {
    const filter: QueryFilter<LogEntry> = { employeeId: auth.employeeId };
    if (query.from || query.to) {
      filter.date = {
        ...(query.from && { $gte: query.from }),
        ...(query.to && { $lte: query.to }),
      };
    }
    if (query.projectId) filter.projectId = query.projectId;
    if (query.skillId) filter.skillId = query.skillId;
    const direction = query.sort === 'date' ? 1 : -1;

    const page = await paginate(query, {
      count: () => LogEntryModel.countDocuments(filter),
      fetch: (skip, limit) =>
        LogEntryModel.find(filter)
          .populate<Pick<EntryWithRefs, 'projectId' | 'skillId'>>(ENTRY_REFERENCES)
          .sort({ date: direction, startTime: direction, _id: 1 })
          .skip(skip)
          .limit(limit)
          .lean(),
    });
    return mapPage(page, (entry) => toLogEntryDto(entry, this.isEditable(entry)));
  }

  /** EMP06: the entry always belongs to the caller, with their current team recorded (D01). */
  async createOwn(auth: AuthContext, input: EntryData): Promise<SavedEntry> {
    const { id, dayMinutes } = await withTransaction(async (session) => {
      this.assertDateAllowed(input.date);
      await assertReferencesOpen(input, null, session);
      await this.assertNoOverlap(auth.employeeId, input, null, session);
      const [created] = await LogEntryModel.create(
        [{ ...storedFields(input), employeeId: auth.employeeId, teamId: auth.teamId }],
        { session },
      );
      if (!created) throw new Error('Entry was not created');
      return {
        id: created._id,
        dayMinutes: await dayMinutesOf(auth.employeeId, input.date, session),
      };
    });
    return this.saved(auth, id, dayMinutes);
  }

  /** EMP15: replaces an own entry on the day it was logged, re-running every check (EMP17). */
  async replaceOwn(auth: AuthContext, id: string, input: EntryData): Promise<SavedEntry> {
    const { dayMinutes } = await withTransaction(async (session) => {
      const entry = await LogEntryModel.findOne({ _id: id, employeeId: auth.employeeId }).session(
        session,
      );
      if (!entry) throw Errors.notFound();
      this.assertEditable(entry);
      this.assertDateAllowed(input.date);
      await assertReferencesOpen(input, entry, session);
      await this.assertNoOverlap(auth.employeeId, input, entry._id, session);
      entry.set(storedFields(input));
      await entry.save({ session });
      return { dayMinutes: await dayMinutesOf(auth.employeeId, input.date, session) };
    });
    return this.saved(auth, id, dayMinutes);
  }

  async deleteOwn(auth: AuthContext, id: string): Promise<void> {
    const entry = await LogEntryModel.findOne({ _id: id, employeeId: auth.employeeId })
      .select('createdAt')
      .lean();
    if (!entry) throw Errors.notFound();
    this.assertEditable(entry);
    await LogEntryModel.deleteOne({ _id: id, employeeId: auth.employeeId });
  }

  /** EMP14: projects and skills that appear in the caller's own entries. */
  async ownFilters(auth: AuthContext): Promise<EntryFiltersDto> {
    const own = { employeeId: auth.employeeId };
    const [projectIds, skillIds] = await Promise.all([
      LogEntryModel.distinct('projectId', { ...own, projectId: { $ne: null } }),
      LogEntryModel.distinct('skillId', { ...own, skillId: { $ne: null } }),
    ]);
    const [projects, skills] = await Promise.all([
      ProjectModel.find({ _id: { $in: projectIds } })
        .select('name')
        .sort({ name: 1 })
        .collation(LIST_COLLATION)
        .lean(),
      SkillModel.find({ _id: { $in: skillIds } })
        .select('name')
        .sort({ name: 1 })
        .collation(LIST_COLLATION)
        .lean(),
    ]);
    return { projects: projects.map(toEntityRef), skills: skills.map(toEntityRef) };
  }

  /**
   * EMP07, EMP08: projects open for entries from every team, the caller's own team first (D18),
   * and active skills (D14). Read live, so roster changes show at once (Section 6).
   */
  async entryOptions(auth: AuthContext): Promise<EntryOptionsDto> {
    const [projects, skills] = await Promise.all([
      ProjectModel.find({ status: { $in: [...OPEN_PROJECT_STATUSES] } })
        .select('name teamId')
        .populate<{ teamId: PopulatedTeam }>('teamId', 'name')
        .lean(),
      SkillModel.find({ status: 'active' })
        .select('name category')
        .sort({ category: 1, name: 1 })
        .collation(LIST_COLLATION)
        .lean(),
    ]);

    const projectOptions = projects
      .map((project) => ({
        id: project._id.toString(),
        name: project.name,
        team: { id: project.teamId._id.toString(), name: project.teamId.name },
        ownTeam: project.teamId._id.toString() === auth.teamId,
      }))
      .sort(
        (a, b) =>
          Number(b.ownTeam) - Number(a.ownTeam) ||
          byName(a.team.name, b.team.name) ||
          byName(a.name, b.name),
      );

    return {
      projects: projectOptions,
      skills: skills.map((skill) => ({ ...toEntityRef(skill), category: skill.category })),
    };
  }

  private async saved(
    auth: AuthContext,
    id: Types.ObjectId | string,
    dayMinutes: number,
  ): Promise<SavedEntry> {
    const entry = await LogEntryModel.findOne({ _id: id, employeeId: auth.employeeId })
      .populate<Pick<EntryWithRefs, 'projectId' | 'skillId'>>(ENTRY_REFERENCES)
      .lean();
    if (!entry) throw Errors.notFound();
    const dayTotalHours = minutesToHours(dayMinutes);
    const limit = ENTRY_POLICY.dailyHoursWarning;
    // D03: over the daily limit the entry is still saved, with a warning.
    const warnings: EntryWarning[] =
      dayMinutes > limit * 60
        ? [
            {
              code: 'DAILY_HOURS_OVER_LIMIT',
              message: `Your total for this day is now ${dayTotalHours.toFixed(2)} hours, more than ${limit}.`,
            },
          ]
        : [];
    return { entry: toLogEntryDto(entry, this.isEditable(entry)), dayTotalHours, warnings };
  }

  private today(): CalendarDate {
    return todayIn(this.companyTimezone, this.clock.now());
  }

  /** EMP15: editable only on the calendar day it was logged, in the company timezone (D05). */
  private isEditable(entry: { createdAt: Date }): boolean {
    return todayIn(this.companyTimezone, entry.createdAt) === this.today();
  }

  private assertEditable(entry: { createdAt: Date }): void {
    if (!this.isEditable(entry)) throw Errors.rule(ERROR_CODES.ENTRY_LOCKED, ENTRY_LOCKED_MESSAGE);
  }

  /** D04: today or up to the policy's number of days earlier; never in the future. */
  private assertDateAllowed(date: CalendarDate): void {
    const today = this.today();
    if (date > today) throw Errors.invalidField('date', "Entries can't be dated in the future.");
    if (date < addDays(today, -ENTRY_POLICY.maxDaysBack)) {
      throw Errors.invalidField(
        'date',
        `You can log entries up to ${ENTRY_POLICY.maxDaysBack} days back. Ask an Admin to add older ones.`,
      );
    }
  }

  /** D03: no two entries of one employee may share time on the same date. */
  private async assertNoOverlap(
    employeeId: string,
    input: EntryData,
    excludeId: Types.ObjectId | null,
    session: ClientSession,
  ): Promise<void> {
    // Serialises simultaneous saves for the same day, so both cannot pass the check.
    await lockKey(LOCK_KEYS.entryDay(employeeId, input.date), session);
    const clash = await LogEntryModel.findOne({
      employeeId,
      date: input.date,
      startTime: { $lt: input.endTime },
      endTime: { $gt: input.startTime },
      ...(excludeId && { _id: { $ne: excludeId } }),
    })
      .select('startTime endTime')
      .session(session)
      .lean();
    if (clash) {
      throw Errors.invalidField(
        'startTime',
        `Overlaps your ${clash.startTime}–${clash.endTime} entry.`,
      );
    }
  }
}

function storedFields(input: EntryData) {
  return {
    date: input.date,
    entryType: input.entryType,
    projectId: input.projectId,
    skillId: input.skillId,
    description: input.description,
    startTime: input.startTime,
    endTime: input.endTime,
    minutes: durationMinutes(input.startTime, input.endTime),
    status: input.status,
    notes: input.notes,
  };
}

/**
 * D14: new choices must be an open project or an active skill. An edit may keep the project or
 * skill the entry already had, even if it has closed since.
 */
async function assertReferencesOpen(
  input: EntryData,
  existing: Pick<LogEntry, 'projectId' | 'skillId'> | null,
  session: ClientSession,
): Promise<void> {
  if (input.projectId && input.projectId !== existing?.projectId?.toString()) {
    const project = await ProjectModel.findById(input.projectId)
      .select('status')
      .session(session)
      .lean();
    if (!project || !isProjectOpen(project.status)) {
      throw Errors.invalidField('projectId', 'Choose a project that is open for time entries');
    }
  }
  if (input.skillId && input.skillId !== existing?.skillId?.toString()) {
    const skill = await SkillModel.findById(input.skillId).select('status').session(session).lean();
    if (skill?.status !== 'active') throw Errors.invalidField('skillId', 'Choose an active skill');
  }
}

async function dayMinutesOf(
  employeeId: string,
  date: CalendarDate,
  session: ClientSession,
): Promise<number> {
  const [total] = await LogEntryModel.aggregate<{ minutes: number }>([
    { $match: { employeeId: new Types.ObjectId(employeeId), date } },
    { $group: { _id: null, minutes: { $sum: '$minutes' } } },
  ]).session(session);
  return total?.minutes ?? 0;
}

function toEntityRef(record: { _id: Types.ObjectId; name: string }): EntityRef {
  return { id: record._id.toString(), name: record.name };
}
