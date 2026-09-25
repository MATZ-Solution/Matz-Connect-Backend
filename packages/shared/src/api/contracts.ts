import type { AccountLinkPurpose } from '../domain/account.js';
import type { EmployeeStatus } from '../domain/employee.js';
import type { EntryStatus, EntryType } from '../domain/entry.js';
import type { Permission } from '../domain/permissions.js';
import type { ProjectStatus } from '../domain/project.js';
import type { Role } from '../domain/roles.js';
import type { SkillStatus } from '../domain/skill.js';
import type { TeamStatus } from '../domain/team.js';
import type { CalendarDate } from '../lib/calendar-date.js';
import type { ClockTime } from '../lib/clock-time.js';
import type { ErrorCode } from './error-codes.js';

/** SI03: the web app talks to the server only through this versioned JSON API. */
export const API_BASE_PATH = '/api/v1';

/** An ISO 8601 timestamp in UTC, for example "2026-09-25T09:30:00.000Z" (DR04). */
export type Timestamp = string;

export interface EntityRef {
  id: string;
  name: string;
}

interface Timestamps {
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface EmployeeDto extends Timestamps {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: EmployeeStatus;
  team: EntityRef | null;
  joinedAt: CalendarDate;
  /** True until the employee sets a password from their invitation link. */
  invitationPending: boolean;
}

export interface TeamDto extends Timestamps {
  id: string;
  name: string;
  status: TeamStatus;
  /** Members who are not deactivated. */
  memberCount: number;
}

export interface ProjectDto extends Timestamps {
  id: string;
  name: string;
  status: ProjectStatus;
  team: EntityRef;
}

export interface SkillDto extends Timestamps {
  id: string;
  name: string;
  category: string;
  status: SkillStatus;
}

export interface LogEntryDto extends Timestamps {
  id: string;
  date: CalendarDate;
  entryType: EntryType;
  project: EntityRef | null;
  skill: EntityRef | null;
  description: string;
  startTime: ClockTime;
  endTime: ClockTime;
  /** Computed by the server from start and end time (DR03). */
  minutes: number;
  /** minutes / 60, rounded to two decimals (UI09). */
  hours: number;
  status: EntryStatus;
  notes: string | null;
  /** True while the owner may still edit or delete it: the day it was logged (EMP15). */
  editable: boolean;
}

export interface EntryWarning {
  code: 'DAILY_HOURS_OVER_LIMIT';
  message: string;
}

export interface SaveEntryResponse {
  data: LogEntryDto;
  /** Saving succeeded; warnings (D03's 12-hour check) are advisory. */
  meta: { dayTotalHours: number; warnings: EntryWarning[] };
}

export interface ProjectOptionDto extends EntityRef {
  team: EntityRef;
  /** Projects of the employee's own team are listed first (D18). */
  ownTeam: boolean;
}

export interface SkillOptionDto extends EntityRef {
  category: string;
}

/** The choices for New Log Entry, read live (Section 6, D14). */
export interface EntryOptionsDto {
  projects: ProjectOptionDto[];
  skills: SkillOptionDto[];
}

/** Projects and skills that appear in the user's own entries, for My History filters (EMP14). */
export interface EntryFiltersDto {
  projects: EntityRef[];
  skills: EntityRef[];
}

export interface CurrentUserDto {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: EmployeeStatus;
  team: EntityRef | null;
  permissions: Permission[];
}

export interface AuthSessionDto {
  accessToken: string;
  /** Seconds until the access token expires. */
  expiresIn: number;
  user: CurrentUserDto;
}

export interface AppSettingsDto {
  /** IANA timezone used for "today", entry dates and the edit window (D05). */
  companyTimezone: string;
}

export interface AccountLinkResultDto {
  purpose: AccountLinkPurpose;
  /** False when the email could not be sent (ERR11); the Admin can send a new link. */
  emailSent: boolean;
}

export interface PageMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface ItemResponse<T> {
  data: T;
}

export interface ListResponse<T> {
  data: T[];
  meta: PageMeta;
}

export interface CreateEmployeeResponse {
  data: EmployeeDto;
  meta: { invitation: AccountLinkResultDto };
}

export interface FieldError {
  field: string;
  message: string;
}

/** RFC 9457 problem details, extended with a stable code and field errors (CI03). */
export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  code: ErrorCode;
  errors?: FieldError[];
  /** Quote this when reporting an unexpected error (ERR12). */
  referenceId?: string;
}
