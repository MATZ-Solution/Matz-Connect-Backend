import {
  startOfDayInZone,
  todayIn,
  type NewEntriesDto,
  type NewEntriesQuery,
  type NewEntryNoticeDto,
  type TodayEntriesDto,
} from '@matz/shared';
import type { QueryFilter, Types } from 'mongoose';
import { EmployeeModel } from '../models/employee.model.js';
import { LogEntryModel, type LogEntry } from '../models/log-entry.model.js';
import type { AuthContext } from '../utils/auth-context.js';
import type { Clock } from '../utils/clock.js';
import { resolveTeamScope } from '../utils/team-scope.js';

/** A tab that slept all night is told about the last hour, not everything since. */
const LOOK_BACK_LIMIT_MS = 60 * 60_000;
const MAX_ENTRIES = 20;
/** The bell's list for the day; past this the oldest are left to the dashboards. */
const MAX_TODAY = 100;

interface Named {
  _id: Types.ObjectId;
  name: string;
}
type NoticeRow = Pick<LogEntry, '_id' | 'entryType' | 'description' | 'createdAt'> & {
  employeeId: Named;
  projectId: Named | null;
  skillId: Named | null;
};

export class NotificationsService {
  constructor(
    private readonly clock: Clock,
    private readonly companyTimezone: string,
  ) {}

  /** DEC-069: what has been logged since `after`, for the pop-ups. */
  async newEntries(auth: AuthContext, query: NewEntriesQuery): Promise<NewEntriesDto> {
    const now = this.clock.now();
    const checkedAt = now.toISOString();
    if (!query.after) return { entries: [], checkedAt };

    const since = new Date(Math.max(Date.parse(query.after), now.getTime() - LOOK_BACK_LIMIT_MS));
    return {
      checkedAt,
      entries: await this.loggedSince(await this.visibleSince(auth, since), MAX_ENTRIES),
    };
  }

  /** DEC-072: what has been logged since midnight, company time (D05), for the bell. */
  async today(auth: AuthContext): Promise<TodayEntriesDto> {
    const date = todayIn(this.companyTimezone, this.clock.now());
    const midnight = startOfDayInZone(date, this.companyTimezone);
    const filter = await this.visibleSince(auth, midnight);
    const [entries, total] = await Promise.all([
      this.loggedSince(filter, MAX_TODAY),
      LogEntryModel.countDocuments(filter),
    ]);
    return { entries, total };
  }

  /**
   * Which logs `auth` hears of, from `since` on. The Admin hears of everyone; a Team Lead of their
   * own team only (Section 8); nobody of their own.
   */
  private async visibleSince(auth: AuthContext, since: Date): Promise<QueryFilter<LogEntry>> {
    const teamId = resolveTeamScope(auth, undefined);
    const admins = await EmployeeModel.distinct('_id', { role: 'admin' });
    return {
      createdAt: { $gt: since },
      employeeId: { $nin: [...admins, auth.employeeId] },
      ...(teamId && { teamId }),
    };
  }

  /** The newest `limit` logs that match, oldest first. */
  private async loggedSince(
    filter: QueryFilter<LogEntry>,
    limit: number,
  ): Promise<NewEntryNoticeDto[]> {
    const newest = await LogEntryModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .select('employeeId entryType projectId skillId description createdAt')
      .populate<Pick<NoticeRow, 'employeeId'>>('employeeId', 'name')
      .populate<Pick<NoticeRow, 'projectId'>>('projectId', 'name')
      .populate<Pick<NoticeRow, 'skillId'>>('skillId', 'name')
      .lean<NoticeRow[]>();

    return newest.reverse().map((entry) => ({
      id: entry._id.toString(),
      employee: { id: entry.employeeId._id.toString(), name: entry.employeeId.name },
      entryType: entry.entryType,
      subject: entry.projectId?.name ?? entry.skillId?.name ?? null,
      description: entry.description,
      createdAt: entry.createdAt.toISOString(),
    }));
  }
}
