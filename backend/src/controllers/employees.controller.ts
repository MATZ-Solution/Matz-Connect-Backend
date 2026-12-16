import type {
  AdminSetPasswordData,
  CreateEmployeeData,
  CreateEmployeeResponse,
  EmployeeListQuery,
  UpdateEmployeeData,
} from '@matz/shared';
import type { Response } from 'express';
import type { AuthContext } from '../utils/auth-context.js';
import { sendData, sendNoContent, sendPage } from '../utils/respond.js';
import type { EmployeesService } from '../services/employees.service.js';

export class EmployeesController {
  constructor(private readonly employees: EmployeesService) {}

  async list(query: EmployeeListQuery, res: Response): Promise<void> {
    sendPage(res, await this.employees.list(query));
  }

  async get(id: string, res: Response): Promise<void> {
    sendData(res, await this.employees.get(id));
  }

  async create(input: CreateEmployeeData, res: Response): Promise<void> {
    const { employee, invitation } = await this.employees.create(input);
    res.status(201).json({ data: employee, meta: { invitation } } satisfies CreateEmployeeResponse);
  }

  async update(
    actor: AuthContext,
    id: string,
    changes: UpdateEmployeeData,
    res: Response,
  ): Promise<void> {
    sendData(res, await this.employees.update(actor, id, changes));
  }

  async sendPasswordLink(actor: AuthContext, id: string, res: Response): Promise<void> {
    sendData(res, await this.employees.sendPasswordLink(actor, id));
  }

  async setPassword(
    actor: AuthContext,
    id: string,
    input: AdminSetPasswordData,
    res: Response,
  ): Promise<void> {
    await this.employees.setPassword(actor, id, input);
    sendNoContent(res);
  }
}
