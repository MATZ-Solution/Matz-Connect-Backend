import type { CreateEntryCategoryData, EntityRef } from '@matz/shared';
import { mapDuplicateKey } from '../database/errors.js';
import { LIST_COLLATION } from '../database/pagination.js';
import { EntryCategoryModel } from '../models/entry-category.model.js';
import { Errors } from '../utils/errors.js';

/**
 * The Admin's own entry categories (DEC-040). Removing one only hides it from new entries: past
 * entries keep it, as removed projects and skills do (D14).
 */
export class EntryCategoriesService {
  /** Adding a removed name brings that category back, with its history. */
  async create(input: CreateEntryCategoryData): Promise<EntityRef> {
    const removed = await EntryCategoryModel.findOne({ name: input.name, status: 'inactive' })
      .collation(LIST_COLLATION)
      .exec();
    if (removed) {
      removed.set({ name: input.name, status: 'active' });
      await removed.save();
      return { id: removed.id, name: removed.name };
    }
    const created = await mapDuplicateKey(EntryCategoryModel.create(input), 'name');
    return { id: created.id, name: created.name };
  }

  async remove(id: string): Promise<void> {
    const category = await EntryCategoryModel.findOneAndUpdate(
      { _id: id, status: 'active' },
      { status: 'inactive' },
    ).lean();
    if (!category) throw Errors.notFound();
  }
}
