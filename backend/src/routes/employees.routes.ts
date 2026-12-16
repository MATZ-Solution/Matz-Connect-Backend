import {
  PERMISSIONS,
  adminSetPasswordSchema,
  createEmployeeSchema,
  employeeListQuerySchema,
  idParamsSchema,
  updateEmployeeSchema,
} from '@matz/shared';
import { defineRoute, type RouteDefinition } from '../utils/route.js';
import type { EmployeesController } from '../controllers/employees.controller.js';

export function employeeRoutes(controller: EmployeesController): RouteDefinition[] {
  const access = PERMISSIONS.EMPLOYEES_MANAGE;
  return [
    defineRoute({
      method: 'get',
      path: '/employees',
      access,
      schemas: { query: employeeListQuerySchema },
      handle: ({ query, res }) => controller.list(query, res),
    }),
    defineRoute({
      method: 'post',
      path: '/employees',
      access,
      schemas: { body: createEmployeeSchema },
      handle: ({ body, res }) => controller.create(body, res),
    }),
    defineRoute({
      method: 'get',
      path: '/employees/:id',
      access,
      schemas: { params: idParamsSchema },
      handle: ({ params, res }) => controller.get(params.id, res),
    }),
    defineRoute({
      method: 'patch',
      path: '/employees/:id',
      access,
      schemas: { params: idParamsSchema, body: updateEmployeeSchema },
      handle: ({ auth, params, body, res }) => controller.update(auth, params.id, body, res),
    }),
    defineRoute({
      method: 'post',
      path: '/employees/:id/password-link',
      access,
      schemas: { params: idParamsSchema },
      handle: ({ auth, params, res }) => controller.sendPasswordLink(auth, params.id, res),
    }),
    // DEC-082: the Admin sets a new password directly.
    defineRoute({
      method: 'put',
      path: '/employees/:id/password',
      access,
      schemas: { params: idParamsSchema, body: adminSetPasswordSchema },
      handle: ({ auth, params, body, res }) => controller.setPassword(auth, params.id, body, res),
    }),
  ];
}
