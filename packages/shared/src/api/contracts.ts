import type { AccountLinkPurpose } from '../domain/account.js';
import type { EmployeeStatus } from '../domain/employee.js';
import type { Permission } from '../domain/permissions.js';
import type { ProjectStatus } from '../domain/project.js';
import type { Role } from '../domain/roles.js';
import type { SkillStatus } from '../domain/skill.js';
import type { TeamStatus } from '../domain/team.js';
import type { CalendarDate } from '../lib/calendar-date.js';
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
