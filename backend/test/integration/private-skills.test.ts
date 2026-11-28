import {
  todayIn,
  type EntryOptionsDto,
  type ListResponse,
  type SaveEntryResponse,
  type SkillDto,
  type SkillOptionDto,
} from '@matz/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { SkillModel } from '../../src/models/skill.model.js';
import { createEntry, createSkill } from '../support/factories.js';
import { api, signInAs, type SignedInEmployee } from '../support/http.js';
import { buildTestApp, useTestDatabase, type TestApp } from '../support/test-app.js';

useTestDatabase();

let t: TestApp;
let ali: SignedInEmployee;
let sara: SignedInEmployee;
let admin: SignedInEmployee;
let today: string;

beforeEach(async () => {
  t = buildTestApp();
  ali = await signInAs(t, 'employee');
  sara = await signInAs(t, 'employee');
  admin = await signInAs(t, 'admin', { team: null });
  today = todayIn('Asia/Karachi', t.clock.now());
});

const addSkill = (body: object, who: SignedInEmployee) =>
  request(t.app).post(api('/me/skills')).set(who.headers).send(body);

const optionsFor = async (who: SignedInEmployee) =>
  (
    (await request(t.app).get(api('/me/entry-options')).set(who.headers).expect(200)).body as {
      data: EntryOptionsDto;
    }
  ).data;

const learning = (skillId: string) => ({
  date: today,
  entryType: 'learning',
  skillId,
  description: 'Course module',
  startTime: '09:00',
  endTime: '10:00',
  status: 'in_progress',
});

const logEntry = (body: object, who: SignedInEmployee) =>
  request(t.app).post(api('/me/entries')).set(who.headers).send(body);

describe('an employee makes their own skills (DEC-032)', () => {
  it('creates a skill with just a name; it is Active and filed under General', async () => {
    const response = await addSkill({ name: 'Rust' }, ali);

    expect(response.status, JSON.stringify(response.body)).toBe(201);
    expect((response.body as { data: SkillOptionDto }).data).toMatchObject({
      name: 'Rust',
      category: 'General',
    });
    const stored = await SkillModel.findOne({ name: 'Rust' }).lean();
    expect(stored).toMatchObject({ status: 'active', ownerId: ali.employee._id });
  });

  it('lets two employees each have a skill of the same name, but not one employee twice', async () => {
    expect((await addSkill({ name: 'React' }, ali)).status).toBe(201);
    expect((await addSkill({ name: 'React' }, sara)).status).toBe(201);

    expect((await addSkill({ name: 'react' }, ali)).status).toBe(409);
  });

  it('requires a name', async () => {
    expect((await addSkill({ name: '  ' }, ali)).status).toBe(400);
  });

  it("offers an employee their own active skills and the company's, not other people's", async () => {
    await addSkill({ name: 'Rust' }, ali);
    await addSkill({ name: 'Go' }, sara);
    await SkillModel.create({
      name: 'Retired',
      category: 'General',
      status: 'inactive',
      ownerId: ali.employee._id,
    });
    await createSkill({ name: 'Company-wide' }); // no owner: a company skill

    const offered = async (who: SignedInEmployee) =>
      (await optionsFor(who)).skills.map((skill) => skill.name).sort();
    expect(await offered(ali)).toEqual(['Company-wide', 'Rust']);
    expect(await offered(sara)).toEqual(['Company-wide', 'Go']);
  });

  it('logs learning time against their own skill', async () => {
    const skill = (await addSkill({ name: 'Rust' }, ali)).body as { data: SkillOptionDto };

    const response = await logEntry(learning(skill.data.id), ali);

    expect(response.status, JSON.stringify(response.body)).toBe(201);
    expect((response.body as SaveEntryResponse).data.skill).toEqual({
      id: skill.data.id,
      name: 'Rust',
    });
  });

  it("refuses learning time against someone else's skill", async () => {
    const theirs = (await addSkill({ name: 'Go' }, sara)).body as { data: SkillOptionDto };

    expect((await logEntry(learning(theirs.data.id), ali)).status).toBe(400);
  });

  it("applies the same rule when an Admin corrects an employee's entry", async () => {
    const own = (await addSkill({ name: 'Rust' }, ali)).body as { data: SkillOptionDto };
    const theirs = (await addSkill({ name: 'Go' }, sara)).body as { data: SkillOptionDto };
    const entry = await createEntry(ali.employee, {
      date: today,
      entryType: 'learning',
      skillId: SkillModel.hydrate({ _id: own.data.id })._id,
      status: 'in_progress',
    });
    const url = api(`/employees/${ali.employee.id}/entries/${entry.id}`);
    const body = (skillId: string) => ({ ...learning(skillId), startTime: '09:00' });

    expect((await request(t.app).put(url).set(admin.headers).send(body(own.data.id))).status).toBe(
      200,
    );
    expect(
      (await request(t.app).put(url).set(admin.headers).send(body(theirs.data.id))).status,
    ).toBe(400);
  });
});

describe('who can see skills (DEC-032)', () => {
  it('lets the Admin list every skill with its owner, and no one else', async () => {
    await addSkill({ name: 'Rust' }, ali);
    await addSkill({ name: 'Go' }, sara);

    const listed = await request(t.app).get(api('/skills')).set(admin.headers).expect(200);
    const skills = (listed.body as ListResponse<SkillDto>).data;
    expect(skills.map((skill) => [skill.name, skill.owner?.name])).toEqual(
      expect.arrayContaining([
        ['Rust', ali.employee.name],
        ['Go', sara.employee.name],
      ]),
    );

    const lead = await signInAs(t, 'team_lead');
    expect((await request(t.app).get(api('/skills')).set(ali.headers)).status).toBe(403);
    expect((await request(t.app).get(api('/skills')).set(lead.headers)).status).toBe(403);
  });

  it('lets the Admin deactivate a skill, which hides it from its owner for new entries', async () => {
    const skill = (await addSkill({ name: 'Rust' }, ali)).body as { data: SkillOptionDto };

    await request(t.app)
      .patch(api(`/skills/${skill.data.id}`))
      .set(admin.headers)
      .send({ status: 'inactive' })
      .expect(200);

    expect((await optionsFor(ali)).skills).toEqual([]);
    expect((await logEntry(learning(skill.data.id), ali)).status).toBe(400);
  });
});

describe('a company skill the Admin adds (DEC-068)', () => {
  const addCompanySkill = (body: object, who: SignedInEmployee = admin) =>
    request(t.app).post(api('/skills')).set(who.headers).send(body);

  it('has no owner, and everyone is offered it and can log learning against it', async () => {
    const response = await addCompanySkill({ name: 'React', category: 'MERN / Dev' });

    expect(response.status, JSON.stringify(response.body)).toBe(201);
    const { data } = response.body as { data: SkillDto };
    expect(data).toMatchObject({ name: 'React', category: 'MERN / Dev', owner: null });
    for (const who of [ali, sara]) {
      expect((await optionsFor(who)).skills.map((skill) => skill.name)).toEqual(['React']);
      expect((await logEntry(learning(data.id), who)).status).toBe(201);
    }
  });

  it('can be added by the Admin only', async () => {
    const lead = await signInAs(t, 'team_lead');

    expect((await addCompanySkill({ name: 'React' }, ali)).status).toBe(403);
    expect((await addCompanySkill({ name: 'React' }, lead)).status).toBe(403);
  });

  it('cannot be added twice, in any letter case', async () => {
    expect((await addCompanySkill({ name: 'React' })).status).toBe(201);

    expect((await addCompanySkill({ name: 'react' })).status).toBe(409);
  });

  it('is not copied: an employee adding the same name is told to choose it instead', async () => {
    await addCompanySkill({ name: 'React' });

    const response = await addSkill({ name: 'react' }, ali);

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      errors: [{ field: 'name', message: 'The company already has this skill. Choose it.' }],
    });
  });

  it('is no longer offered once deactivated', async () => {
    const { data } = (await addCompanySkill({ name: 'React' })).body as { data: SkillDto };

    await request(t.app)
      .patch(api(`/skills/${data.id}`))
      .set(admin.headers)
      .send({ status: 'inactive' })
      .expect(200);

    expect((await optionsFor(ali)).skills).toEqual([]);
    expect((await logEntry(learning(data.id), ali)).status).toBe(400);
  });
});
