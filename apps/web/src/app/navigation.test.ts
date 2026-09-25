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

  it('adds the Admin section with the roster screens for an Admin', () => {
    expect(labels('admin')).toContainEqual({
      title: 'Admin',
      items: ['Employees', 'Teams', 'Projects', 'Skills'],
    });
  });

  it('never shows a section whose items are all hidden', () => {
    expect(labels('team_lead').map((section) => section.title)).not.toContain('Admin');
  });
});
