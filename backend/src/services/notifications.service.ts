import type { NewEntriesDto, NewEntriesQuery } from '@matz/shared';
import type { Types } from 'mongoose';
import { EmployeeModel } from '../models/employee.model.js';
import { LogEntryModel, type LogEntry } from '../models/log-entry.model.js';
import type { AuthContext } from '../utils/auth-context.js';
import type { Clock } from '../utils/clock.js';
import { resolveTeamScope } from '../utils/team-scope.js';

/** A tab that slept all night is told about the last hour, not everything since. */
const LOOK_BACK_LIMIT_MS = 60 * 60_000;
const MAX_ENTRIES = 20;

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
  constructor(private readonly clock: Clock) {}

  /**
   * DEC-069: what employees and Team Leads have logged since `after`, oldest first. The Admin
   * hears of everyone; a Team Lead of their own team only (Section 8); nobody of their own.
   */
  async newEntries(auth: AuthContext, query: NewEntriesQuery): Promise<NewEntriesDto> {
    const teamId = resolveTeamScope(auth, undefined);
    const now = this.clock.now();
    const checkedAt = now.toISOString();
    if (!query.after) return { entries: [], checkedAt };

    const since = new Date(Math.max(Date.parse(query.after), now.getTime() - LOOK_BACK_LIMIT_MS));
    const admins = await EmployeeModel.distinct('_id', { role: 'admin' });
    const newest = await LogEntryModel.find({
      createdAt: { $gt: since },
      employeeId: { $nin: [...admins, auth.employeeId] },
      ...(teamId && { teamId }),
    })
      .sort({ createdAt: -1 })
      .limit(MAX_ENTRIES)
      .select('employeeId entryType projectId skillId description createdAt')
      .populate<Pick<NoticeRow, 'employeeId'>>('employeeId', 'name')
      .populate<Pick<NoticeRow, 'projectId'>>('projectId', 'name')
      .populate<Pick<NoticeRow, 'skillId'>>('skillId', 'name')
      .lean<NoticeRow[]>();

    return {
      checkedAt,
      entries: newest.reverse().map((entry) => ({
        id: entry._id.toString(),
        employee: { id: entry.employeeId._id.toString(), name: entry.employeeId.name },
        entryType: entry.entryType,
        subject: entry.projectId?.name ?? entry.skillId?.name ?? null,
        description: entry.description,
        createdAt: entry.createdAt.toISOString(),
      })),
    };
  }
}
