import type { Permission } from '@matz/shared';
import type { Request, RequestHandler, Response, Router } from 'express';
import type { z } from 'zod';
import type { AuthContext } from './auth-context.js';
import { parseRequest, type RequestSchemas } from '../middleware/validation.js';

export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

/**
 * Who may call a route. Every route must declare one, so access is never implicit (ADM14).
 * A permission implies a signed-in caller whose role holds it.
 */
export type RouteAccess = 'public' | 'authenticated' | Permission;

type Parsed<
  TSchemas extends RequestSchemas,
  TPart extends keyof RequestSchemas,
> = TSchemas[TPart] extends z.ZodType ? z.output<TSchemas[TPart]> : Record<string, never>;

export interface RouteInput<TAccess extends RouteAccess, TSchemas extends RequestSchemas> {
  params: Parsed<TSchemas, 'params'>;
  query: Parsed<TSchemas, 'query'>;
  body: Parsed<TSchemas, 'body'>;
  auth: TAccess extends 'public' ? AuthContext | undefined : AuthContext;
  req: Request;
  res: Response;
}

export interface RouteDefinition<
  TAccess extends RouteAccess = RouteAccess,
  TSchemas extends RequestSchemas = RequestSchemas,
> {
  readonly method: HttpMethod;
  /** Path below the API base path, for example "/employees/:id". */
  readonly path: string;
  readonly access: TAccess;
  readonly schemas?: TSchemas;
  /** Runs before authentication, for example a rate limiter. */
  readonly middleware?: readonly RequestHandler[];
  handle(input: RouteInput<TAccess, TSchemas>): Promise<void> | void;
}

/** Declares a route with its inputs typed from its schemas. */
export function defineRoute<
  const TAccess extends RouteAccess,
  TSchemas extends RequestSchemas = object,
>(route: RouteDefinition<TAccess, TSchemas>): RouteDefinition {
  // Widened to the general type so routes can share one registry; mountRoutes re-validates input.
  return route;
}

export interface RouteGuards {
  authenticate: RequestHandler;
  authorize(permission: Permission): RequestHandler;
}

function accessHandlers(access: RouteAccess, guards: RouteGuards): RequestHandler[] {
  if (access === 'public') return [];
  if (access === 'authenticated') return [guards.authenticate];
  return [guards.authenticate, guards.authorize(access)];
}

/** Mounts routes in order: route middleware, then authentication and authorisation, then validation. */
export function mountRoutes(
  router: Router,
  routes: readonly RouteDefinition[],
  guards: RouteGuards,
): void {
  for (const route of routes) {
    router[route.method](
      route.path,
      ...(route.middleware ?? []),
      ...accessHandlers(route.access, guards),
      async (req: Request, res: Response) => {
        const input = parseRequest(req, route.schemas ?? {});
        await route.handle({ ...input, auth: req.auth, req, res } as RouteInput<
          RouteAccess,
          RequestSchemas
        >);
      },
    );
  }
}
