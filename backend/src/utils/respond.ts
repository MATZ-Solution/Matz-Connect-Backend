import type { ItemResponse, ListResponse } from '@matz/shared';
import type { Response } from 'express';
import type { Page } from '../database/pagination.js';

/** Response writers: every endpoint answers in the same envelope shapes (Section 14 API contract). */

export function sendData<T>(res: Response, data: T, status = 200): void {
  res.status(status).json({ data } satisfies ItemResponse<T>);
}

export function sendPage<T>(res: Response, page: Page<T>): void {
  res.json({ data: page.items, meta: page.meta } satisfies ListResponse<T>);
}

export function sendNoContent(res: Response): void {
  res.status(204).end();
}
