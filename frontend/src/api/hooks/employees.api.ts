import type {
  AccountLinkResultDto,
  CreateEmployeeInput,
  CreateEmployeeResponse,
  EmployeeDto,
  ItemResponse,
  UpdateEmployeeInput,
} from '@matz/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiRequest } from '../client';
import { createResource } from '../../pages/admin/resource';

export const employeeResource = createResource<
  EmployeeDto,
  CreateEmployeeInput,
  UpdateEmployeeInput,
  CreateEmployeeResponse
>({
  name: 'employees',
  // Team member counts and lists change when employees join, move or are deactivated, and
  // role, team and status changes are recorded in the audit log (D11).
  alsoInvalidates: ['teams', 'team-members', 'audit-log'],
});

/** One employee, e.g. for the header of their entry history (ADM04). */
export function useEmployee(id: string) {
  return useQuery({
    queryKey: [...employeeResource.keys.all, 'item', id],
    queryFn: async () =>
      (await apiRequest<ItemResponse<EmployeeDto>>('GET', `/employees/${id}`)).data,
  });
}

/** ADM08: reset link, or a new invitation for someone who never set a password. */
export function useSendPasswordLink() {
  const invalidate = employeeResource.useInvalidate();
  return useMutation({
    mutationFn: async (employeeId: string) =>
      (
        await apiRequest<ItemResponse<AccountLinkResultDto>>(
          'POST',
          `/employees/${employeeId}/password-link`,
        )
      ).data,
    onSuccess: invalidate,
  });
}

/** DEC-082: the Admin sets someone's password directly; they are signed out everywhere. */
export function useSetEmployeePassword() {
  const invalidate = employeeResource.useInvalidate();
  return useMutation({
    mutationFn: ({ employeeId, password }: { employeeId: string; password: string }) =>
      apiRequest<void>('PUT', `/employees/${employeeId}/password`, { body: { password } }),
    onSuccess: invalidate,
  });
}
