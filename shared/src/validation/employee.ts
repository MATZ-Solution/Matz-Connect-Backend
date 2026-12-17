import { z } from 'zod';
import { EMPLOYEE_STATUSES, INITIAL_EMPLOYEE_STATUSES } from '../domain/employee.js';
import { ROLES, roleRequiresTeam, type Role } from '../domain/roles.js';
import {
  NO_CHANGES_MESSAGE,
  calendarDateSchema,
  createListQuerySchema,
  emailSchema,
  hasAnyField,
  objectIdSchema,
  passwordSchema,
  personNameSchema,
} from './common.js';
import { addressSchema, cnicSchema, dateOfBirthSchema, phoneSchema } from './identity.js';

export const TEAM_REQUIRED_MESSAGE = 'Choose a team for this role';

/** D20: a team is required for the employee and team_lead roles. */
function checkTeamForRole(
  value: { role?: Role | undefined; teamId?: string | null | undefined },
  ctx: z.RefinementCtx,
): void {
  // On a partial update the server checks the merged record; here we can only
  // check when the request sets both fields.
  if (value.role === undefined || value.teamId === undefined) return;
  if (roleRequiresTeam(value.role) && value.teamId === null) {
    ctx.addIssue({ code: 'custom', path: ['teamId'], message: TEAM_REQUIRED_MESSAGE });
  }
}

const employeeFields = {
  name: personNameSchema,
  email: emailSchema,
  role: z.enum(ROLES),
  teamId: objectIdSchema.nullable(),
  joinedAt: calendarDateSchema,
};

/** DEC-088: optional everywhere; an empty box means not given. */
const dateOfBirth = z
  .string()
  .nullish()
  .transform((value) => value || undefined)
  .pipe(dateOfBirthSchema().optional());

/** DEC-082: who the person is and how to reach them. Required for everyone added from now on. */
const identityFields = {
  cnic: cnicSchema,
  phone: phoneSchema,
  currentAddress: addressSchema,
  permanentAddress: addressSchema,
  dateOfBirth,
};

/** On an edit an empty box means "not given": people added before DEC-082 may have none yet. */
function emptyMeansUnset<T extends z.ZodType<string, string>>(schema: T) {
  return z
    .string()
    .nullish()
    .transform((value) => value || undefined)
    .pipe(schema.optional());
}
const identityFieldsOnEdit = {
  cnic: emptyMeansUnset(cnicSchema),
  phone: emptyMeansUnset(phoneSchema),
  currentAddress: emptyMeansUnset(addressSchema),
  permanentAddress: emptyMeansUnset(addressSchema),
  dateOfBirth,
};

export const createEmployeeSchema = z
  .object({
    ...employeeFields,
    ...identityFields,
    status: z.enum(INITIAL_EMPLOYEE_STATUSES),
    // The server defaults a missing joined date to today in the company timezone.
    joinedAt: employeeFields.joinedAt.optional(),
  })
  .superRefine(checkTeamForRole);

export const updateEmployeeSchema = z
  .object({ ...employeeFields, status: z.enum(EMPLOYEE_STATUSES) })
  .partial()
  .extend(identityFieldsOnEdit)
  .refine(hasAnyField, NO_CHANGES_MESSAGE)
  .superRefine(checkTeamForRole);

/** DEC-082: an Admin sets a new password for someone, under the same rules as any new password. */
export const adminSetPasswordSchema = z.object({ password: passwordSchema });

export const EMPLOYEE_SORT_FIELDS = ['name', 'email', 'joinedAt', 'createdAt'] as const;

export const employeeListQuerySchema = createListQuerySchema(EMPLOYEE_SORT_FIELDS).extend({
  role: z.enum(ROLES).optional(),
  status: z.enum(EMPLOYEE_STATUSES).optional(),
  teamId: objectIdSchema.optional(),
});

export type CreateEmployeeInput = z.input<typeof createEmployeeSchema>;
export type CreateEmployeeData = z.output<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.input<typeof updateEmployeeSchema>;
export type UpdateEmployeeData = z.output<typeof updateEmployeeSchema>;
export type EmployeeListQuery = z.output<typeof employeeListQuerySchema>;
export type AdminSetPasswordData = z.output<typeof adminSetPasswordSchema>;
