import { permissionsFor } from '@matz/shared';
import { describe, expect, it } from 'vitest';
import { visibleNavigation } from './navigation';

const labels = (role: Parameters<typeof permissionsFor>[0]) =>
  visibleNavigation(permissionsFor(role)).map((section) => ({
    title: section.title,
    items: section.items.map((item) => item.label),
  }));

describe('visibleNavigation (Section 4, UI01)', () => {
  it('shows an employee only their own area (Section 4)', () => {
    expect(labels('employee')).toEqual([
      { title: undefined, items: ['Today', 'New entry', 'My history', 'My profile'] },
    ]);
  });

  it('adds the Team area for a Team Lead, and nothing from the Admin area', () => {
    expect(labels('team_lead')).toEqual([
      { title: undefined, items: ['Today', 'New entry', 'My history', 'My profile'] },
      { title: 'Team', items: ['Team dashboard', 'Team members'] },
    ]);
  });

  it('gives an Admin every area: their own logging, the Team area and the Admin area', () => {
    expect(labels('admin')).toEqual([
      { title: undefined, items: ['Today', 'New entry', 'My history', 'My profile'] },
      { title: 'Team', items: ['Team dashboard', 'Team members'] },
      {
        title: 'Admin',
        items: [
          'Company dashboard',
          'Employees',
          'Teams',
          'Projects',
          'Skills',
          'Reports & export',
          'Audit log',
        ],
      },
    ]);
  });
});
