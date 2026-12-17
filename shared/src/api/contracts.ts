import type { AccountLinkPurpose } from '../domain/account.js';
import type { AuditAction, AuditTargetType } from '../domain/audit.js';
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
  /** DEC-082: the readable ID, such as EMP01, given in the order people were added. */
  employeeCode: string | null;
  cnic: string | null;
  phone: string | null;
  currentAddress: string | null;
  permanentAddress: string | null;
  /** DEC-082: optional, YYYY-MM-DD. */
  dateOfBirth: CalendarDate | null;
}

/** DEC-086: a person's own record, which they may read but only an Admin may change. */
export interface PersonalDetailsDto {
  employeeCode: string | null;
  cnic: string | null;
  phone: string | null;
  currentAddress: string | null;
  permanentAddress: string | null;
  dateOfBirth: CalendarDate | null;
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
  /** DEC-032: who made the skill; null for a skill from before skills were personal. */
  owner: EntityRef | null;
}

export interface LogEntryDto extends Timestamps {
  id: string;
  date: CalendarDate;
  entryType: EntryType;
  project: EntityRef | null;
  skill: EntityRef | null;
  /** DEC-031: the team an Admin talked with; null for every other entry. */
  withTeam: EntityRef | null;
  /** DEC-040: the Admin's own category of an Other entry; null otherwise. */
  category: EntityRef | null;
  description: string;
  startTime: ClockTime;
  endTime: ClockTime;
  /** Computed by the server from start and end time (DR03). */
  minutes: number;
  /** minutes / 60, rounded to two decimals (UI09). */
  hours: number;
  /** DEC-083: whole days of Leave/Off; null for every other entry. */
  days: number | null;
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
  /** Whether the project is the employee's own team's; they are offered no others (DEC-028). */
  ownTeam: boolean;
}

export interface SkillOptionDto extends EntityRef {
  category: string;
}

/** The choices for New Log Entry, read live (Section 6, D14). */
export interface EntryOptionsDto {
  projects: ProjectOptionDto[];
  skills: SkillOptionDto[];
  /** DEC-031: the teams an Admin may talk with; empty for everyone else. */
  teams: EntityRef[];
  /** DEC-040: the Admin's own categories, by name; empty for everyone else. */
  categories: EntityRef[];
}

/** Projects and skills that appear in the user's own entries, for My History filters (EMP14). */
export interface EntryFiltersDto {
  projects: EntityRef[];
  skills: EntityRef[];
}

export interface DateRangeDto {
  from: CalendarDate;
  to: CalendarDate;
}

/** The dashboard figure that stands as of now; the others come from the chosen range (DEC-045). */
export interface DashboardTilesDto {
  /** Projects with status Active, Starting or Reviving (D14). */
  activeProjects: number;
}

/** Employee Hours Summary row (Section 7, D17). */
export interface EmployeeHoursRow {
  employee: EntityRef;
  /** Worked hours: every type except Leave/Off. */
  workedHours: number;
  hoursByType: Record<EntryType, number>;
  /** Learning hours as a share of worked hours, from 0 to 1. */
  learningShare: number;
}

/** Project Hours Summary row (Section 7). */
export interface ProjectHoursRow {
  project: EntityRef;
  team: EntityRef;
  hours: number;
  entries: number;
}

/** Employee Learning Summary row (Section 7, D02). */
export interface EmployeeLearningRow {
  employee: EntityRef;
  learningHours: number;
  sessions: number;
  /** Skills this employee completed within the range (D02). */
  completedSkills: number;
  /** Average hours it took to complete those skills; null when none were completed. */
  averageHoursPerCompletedSkill: number | null;
}

/** Skill Summary row (Section 7, D02): the same measures company-wide per skill. */
export interface SkillSummaryRow {
  skill: EntityRef;
  category: string;
  learningHours: number;
  sessions: number;
  /** Employees who completed this skill within the range. */
  completions: number;
  /** Average of those employees' hours to complete it; null when nobody did. */
  averageHoursPerCompletedSkill: number | null;
}

export interface ReportsDto {
  employeeHours: EmployeeHoursRow[];
  projectHours: ProjectHoursRow[];
  learning: EmployeeLearningRow[];
  skills: SkillSummaryRow[];
}

/**
 * The figures for the chosen date range as a whole. The Today and single-date views lead with
 * them. Hours exclude Leave/Off (D17); `people` is how many different employees logged an entry.
 */
export interface DashboardSelectionDto {
  hours: number;
  entries: number;
  people: number;
}

export interface DashboardDto extends ReportsDto {
  /** The team shown, or null for the whole company. */
  team: EntityRef | null;
  range: DateRangeDto;
  tiles: DashboardTilesDto;
  selected: DashboardSelectionDto;
}

/** Who a profile is about (EMP18, TL06, ADM16). */
export interface ProfileEmployeeDto {
  id: string;
  name: string;
  /** Shown to the person and to Admins; a Team Lead sees a member's name, not their email (TL03). */
  email: string | null;
  role: Role;
  status: EmployeeStatus;
  team: EntityRef | null;
  joinedAt: CalendarDate;
}

/** The period's figures, each next to the person's own previous period, never another person's. */
export interface ProfileSummaryDto {
  workedHours: number;
  previousWorkedHours: number;
  learningHours: number;
  previousLearningHours: number;
  /** Learning as a share of worked hours, from 0 to 1. */
  learningShare: number;
  entries: number;
  /**
   * Monday to Friday days with at least one entry; a Leave/Off day counts, because it is accounted
   * for. Weekend work is in the hours but not here, so this never passes `weekdays`.
   */
  daysLogged: number;
  /** Monday to Friday days in the period so far: what `daysLogged` is set against. */
  weekdays: number;
  /** Worked hours per day on which any were worked; null when none were. */
  averageHoursPerWorkedDay: number | null;
  hoursByType: Record<EntryType, number>;
  /** Skills closed within the period (D02) and the average hours it took; null when none. */
  completedSkills: number;
  averageHoursPerCompletedSkill: number | null;
}

export interface ProfileWeekDto {
  /** The Monday the week starts on (D05). */
  weekStart: CalendarDate;
  hoursByType: Record<EntryType, number>;
}

export interface ProfileDayDto {
  date: CalendarDate;
  workedHours: number;
  leaveHours: number;
}

export interface ProfileProjectRow {
  project: EntityRef;
  team: EntityRef;
  hours: number;
  entries: number;
  lastWorked: CalendarDate;
}

/** A skill the person has logged learning time against, as of the end of the period (D02). */
export interface ProfileSkillRow {
  skill: EntityRef;
  category: string;
  hours: number;
  sessions: number;
  firstLogged: CalendarDate;
  lastLogged: CalendarDate;
  /** The date of the first Completed entry, which closes the skill; null while it is open. */
  completedOn: CalendarDate | null;
  /** Hours logged up to and including that entry; null while the skill is open. */
  hoursToComplete: number | null;
  completedInPeriod: boolean;
}

/**
 * One person's logged work and learning over a period (EMP18, TL06, ADM16). It is built only from
 * their entries: no score, no ranking and no comparison with other people.
 */
export interface ProfileDto {
  employee: ProfileEmployeeDto;
  range: DateRangeDto;
  /** The figures run to here: the end of the period, or today if that is earlier. */
  asOf: CalendarDate;
  /** The stretch of the same length just before the period, for comparing a person with themselves. */
  previousRange: DateRangeDto;
  /** The one team whose entries are shown, when the viewer may see only that team's (D01). */
  teamScope: EntityRef | null;
  summary: ProfileSummaryDto;
  weeks: ProfileWeekDto[];
  days: ProfileDayDto[];
  projects: ProfileProjectRow[];
  skills: ProfileSkillRow[];
}

/** Team Members (TL03). */
export interface TeamMemberDto {
  id: string;
  name: string;
  role: Role;
  status: EmployeeStatus;
}

/** Audit Log (ADM13). `before` and `after` hold only the fields that changed. */
export interface AuditRecordDto {
  id: string;
  action: AuditAction;
  actor: EntityRef;
  target: { type: AuditTargetType; id: string; label: string };
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  createdAt: Timestamp;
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

/** DEC-069: one new entry, with as much as a pop-up shows. */
export interface NewEntryNoticeDto {
  id: string;
  employee: EntityRef;
  entryType: EntryType;
  /** The project or skill it was logged against, if any. */
  subject: string | null;
  description: string;
  createdAt: Timestamp;
}

/** DEC-072: what has been logged today, for the bell. */
export interface TodayEntriesDto {
  /** The newest of the day, oldest first. */
  entries: NewEntryNoticeDto[];
  /** Everything logged today, which is more than `entries` once the day passes the list's limit. */
  total: number;
}

export interface NewEntriesDto {
  entries: NewEntryNoticeDto[];
  /** When the server looked: ask again from around here. */
  checkedAt: Timestamp;
}
