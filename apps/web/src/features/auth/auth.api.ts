import type { ItemResponse, SetPasswordInput } from '@matz/shared';
import { apiRequest } from '../../core/api/client';

export async function requestPasswordReset(email: string): Promise<string> {
  const { data } = await apiRequest<ItemResponse<{ message: string }>>(
    'POST',
    '/auth/password/forgot',
    {
      body: { email },
      auth: false,
    },
  );
  return data.message;
}

export function setPassword(input: SetPasswordInput): Promise<void> {
  return apiRequest<void>('POST', '/auth/password/set', { body: input, auth: false });
}
