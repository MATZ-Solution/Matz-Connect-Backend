import { describe, expect, it } from 'vitest';
import { createProjectSchema, updateProjectSchema } from './project.js';
import { createOwnSkillSchema, updateSkillSchema } from './skill.js';
import { createTeamSchema, updateTeamSchema } from './team.js';

const TEAM_ID = '64b7f0c2a1b2c3d4e5f60718';

describe('team schemas (ADM09)', () => {
  it('trims the team name', () => {
    expect(createTeamSchema.parse({ name: '  AI & Innovation ' })).toEqual({
      name: 'AI & Innovation',
    });
  });

  it('refuses a blank name', () => {
    expect(createTeamSchema.safeParse({ name: '   ' }).success).toBe(false);
  });

  it('accepts a rename or a status change, but not an empty update', () => {
    expect(updateTeamSchema.parse({ status: 'inactive' })).toEqual({ status: 'inactive' });
    expect(updateTeamSchema.safeParse({}).success).toBe(false);
  });
});

describe('project schemas (ADM10)', () => {
  it('requires a team and defaults the status to Active', () => {
    expect(createProjectSchema.parse({ name: 'Daily Log', teamId: TEAM_ID })).toEqual({
      name: 'Daily Log',
      teamId: TEAM_ID,
      status: 'active',
    });
    expect(createProjectSchema.safeParse({ name: 'Daily Log' }).success).toBe(false);
  });

  it('accepts every Section 3 project status', () => {
    for (const status of ['active', 'dormant', 'starting', 'reviving', 'completed']) {
      expect(updateProjectSchema.safeParse({ status }).success).toBe(true);
    }
    expect(updateProjectSchema.safeParse({ status: 'archived' }).success).toBe(false);
  });
});

describe('skill schemas (ADM11, DEC-032)', () => {
  it('needs only a name from an employee: it is filed under General (DEC-032)', () => {
    expect(createOwnSkillSchema.parse({ name: ' Rust ' })).toEqual({
      name: 'Rust',
      category: 'General',
    });
    expect(createOwnSkillSchema.parse({ name: 'React', category: ' MERN / Dev ' })).toEqual({
      name: 'React',
      category: 'MERN / Dev',
    });
    expect(createOwnSkillSchema.safeParse({ name: '  ' }).success).toBe(false);
  });

  it('can deactivate a skill', () => {
    expect(updateSkillSchema.parse({ status: 'inactive' })).toEqual({ status: 'inactive' });
  });
});
