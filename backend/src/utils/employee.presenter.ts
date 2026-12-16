import {
  permissionsFor,
  type CurrentUserDto,
  type EmployeeDto,
  type EntityRef,
} from '@matz/shared';
import type { Types } from 'mongoose';
import type { Employee } from '../models/employee.model.js';

/** A team reference after populate('teamId', 'name'). */
export interface PopulatedTeam {
  _id: Types.ObjectId;
  name: string;
}

export type EmployeeWithTeam = Omit<Employee, 'teamId'> & { teamId: PopulatedTeam | null };

export function toEntityRef(record: PopulatedTeam | null): EntityRef | null {
  return record ? { id: record._id.toString(), name: record.name } : null;
}

/** The API view of an employee. The password hash never leaves the server; only whether one exists. */
export function toEmployeeDto(employee: EmployeeWithTeam): EmployeeDto {
  return {
    id: employee._id.toString(),
    name: employee.name,
    email: employee.email,
    role: employee.role,
    status: employee.status,
    team: toEntityRef(employee.teamId),
    joinedAt: employee.joinedAt,
    invitationPending: !employee.passwordHash,
    employeeCode: employee.employeeCode ?? null,
    cnic: employee.cnic ?? null,
    phone: employee.phone ?? null,
    currentAddress: employee.currentAddress ?? null,
    permanentAddress: employee.permanentAddress ?? null,
    dateOfBirth: employee.dateOfBirth ?? null,
    createdAt: employee.createdAt.toISOString(),
    updatedAt: employee.updatedAt.toISOString(),
  };
}

export function toCurrentUserDto(employee: EmployeeWithTeam): CurrentUserDto {
  return {
    id: employee._id.toString(),
    name: employee.name,
    email: employee.email,
    role: employee.role,
    status: employee.status,
    team: toEntityRef(employee.teamId),
    permissions: permissionsFor(employee.role),
  };
}
