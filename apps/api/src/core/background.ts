/**
 * Hands over work the reply need not wait for, such as the "forgot password" email, which is not
 * awaited so the response time does not reveal whether an address is registered. The runner's
 * promise settles once the reply may be sent: at once if the work can safely carry on without it,
 * otherwise when the work is done. The work itself must handle its own errors.
 */
export type BackgroundRunner = (task: Promise<unknown>) => Promise<void>;

/** For an ordinary long-lived server, which keeps running after it replies. */
export const detachedBackground: BackgroundRunner = (task) => {
  void task;
  return Promise.resolve();
};
