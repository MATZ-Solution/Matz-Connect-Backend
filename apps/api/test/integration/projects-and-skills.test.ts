import type { ListResponse, ProjectDto, SkillDto } from '@matz/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createProject, createSkill, createTeam } from '../support/factories.js';
import { api, signInAs, type SignedInEmployee } from '../support/http.js';
import { buildTestApp, useTestDatabase, type TestApp } from '../support/test-app.js';

useTestDatabase();

let t: TestApp;
let admin: SignedInEmployee;
beforeEach(async () => {
  t = buildTestApp();
  admin = await signInAs(t, 'admin');
});

describe('Manage Projects (ADM10)', () => {
  const addProject = (body: object) =>
    request(t.app).post(api('/projects')).set(admin.headers).send(body);

  it('adds a project to a team; it starts Active', async () => {
    const team = await createTeam({ name: 'MERN Stack' });

    const response = await addProject({ name: 'Daily Log', teamId: team.id });

    expect(response.status).toBe(201);
    expect((response.body as { data: ProjectDto }).data).toMatchObject({
      name: 'Daily Log',
      status: 'active',
      team: { id: team.id, name: 'MERN Stack' },
    });
  });

  it('allows the same project name in different teams but not twice in one team (DR01)', async () => {
    const mern = await createTeam();
    const research = await createTeam();
    await createProject(mern, { name: 'Website' });

    expect((await addProject({ name: 'Website', teamId: research.id })).status).toBe(201);
    const duplicate = await addProject({ name: 'WEBSITE', teamId: mern.id });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.errors).toEqual([{ field: 'name', message: 'Already in use' }]);
  });

  it.each([
    ['does not exist', () => Promise.resolve('64b7f0c2a1b2c3d4e5f60718')],
    ['is inactive', async () => (await createTeam({ status: 'inactive' })).id],
  ])('refuses a team that %s', async (_label, teamIdFor) => {
    const response = await addProject({ name: 'Website', teamId: await teamIdFor() });

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([{ field: 'teamId', message: 'Choose an active team' }]);
  });

  it("edits a project's name and moves it to another team", async () => {
    const project = await createProject(await createTeam(), { name: 'Old name' });
    const research = await createTeam({ name: 'Research' });

    const response = await request(t.app)
      .patch(api(`/projects/${project.id}`))
      .set(admin.headers)
      .send({ name: 'Daily Log v2', teamId: research.id });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      name: 'Daily Log v2',
      team: { id: research.id, name: 'Research' },
    });
  });

  it('changes a project status, keeping the project (soft delete, Section 6)', async () => {
    const project = await createProject(await createTeam());

    const response = await request(t.app)
      .patch(api(`/projects/${project.id}`))
      .set(admin.headers)
      .send({ status: 'completed' });

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('completed');
  });

  it('filters the list by team and status', async () => {
    const mern = await createTeam();
    const research = await createTeam();
    await createProject(mern, { name: 'Daily Log' });
    await createProject(mern, { name: 'Old Portal', status: 'dormant' });
    await createProject(research, { name: 'Survey' });

    const response = await request(t.app)
      .get(api('/projects'))
      .query({ teamId: mern.id, status: 'active' })
      .set(admin.headers);

    const names = (response.body as ListResponse<ProjectDto>).data.map((project) => project.name);
    expect(names).toEqual(['Daily Log']);
  });
});

describe('Manage Skills (ADM11)', () => {
  const addSkill = (body: object) =>
    request(t.app).post(api('/skills')).set(admin.headers).send(body);

  it('adds a skill with a category; it starts Active', async () => {
    const response = await addSkill({ name: 'React', category: 'MERN / Dev' });

    expect(response.status).toBe(201);
    expect((response.body as { data: SkillDto }).data).toMatchObject({
      name: 'React',
      category: 'MERN / Dev',
      status: 'active',
    });
  });

  it('refuses a duplicate skill name in different letter case (DR01)', async () => {
    await createSkill({ name: 'Prompt Engineering' });
    const response = await addSkill({ name: 'prompt engineering', category: 'AI / ML' });
    expect(response.status).toBe(409);
  });

  it("edits a skill's name and category", async () => {
    const skill = await createSkill({ name: 'React', category: 'Frontend' });

    const response = await request(t.app)
      .patch(api(`/skills/${skill.id}`))
      .set(admin.headers)
      .send({ name: 'React 19', category: 'MERN / Dev' });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ name: 'React 19', category: 'MERN / Dev' });
  });

  it('deactivates and reactivates a skill (D14)', async () => {
    const skill = await createSkill();
    const patch = (status: string) =>
      request(t.app)
        .patch(api(`/skills/${skill.id}`))
        .set(admin.headers)
        .send({ status });

    expect((await patch('inactive')).body.data.status).toBe('inactive');
    expect((await patch('active')).body.data.status).toBe('active');
  });

  it('filters the list by category and sorts by name', async () => {
    await createSkill({ name: 'Vector Databases', category: 'AI / ML' });
    await createSkill({ name: 'LLM Evaluation', category: 'AI / ML' });
    await createSkill({ name: 'React', category: 'MERN / Dev' });

    const response = await request(t.app)
      .get(api('/skills'))
      .query({ category: 'AI / ML', sort: 'name' })
      .set(admin.headers);

    const names = (response.body as ListResponse<SkillDto>).data.map((skill) => skill.name);
    expect(names).toEqual(['LLM Evaluation', 'Vector Databases']);
  });
});
