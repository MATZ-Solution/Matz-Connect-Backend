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

employeeSchema.index({ email: 1 }, { unique: true });
employeeSchema.index({ teamId: 1, status: 1 });
employeeSchema.index({ role: 1, status: 1 });

export const EmployeeModel = model<Employee>('Employee', employeeSchema);
export type EmployeeDocument = HydratedDocument<Employee>;
