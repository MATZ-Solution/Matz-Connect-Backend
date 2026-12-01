import mongoose, { type ClientSession } from 'mongoose';

/**
 * Runs work in a MongoDB transaction: every write succeeds or none does (for example a change
 * and its audit record). Transient conflicts are retried automatically.
 * Requires a replica set, which MongoDB Atlas and the local setup in the developer guide provide.
 */
export function withTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  return mongoose.connection.transaction(work);
}
