import type { EntityRef, ListResponse, TeamDto } from '@matz/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createEmployee, createTeam } from '../support/factories.js';
import { api, signInAs, type SignedInEmployee } from '../support/http.js';
import { buildTestApp, useTestDatabase, type TestApp } from '../support/test-app.js';

useTestDatabase();

let t: TestApp;
let admin: SignedInEmployee;
beforeEach(async () => {
  t = buildTestApp();
  admin = await signInAs(t, 'admin');
});

const listTeams = (query: Record<string, string> = {}) =>
  request(t.app).get(api('/teams')).query(query).set(admin.headers);

describe('Manage Teams (ADM09)', () => {
  it('adds a team, which starts Active with no members', async () => {
    const response = await request(t.app)
      .post(api('/teams'))
      .set(admin.headers)
      .send({ name: '  AI & Innovation ' });

    expect(response.status).toBe(201);
    expect((response.body as { data: TeamDto }).data).toMatchObject({
      id: expect.any(String),
      name: 'AI & Innovation',
      status: 'active',
      memberCount: 0,
    });
  });

  it('refuses a second team with the same name in different letter case (DR01)', async () => {
    await createTeam({ name: 'Marketing' });

    const response = await request(t.app)
      .post(api('/teams'))
      .set(admin.headers)
      .send({ name: 'MARKETING' });

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({
      code: 'CONFLICT',
      errors: [{ field: 'name', message: 'Already in use' }],
    });
  });

  it('lists teams by name with a member count that leaves out deactivated members', async () => {
    const research = await createTeam({ name: 'Research' });
    await createTeam({ name: 'AI & Innovation' });
    await createEmployee({ team: research });
    await createEmployee({ team: research, status: 'onboarding' });
    await createEmployee({ team: research, status: 'deactivated' });

    const response = await listTeams({ sort: 'name' });

    expect(response.status).toBe(200);
    const body = response.body as ListResponse<TeamDto>;
    expect(body.data.map((team) => [team.name, team.memberCount])).toEqual([
      ['AI & Innovation', 0],
      ['Research', 2],
    ]);
    expect(body.meta).toEqual({ page: 1, pageSize: 25, totalItems: 2, totalPages: 1 });
  });

  it('pages through long lists (UI07)', async () => {
    for (let index = 1; index <= 3; index += 1) await createTeam({ name: `Team ${index}` });

    const body = (await listTeams({ sort: 'name', pageSize: '2', page: '2' }))
      .body as ListResponse<TeamDto>;

    expect(body.data.map((team) => team.name)).toEqual(['Team 3']);
    expect(body.meta).toEqual({ page: 2, pageSize: 2, totalItems: 3, totalPages: 2 });
  });

  it('searches by name and filters by status', async () => {
    await createTeam({ name: 'MERN Stack' });
    await createTeam({ name: 'Old Stack', status: 'inactive' });
    await createTeam({ name: 'Research' });

    const search = (await listTeams({ q: 'stack', status: 'active' }))
      .body as ListResponse<TeamDto>;

    expect(search.data.map((team) => team.name)).toEqual(['MERN Stack']);
  });

  it('treats search text literally, not as a regular expression', async () => {
    await createTeam({ name: 'Research' });
    const body = (await listTeams({ q: '.*' })).body as ListResponse<TeamDto>;
    expect(body.data).toHaveLength(0);
  });

  it('renames a team', async () => {
    const team = await createTeam({ name: 'Reserch' });

    const response = await request(t.app)
      .patch(api(`/teams/${team.id}`))
      .set(admin.headers)
      .send({ name: 'Research' });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ id: team.id, name: 'Research' });
  });

  it('will not deactivate a team that still has active members (D21, ERR10)', async () => {
    const team = await createTeam();
    await createEmployee({ team, status: 'onboarding' });

    const response = await request(t.app)
      .patch(api(`/teams/${team.id}`))
      .set(admin.headers)
      .send({ status: 'inactive' });

    expect(response.status).toBe(422);
    expect(response.body).toMatchObject({
      code: 'TEAM_HAS_ACTIVE_MEMBERS',
      detail: "Move this team's active members first.",
    });
  });

  it('deactivates a team whose members are all deactivated, and can reactivate it', async () => {
    const team = await createTeam();
    await createEmployee({ team, status: 'deactivated' });

    const deactivate = await request(t.app)
      .patch(api(`/teams/${team.id}`))
      .set(admin.headers)
      .send({ status: 'inactive' });
    const reactivate = await request(t.app)
      .patch(api(`/teams/${team.id}`))
      .set(admin.headers)
      .send({ status: 'active' });

    expect(deactivate.body.data.status).toBe('inactive');
    expect(reactivate.body.data.status).toBe('active');
  });

  it('answers 404 for a team that does not exist (ERR07)', async () => {
    const response = await request(t.app)
      .patch(api('/teams/64b7f0c2a1b2c3d4e5f60718'))
      .set(admin.headers)
      .send({ name: 'Anything' });

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      code: 'NOT_FOUND',
      detail: 'This item no longer exists.',
    });
  });

  it('offers only active teams as choices for forms', async () => {
    await createTeam({ name: 'Research' });
    await createTeam({ name: 'Old Team', status: 'inactive' });

    const response = await request(t.app).get(api('/teams/options')).set(admin.headers);

    expect(response.status).toBe(200);
    const options = (response.body as { data: EntityRef[] }).data.map((team) => team.name);
    expect(options).toContain('Research');
    expect(options).not.toContain('Old Team');
  });
});
