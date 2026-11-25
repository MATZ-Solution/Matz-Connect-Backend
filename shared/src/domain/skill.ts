/** DEC-032: the category of a skill an employee adds without choosing one. */
export const DEFAULT_SKILL_CATEGORY = 'General';

/** D14: Inactive skills are hidden from new entries but keep their history. */
export const SKILL_STATUSES = ['active', 'inactive'] as const;
export type SkillStatus = (typeof SKILL_STATUSES)[number];

export const SKILL_STATUS_LABELS: Readonly<Record<SkillStatus, string>> = {
  active: 'Active',
  inactive: 'Inactive',
};
