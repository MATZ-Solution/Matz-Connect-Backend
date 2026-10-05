import type { Logger } from 'pino';
import type { AppConfig } from './config/env.js';
import { detachedBackground, type BackgroundRunner } from './core/background.js';
import { requirePermission } from './core/http/authorize.js';
import type { RouteDefinition, RouteGuards } from './core/http/route.js';
import { PasswordHasher } from './core/security/password-hasher.js';
import { systemClock, type Clock } from './core/time/clock.js';
import { auditRoutes } from './modules/audit/audit.routes.js';
import { AuditService } from './modules/audit/audit.service.js';
import { AccessTokenService } from './modules/auth/access-token.service.js';
import { AccountLinkService } from './modules/auth/account-link.service.js';
import { AuthController } from './modules/auth/auth.controller.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { AuthService } from './modules/auth/auth.service.js';
import { createAuthenticate } from './modules/auth/authenticate.js';
import { LoginThrottle } from './modules/auth/login-throttle.js';
import { createAuthRateLimiter } from './modules/auth/rate-limit.js';
import { SessionService } from './modules/auth/session.service.js';
import { EmployeesController } from './modules/employees/employees.controller.js';
import { employeeRoutes } from './modules/employees/employees.routes.js';
import { EmployeesService } from './modules/employees/employees.service.js';
import { EntriesController } from './modules/entries/entries.controller.js';
import { entryRoutes } from './modules/entries/entries.routes.js';
import { EntriesService } from './modules/entries/entries.service.js';
import { createMailer } from './modules/mail/create-mailer.js';
import type { Mailer } from './modules/mail/mailer.js';
import { ProjectsController } from './modules/projects/projects.controller.js';
import { projectRoutes } from './modules/projects/projects.routes.js';
import { ProjectsService } from './modules/projects/projects.service.js';
import { ProfileController } from './modules/profile/profile.controller.js';
import { profileRoutes } from './modules/profile/profile.routes.js';
import { ProfileService } from './modules/profile/profile.service.js';
import { ReportsController } from './modules/reports/reports.controller.js';
import { reportRoutes } from './modules/reports/reports.routes.js';
import { ReportsService } from './modules/reports/reports.service.js';
import { FirstAdminService } from './modules/setup/first-admin.service.js';
import { SkillsController } from './modules/skills/skills.controller.js';
import { skillRoutes } from './modules/skills/skills.routes.js';
import { SkillsService } from './modules/skills/skills.service.js';
import { systemRoutes } from './modules/system/system.routes.js';
import { TeamsController } from './modules/teams/teams.controller.js';
import { teamRoutes } from './modules/teams/teams.routes.js';
import { TeamsService } from './modules/teams/teams.service.js';

export interface ContainerDependencies {
  config: AppConfig;
  logger: Logger;
  /** Overridable for tests. */
  clock?: Clock;
  mailer?: Mailer;
  /** Runs work after the reply; a serverless host supplies one that keeps it alive. */
  background?: BackgroundRunner;
}

export interface Container {
  config: AppConfig;
  logger: Logger;
  services: {
    auth: AuthService;
    employees: EmployeesService;
    entries: EntriesService;
    reports: ReportsService;
    audit: AuditService;
    teams: TeamsService;
    projects: ProjectsService;
    skills: SkillsService;
    firstAdmin: FirstAdminService;
  };
  /** Every API route, mounted by the app and exercised by the access-control tests. */
  routes: readonly RouteDefinition[];
  guards: RouteGuards;
}

/** Composition root: the one place where concrete classes are chosen and wired together. */
export function createContainer(deps: ContainerDependencies): Container {
  const { config, logger } = deps;
  const clock = deps.clock ?? systemClock;
  const mailer = deps.mailer ?? createMailer(config.mail, logger);

  const accountLinks = new AccountLinkService(
    {
      appOrigin: config.app.origin,
      companyName: config.app.companyName,
      inviteLinkTtlMs: config.auth.inviteLinkTtlMs,
      resetLinkTtlMs: config.auth.resetLinkTtlMs,
    },
    clock,
    mailer,
    logger,
  );
  const sessions = new SessionService(config.auth, clock, logger);

  const auth = new AuthService({
    passwordHasher: new PasswordHasher(config.auth.bcryptCost),
    accessTokens: new AccessTokenService(
      { secret: config.auth.accessTokenSecret, ttlMs: config.auth.accessTokenTtlMs },
      clock,
    ),
    sessions,
    loginThrottle: new LoginThrottle(config.auth.lockout, clock),
    accountLinks,
    background: deps.background ?? detachedBackground,
    logger,
  });
  const teams = new TeamsService();
  const projects = new ProjectsService(teams);
  const skills = new SkillsService();
  const audit = new AuditService(config.app.companyTimezone);
  const employees = new EmployeesService({
    teams,
    accountLinks,
    sessions,
    audit,
    clock,
    companyTimezone: config.app.companyTimezone,
  });
  const entries = new EntriesService(clock, config.app.companyTimezone, audit);
  const reports = new ReportsService(clock, config.app.companyTimezone);
  const profiles = new ProfileService(clock, config.app.companyTimezone);
  const firstAdmin = new FirstAdminService(accountLinks, clock, config.app.companyTimezone);

  const routes = [
    ...systemRoutes({ companyTimezone: config.app.companyTimezone }),
    ...authRoutes(
      new AuthController(auth, {
        secure: config.auth.cookieSecure,
        maxAgeMs: config.auth.refreshTokenTtlMs,
      }),
      createAuthRateLimiter(config.auth.rateLimit),
    ),
    ...entryRoutes(new EntriesController(entries)),
    ...employeeRoutes(new EmployeesController(employees)),
    ...teamRoutes(new TeamsController(teams)),
    ...projectRoutes(new ProjectsController(projects)),
    ...skillRoutes(new SkillsController(skills)),
    ...reportRoutes(new ReportsController(reports)),
    ...profileRoutes(new ProfileController(profiles)),
    ...auditRoutes(audit),
  ];

  return {
    config,
    logger,
    services: { auth, employees, entries, reports, audit, teams, projects, skills, firstAdmin },
    routes,
    guards: { authenticate: createAuthenticate(auth), authorize: requirePermission },
  };
}
