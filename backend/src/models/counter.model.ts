import { Schema, model, type ClientSession } from 'mongoose';
import { isDuplicateKeyError } from '../database/errors.js';

/** A running number per kind of record, such as the employee IDs of DEC-082. */
interface Counter {
  _id: string;
  value: number;
}

const counterSchema = new Schema<Counter>(
  { _id: { type: String, required: true }, value: { type: Number, required: true, default: 0 } },
  { collection: 'counters', versionKey: false },
);

export const CounterModel = model<Counter>('Counter', counterSchema);

/** The next number in the series, in one atomic step, so two at once never get the same one. */
export async function nextNumber(name: string, session?: ClientSession | null): Promise<number> {
  const step = () =>
    CounterModel.findOneAndUpdate(
      { _id: name },
      { $inc: { value: 1 } },
      { upsert: true, returnDocument: 'after', session: session ?? null },
    ).lean();
  let counter;
  try {
    counter = await step();
  } catch (error) {
    // Two first-ever numbers at once both try to create the counter; the loser simply moves it.
    if (!isDuplicateKeyError(error)) throw error;
    counter = await step();
  }
  if (!counter) throw new Error(`Counter ${name} did not move`);
  return counter.value;
}
