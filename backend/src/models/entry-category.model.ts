import { FIELD_LIMITS } from '@matz/shared';
import { Schema, model, type HydratedDocument, type Types } from 'mongoose';

/** DEC-040: a category the Admin made for their own entries. Removed ones stay for history. */
export interface EntryCategory {
  _id: Types.ObjectId;
  name: string;
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const entryCategorySchema = new Schema<EntryCategory>(
  {
    name: { type: String, required: true, trim: true, maxlength: FIELD_LIMITS.nameMaxLength },
    status: { type: String, enum: ['active', 'inactive'], required: true, default: 'active' },
  },
  { timestamps: true, collection: 'entry_categories' },
);

// Names are unique ignoring letter case, as team and skill names are.
entryCategorySchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

export const EntryCategoryModel = model<EntryCategory>('EntryCategory', entryCategorySchema);
export type EntryCategoryDocument = HydratedDocument<EntryCategory>;
