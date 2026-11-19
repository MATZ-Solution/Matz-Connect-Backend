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

  it('takes no times and no status for Leave/Off, and fills the working day', () => {
    const entry = entrySchema.parse({ ...base, entryType: 'leave_off' });

    expect(entry).toMatchObject({ startTime: '09:00', endTime: '17:00', status: 'completed' });
  });

  it("keeps Bench's times but needs no status, and stores completed", () => {
    const bench = entrySchema.parse({
      ...base,
      entryType: 'bench',
      startTime: '14:00',
      endTime: '16:30',
    });

    expect(bench).toMatchObject({ startTime: '14:00', endTime: '16:30', status: 'completed' });
    expect(fieldsWithErrors(entrySchema.safeParse({ ...base, entryType: 'bench' }))).toEqual([
      'startTime',
      'endTime',
    ]);
  });

  it('replaces any times or status sent for Leave/Off', () => {
    const entry = entrySchema.parse({
      ...base,
      entryType: 'leave_off',
      startTime: '13:00',
      endTime: '13:10',
      status: 'blocked',
    });

    expect(entry).toMatchObject({ startTime: '09:00', endTime: '17:00', status: 'completed' });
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
