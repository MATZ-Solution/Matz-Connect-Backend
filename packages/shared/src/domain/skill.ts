/** D14: Inactive skills are hidden from new entries but keep their history. */
export const SKILL_STATUSES = ['active', 'inactive'] as const;
export type SkillStatus = (typeof SKILL_STATUSES)[number];

export const SKILL_STATUS_LABELS: Readonly<Record<SkillStatus, string>> = {
  active: 'Active',
  inactive: 'Inactive',
};
