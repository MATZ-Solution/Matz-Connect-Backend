import type {
  CreateEmployeeData,
  CreateEmployeeResponse,
  EmployeeListQuery,
  UpdateEmployeeData,
} from '@matz/shared';
import type { Response } from 'express';
import type { AuthContext } from '../../core/auth-context.js';
import { sendData, sendPage } from '../../core/http/respond.js';
import type { EmployeesService } from './employees.service.js';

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
}
