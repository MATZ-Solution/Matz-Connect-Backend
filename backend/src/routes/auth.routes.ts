import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  setPasswordSchema,
} from '@matz/shared';
import type { RequestHandler } from 'express';
import { defineRoute, type RouteDefinition } from '../utils/route.js';
import type { AuthController } from '../controllers/auth.controller.js';

export function authRoutes(
  controller: AuthController,
  rateLimiter: RequestHandler,
): RouteDefinition[] {
  const limited = [rateLimiter];
  return [
    defineRoute({
      method: 'post',
      path: '/auth/login',
      access: 'public',
      middleware: limited,
      schemas: { body: loginSchema },
      handle: ({ body, req, res }) => controller.login(body, req, res),
    }),
    defineRoute({
      method: 'post',
      path: '/auth/refresh',
      access: 'public',
      middleware: limited,
      handle: ({ req, res }) => controller.refresh(req, res),
    }),
    defineRoute({
      method: 'post',
      path: '/auth/logout',
      access: 'public',
      handle: ({ req, res }) => controller.logout(req, res),
    }),
    defineRoute({
      method: 'get',
      path: '/auth/me',
      access: 'authenticated',
      handle: ({ auth, res }) => controller.me(auth, res),
    }),
    defineRoute({
      method: 'post',
      path: '/auth/password/forgot',
      access: 'public',
      middleware: limited,
      schemas: { body: forgotPasswordSchema },
      handle: ({ body, res }) => controller.forgotPassword(body, res),
    }),
    defineRoute({
      method: 'post',
      path: '/auth/password/set',
      access: 'public',
      middleware: limited,
      schemas: { body: setPasswordSchema },
      handle: ({ body, res }) => controller.setPassword(body, res),
    }),
    defineRoute({
      method: 'post',
      path: '/me/password',
      access: 'authenticated',
      middleware: limited,
      schemas: { body: changePasswordSchema },
      handle: ({ auth, body, res }) => controller.changePassword(auth, body, res),
    }),
  ];
}
