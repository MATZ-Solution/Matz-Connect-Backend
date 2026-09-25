import type {
  AccountLinkResultDto,
  CreateEmployeeInput,
  CreateEmployeeResponse,
  EmployeeDto,
  ItemResponse,
  UpdateEmployeeInput,
} from '@matz/shared';
import { useMutation } from '@tanstack/react-query';
import { apiRequest } from '../../../core/api/client';
import { createResource } from '../resource';

export const employeeResource = createResource<
  EmployeeDto,
  CreateEmployeeInput,
  UpdateEmployeeInput,
  CreateEmployeeResponse
>({
  name: 'employees',
  // Team member counts change when employees join, move or are deactivated.
  alsoInvalidates: ['teams'],
});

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
