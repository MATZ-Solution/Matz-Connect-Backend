import { describe, expect, it } from 'vitest';
import { changePasswordSchema, entryListQuerySchema, entrySchema } from './entry.js';

const PROJECT_ID = '64b7f0c2a1b2c3d4e5f60718';
const SKILL_ID = '64b7f0c2a1b2c3d4e5f60719';

const projectWork = {
  date: '2026-09-25',
  entryType: 'project_work',
  projectId: PROJECT_ID,
  description: '  Built the entry form ',
  startTime: '09:00',
  endTime: '11:30',
  status: 'in_progress',
};

function fieldsWithErrors(result: { error?: { issues: { path: PropertyKey[] }[] } }) {
  return result.error?.issues.map((issue) => issue.path.join('.')) ?? [];
}

describe('entrySchema (EMP06, D15)', () => {
  it('accepts a complete Project Work entry and trims the description', () => {
    const entry = entrySchema.parse(projectWork);
    expect(entry).toMatchObject({ description: 'Built the entry form', projectId: PROJECT_ID });
  });

  it.each(['date', 'entryType', 'description', 'startTime', 'endTime', 'status'])(
    'requires %s',
    (field) => {
      const result = entrySchema.safeParse({ ...projectWork, [field]: undefined });
      expect(fieldsWithErrors(result)).toContain(field);
    },
  );

  it('treats notes as optional and stores blank notes as none', () => {
    expect(entrySchema.parse(projectWork).notes).toBeNull();
    expect(entrySchema.parse({ ...projectWork, notes: '   ' }).notes).toBeNull();
    expect(entrySchema.parse({ ...projectWork, notes: ' Paired with Ali ' }).notes).toBe(
      'Paired with Ali',
    );
  });

  it('requires a project for Project Work (EMP07)', () => {
    const result = entrySchema.safeParse({ ...projectWork, projectId: null });
    expect(fieldsWithErrors(result)).toEqual(['projectId']);
  });

  it('requires a skill for Learning/Upskilling (EMP08)', () => {
    const result = entrySchema.safeParse({
      ...projectWork,
      entryType: 'learning',
      projectId: null,
    });
    expect(fieldsWithErrors(result)).toEqual(['skillId']);
  });

  it('requires the team for Talked with a team (DEC-031)', () => {
    const talk = {
      ...projectWork,
      entryType: 'team_talk',
      projectId: null,
      status: undefined,
    };
    expect(fieldsWithErrors(entrySchema.safeParse(talk))).toEqual(['withTeamId']);
    const saved = entrySchema.parse({ ...talk, withTeamId: PROJECT_ID });
    expect(saved).toMatchObject({ withTeamId: PROJECT_ID, status: 'completed', projectId: null });
  });

  it('takes no status, project or team for Other, and sets Completed (DEC-031)', () => {
    const other = entrySchema.parse({
      ...projectWork,
      entryType: 'other',
      status: undefined,
      withTeamId: PROJECT_ID,
    });
    expect(other).toMatchObject({ status: 'completed', projectId: null, withTeamId: null });
  });

  it('drops a team on every type but Talked with a team', () => {
    const entry = entrySchema.parse({ ...projectWork, withTeamId: SKILL_ID });
    expect(entry.withTeamId).toBeNull();
  });

  it('drops a project or skill that the entry type does not use (Section 6)', () => {
    const meeting = entrySchema.parse({
      ...projectWork,
      entryType: 'meeting',
      projectId: PROJECT_ID,
      skillId: SKILL_ID,
    });
    expect(meeting).toMatchObject({ projectId: null, skillId: null });
  });

  it('refuses an end time that is not later than the start time (D03)', () => {
    for (const endTime of ['09:00', '08:00']) {
      const result = entrySchema.safeParse({ ...projectWork, endTime });
      expect(fieldsWithErrors(result)).toEqual(['endTime']);
    }
  });

  it('ignores an hours value sent by the browser (EMP09)', () => {
    expect(entrySchema.parse({ ...projectWork, hours: 99 })).not.toHaveProperty('hours');
  });

  it('refuses times that are not HH:mm', () => {
    expect(fieldsWithErrors(entrySchema.safeParse({ ...projectWork, startTime: '9am' }))).toContain(
      'startTime',
    );
  });
});

describe('entryListQuerySchema (EMP13, EMP14)', () => {
  it('sorts newest first by default and pages by 25', () => {
    expect(entryListQuerySchema.parse({})).toMatchObject({ page: 1, pageSize: 25 });
  });

  it('accepts a date range and refuses one that ends before it starts', () => {
    expect(entryListQuerySchema.safeParse({ from: '2026-09-01', to: '2026-09-30' }).success).toBe(
      true,
    );
    const backwards = entryListQuerySchema.safeParse({ from: '2026-09-30', to: '2026-09-01' });
    expect(fieldsWithErrors(backwards)).toEqual(['to']);
  });
});

describe('changePasswordSchema (EMP04)', () => {
  it('requires the current password and applies the policy to the new one (D08)', () => {
    const tooShort = changePasswordSchema.safeParse({ currentPassword: '', newPassword: 'short' });
    expect(fieldsWithErrors(tooShort).sort()).toEqual(['currentPassword', 'newPassword']);
  });
});

describe('what each entry type asks for (DEC-030)', () => {
  const base = { date: '2026-09-25', description: 'Day', startTime: '', endTime: '' };

  it.each(['leave_off', 'bench'])('keeps the times of %s but needs no status', (entryType) => {
    const entry = entrySchema.parse({ ...base, entryType, startTime: '14:00', endTime: '16:30' });

    expect(entry).toMatchObject({ startTime: '14:00', endTime: '16:30', status: 'completed' });
    expect(fieldsWithErrors(entrySchema.safeParse({ ...base, entryType }))).toEqual([
      'startTime',
      'endTime',
    ]);
  });

  it('replaces any status sent for Leave/Off', () => {
    const entry = entrySchema.parse({
      ...base,
      entryType: 'leave_off',
      startTime: '13:00',
      endTime: '14:00',
      status: 'blocked',
    });

    expect(entry).toMatchObject({ startTime: '13:00', endTime: '14:00', status: 'completed' });
  });

  it("keeps a meeting's times but needs no status, and stores completed", () => {
    const meeting = entrySchema.parse({
      ...base,
      entryType: 'meeting',
      startTime: '10:00',
      endTime: '11:00',
    });

    expect(meeting).toMatchObject({ startTime: '10:00', endTime: '11:00', status: 'completed' });
    expect(fieldsWithErrors(entrySchema.safeParse({ ...base, entryType: 'meeting' }))).toEqual([
      'startTime',
      'endTime',
    ]);
  });

  it.each(['project_work', 'learning', 'admin_documentation'])(
    'still needs a status for %s',
    (entryType) => {
      const result = entrySchema.safeParse({
        ...base,
        entryType,
        startTime: '09:00',
        endTime: '10:00',
        projectId: PROJECT_ID,
        skillId: SKILL_ID,
      });

      expect(fieldsWithErrors(result)).toEqual(['status']);
    },
  );
});
