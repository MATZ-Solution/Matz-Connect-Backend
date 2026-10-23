import { Schema, model, type ClientSession } from 'mongoose';

interface Lock {
  _id: string;
  version: number;
}

const lockSchema = new Schema<Lock>(
  { _id: { type: String, required: true }, version: { type: Number, default: 0 } },
  { collection: 'locks', versionKey: false },
);

const LockModel = model<Lock>('Lock', lockSchema);

export const LOCK_KEYS = {
  admins: 'admins',
  team: (teamId: string) => `team:${teamId}`,
  /** One employee's entries on one date: serialises the D03 overlap check. */
  entryDay: (employeeId: string, date: string) => `entries:${employeeId}:${date}`,
} as const;

/**
 * Serialises transactions that check a rule spanning several documents (the D21 safety rules).
 * Snapshot isolation alone would let two transactions both pass a check such as "another Admin
 * remains" and then both write ("write skew"). Transactions that lock the same key write the
 * same document, so MongoDB makes one retry, and the retry sees the other's committed change.
 * Call this before reading the data the rule depends on.
 */
export async function lockKey(key: string, session: ClientSession): Promise<void> {
  await LockModel.updateOne({ _id: key }, { $inc: { version: 1 } }, { upsert: true, session });
}
