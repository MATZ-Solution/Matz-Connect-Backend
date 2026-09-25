import { beforeEach, describe, expect, it } from 'vitest';
import { EmployeeModel } from '../../src/modules/employees/employee.model.js';
import { createEmployee } from '../support/factories.js';
import { buildTestApp, useTestDatabase, type TestApp } from '../support/test-app.js';

useTestDatabase();

let t: TestApp;
beforeEach(() => {
  t = buildTestApp();
});

const settings = { name: 'Project Owner', email: 'Owner@MATZ.test' };

describe('first Admin setup (ADM15, D22)', () => {
  it('creates an active Admin from the deployment settings and emails an invitation', async () => {
    const result = await t.container.services.firstAdmin.ensure(settings);

    expect(result).toEqual({ outcome: 'created', emailSent: true });
    const admin = await EmployeeModel.findOne({ email: 'owner@matz.test' }).lean();
    expect(admin).toMatchObject({
      name: 'Project Owner',
      role: 'admin',
      status: 'active',
      teamId: null,
    });
    expect(t.mailer.lastTo('owner@matz.test')?.text).toContain('/welcome#token=');
  });

  it('does not create a second Admin when run again', async () => {
    await t.container.services.firstAdmin.ensure(settings);
    const secondRun = await t.container.services.firstAdmin.ensure({
      name: 'Someone Else',
      email: 'else@matz.test',
    });

    expect(secondRun.outcome).toBe('already_exists');
    expect(await EmployeeModel.countDocuments({ role: 'admin' })).toBe(1);
  });

  it('re-sends the invitation if the first Admin has not set a password yet', async () => {
    await t.container.services.firstAdmin.ensure(settings);

    const result = await t.container.services.firstAdmin.ensure(settings);

    expect(result).toEqual({ outcome: 'invitation_resent', emailSent: true });
    expect(t.mailer.sent.filter((message) => message.to === 'owner@matz.test')).toHaveLength(2);
  });

  it('does nothing once any Admin can sign in', async () => {
    await createEmployee({ role: 'admin', email: 'owner@matz.test' });
    expect((await t.container.services.firstAdmin.ensure(settings)).outcome).toBe('already_exists');
    expect(t.mailer.sent).toHaveLength(0);
  });
});
