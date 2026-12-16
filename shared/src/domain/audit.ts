/** D11: the changes recorded in the audit log. */
export const AUDIT_ACTIONS = {
  EMPLOYEE_ROLE_CHANGED: 'employee.role_changed',
  EMPLOYEE_TEAM_CHANGED: 'employee.team_changed',
  EMPLOYEE_DEACTIVATED: 'employee.deactivated',
  EMPLOYEE_REACTIVATED: 'employee.reactivated',
  EMPLOYEE_PASSWORD_RESET_SENT: 'employee.password_reset_sent',
  EMPLOYEE_INVITATION_RESENT: 'employee.invitation_resent',
  EMPLOYEE_PASSWORD_SET: 'employee.password_set',
  ENTRY_CORRECTED: 'entry.corrected',
  ENTRY_DELETED: 'entry.deleted',
} as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];

export const AUDIT_ACTION_VALUES = Object.values(AUDIT_ACTIONS) as [AuditAction, ...AuditAction[]];

export const AUDIT_ACTION_LABELS: Readonly<Record<AuditAction, string>> = {
  'employee.role_changed': 'Role changed',
  'employee.team_changed': 'Team changed',
  'employee.deactivated': 'Employee deactivated',
  'employee.reactivated': 'Employee reactivated',
  'employee.password_reset_sent': 'Password reset sent',
  'employee.invitation_resent': 'Invitation re-sent',
  'employee.password_set': 'Password set by Admin',
  'entry.corrected': 'Entry corrected',
  'entry.deleted': 'Entry deleted',
};

export const AUDIT_TARGET_TYPES = ['employee', 'entry'] as const;
export type AuditTargetType = (typeof AUDIT_TARGET_TYPES)[number];
