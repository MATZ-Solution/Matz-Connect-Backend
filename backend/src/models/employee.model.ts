import {
  EMPLOYEE_STATUSES,
  FIELD_LIMITS,
  ROLES,
  isValidCalendarDate,
  roleRequiresTeam,
  type CalendarDate,
  type EmployeeStatus,
  type Role,
} from '@matz/shared';
import { Schema, model, type HydratedDocument, type Types } from 'mongoose';
import { nextNumber } from './counter.model.js';

/** DEC-082: employee IDs read EMP01, EMP02 and so on; past 99 they simply grow (EMP100). */
export const EMPLOYEE_CODE_PREFIX = 'EMP';
export const formatEmployeeCode = (value: number) =>
  `${EMPLOYEE_CODE_PREFIX}${String(value).padStart(2, '0')}`;

export interface Employee {
  _id: Types.ObjectId;
  name: string;
  /** Login username; stored lower-case so uniqueness ignores letter case (D08). */
  email: string;
  /** bcrypt hash; null until the employee sets a password from their invitation (D06). */
  passwordHash: string | null;
  role: Role;
  /** Required for employee and team_lead; optional for admin (D20). */
  teamId: Types.ObjectId | null;
  status: EmployeeStatus;
  joinedAt: CalendarDate;
  /** DEC-082: given once, when the person is added, and never reused. */
  employeeCode: string | null;
  /** DEC-082: kept as 12345-1234567-1, 0300-1234567 and tidied text. Null for people added before. */
  cnic: string | null;
  phone: string | null;
  currentAddress: string | null;
  permanentAddress: string | null;
  dateOfBirth: CalendarDate | null;
  createdAt: Date;
  updatedAt: Date;
}

const employeeSchema = new Schema<Employee>(
  {
    name: { type: String, required: true, trim: true, maxlength: FIELD_LIMITS.nameMaxLength },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: FIELD_LIMITS.emailMaxLength,
    },
    passwordHash: { type: String, default: null, select: false },
    role: { type: String, enum: [...ROLES], required: true },
    teamId: {
      type: Schema.Types.ObjectId,
      ref: 'Team',
      default: null,
      required: [
        function (this: Employee) {
          return roleRequiresTeam(this.role);
        },
        'A team is required for this role',
      ],
    },
    status: { type: String, enum: [...EMPLOYEE_STATUSES], required: true },
    joinedAt: {
      type: String,
      required: true,
      validate: { validator: isValidCalendarDate, message: 'Must be a YYYY-MM-DD date' },
    },
  },
  { timestamps: true, collection: 'employees' },
);

employeeSchema.add({
  employeeCode: { type: String, default: null },
  cnic: { type: String, default: null },
  phone: { type: String, default: null },
  currentAddress: { type: String, default: null, maxlength: 300 },
  permanentAddress: { type: String, default: null, maxlength: 300 },
  dateOfBirth: { type: String, default: null },
});

// However a person is added (the Admin screen, the first-Admin set-up, demo data), they get the
// next ID, inside the same transaction when there is one.
employeeSchema.pre('validate', async function () {
  if (this.isNew && !this.employeeCode) {
    this.employeeCode = formatEmployeeCode(await nextNumber('employee', this.$session()));
  }
});

employeeSchema.index({ email: 1 }, { unique: true });
// One person per CNIC and per ID; people added before DEC-082 have no CNIC yet.
employeeSchema.index(
  { cnic: 1 },
  { unique: true, partialFilterExpression: { cnic: { $type: 'string' } } },
);
employeeSchema.index(
  { employeeCode: 1 },
  { unique: true, partialFilterExpression: { employeeCode: { $type: 'string' } } },
);
employeeSchema.index({ teamId: 1, status: 1 });
employeeSchema.index({ role: 1, status: 1 });

export const EmployeeModel = model<Employee>('Employee', employeeSchema);
export type EmployeeDocument = HydratedDocument<Employee>;
