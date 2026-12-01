import { NotificationsController } from './controllers/notifications.controller.js';
import { notificationRoutes } from './routes/notifications.routes.js';
import { NotificationsService } from './services/notifications.service.js';
import { PhoneAlertsController } from './controllers/phone-alerts.controller.js';
import { phoneAlertRoutes } from './routes/phone-alerts.routes.js';
import { PhoneAlertsService } from './services/phone-alerts.service.js';
import type { PushGateway } from './services/push/push-gateway.js';
import { WebPushGateway } from './services/push/web-push-gateway.js';
import type { Logger } from 'pino';
import type { AppConfig } from './config/env.js';
import { detachedBackground, type BackgroundRunner } from './utils/background.js';
import { requirePermission } from './middleware/authorize.js';
import type { RouteDefinition, RouteGuards } from './utils/route.js';
import { PasswordHasher } from './utils/password-hasher.js';
import { systemClock, type Clock } from './utils/clock.js';
import { auditRoutes } from './routes/audit.routes.js';
import { AuditService } from './services/audit.service.js';
import { AccessTokenService } from './services/access-token.service.js';
import { AccountLinkService } from './services/account-link.service.js';
import { AuthController } from './controllers/auth.controller.js';
import { authRoutes } from './routes/auth.routes.js';
import { AuthService } from './services/auth.service.js';
import { createAuthenticate } from './middleware/authenticate.js';
import { LoginThrottle } from './services/login-throttle.js';
import { createAuthRateLimiter } from './middleware/rate-limit.js';
import { SessionService } from './services/session.service.js';
import { EmployeesController } from './controllers/employees.controller.js';
import { employeeRoutes } from './routes/employees.routes.js';
import { EmployeesService } from './services/employees.service.js';
import { EntriesController } from './controllers/entries.controller.js';
import { entryRoutes } from './routes/entries.routes.js';
import { EntriesService } from './services/entries.service.js';
import { createMailer } from './services/mail/create-mailer.js';
import type { Mailer } from './services/mail/mailer.js';
import { ProjectsController } from './controllers/projects.controller.js';
import { projectRoutes } from './routes/projects.routes.js';
import { ProjectsService } from './services/projects.service.js';
import { ProfileController } from './controllers/profile.controller.js';
import { profileRoutes } from './routes/profile.routes.js';
import { ProfileService } from './services/profile.service.js';
import { ReportsController } from './controllers/reports.controller.js';
import { reportRoutes } from './routes/reports.routes.js';
import { ReportsService } from './services/reports.service.js';
import { FirstAdminService } from './services/first-admin.service.js';
import { SkillsController } from './controllers/skills.controller.js';
import { skillRoutes } from './routes/skills.routes.js';
import { SkillsService } from './services/skills.service.js';
import { systemRoutes } from './routes/system.routes.js';
import { EntryCategoriesController } from './controllers/entry-categories.controller.js';
import { entryCategoryRoutes } from './routes/entry-categories.routes.js';
import { EntryCategoriesService } from './services/entry-categories.service.js';
import { TeamsController } from './controllers/teams.controller.js';
import { teamRoutes } from './routes/teams.routes.js';
import { TeamsService } from './services/teams.service.js';

export interface ContainerDependencies {
  config: AppConfig;
  logger: Logger;
  /** Overridable for tests. */
  clock?: Clock;
  mailer?: Mailer;
  /** Runs work after the reply; a serverless host supplies one that keeps it alive. */
  background?: BackgroundRunner;
  /** Overridable for tests; by default made from the server's push keys, if it has any. */
  pushGateway?: PushGateway | null;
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
  const entryCategories = new EntryCategoriesService();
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
  const background = deps.background ?? detachedBackground;
  const pushGateway =
    deps.pushGateway === undefined
      ? config.push
        ? new WebPushGateway(config.push)
        : null
      : deps.pushGateway;
  const phoneAlerts = new PhoneAlertsService(
    pushGateway,
    clock,
    config.app.companyTimezone,
    logger,
  );
  const entries = new EntriesService(
    clock,
    config.app.companyTimezone,
    audit,
    phoneAlerts,
    background,
  );
  const reports = new ReportsService(clock, config.app.companyTimezone);
  const profiles = new ProfileService(clock, config.app.companyTimezone);
  const notifications = new NotificationsService(clock, config.app.companyTimezone);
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
    ...entryCategoryRoutes(new EntryCategoriesController(entryCategories)),
    ...projectRoutes(new ProjectsController(projects)),
    ...skillRoutes(new SkillsController(skills)),
    ...reportRoutes(new ReportsController(reports)),
    ...profileRoutes(new ProfileController(profiles)),
    ...auditRoutes(audit),
    ...notificationRoutes(new NotificationsController(notifications)),
    ...phoneAlertRoutes(new PhoneAlertsController(phoneAlerts)),
  ];

  return {
    config,
    logger,
    services: { auth, employees, entries, reports, audit, teams, projects, skills, firstAdmin },
    routes,
    guards: { authenticate: createAuthenticate(auth), authorize: requirePermission },
  };
}
