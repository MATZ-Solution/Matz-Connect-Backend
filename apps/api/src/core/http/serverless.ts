import { STATUS_CODES, type IncomingMessage, type ServerResponse } from 'node:http';
import { ERROR_CODES, type ProblemDetails } from '@matz/shared';

/** What Node's HTTP server, Express and a Vercel Function all call for each request. */
export type NodeHandler = (req: IncomingMessage, res: ServerResponse) => void;

const START_FAILED_STATUS = 503;
const RETRY_AFTER_SECONDS = '5';

function respondUnavailable(res: ServerResponse): void {
  if (res.headersSent) {
    res.end();
    return;
  }
  // The cause (a missing setting, an unreachable database) goes to the log, never to the caller.
  const problem: ProblemDetails = {
    type: 'urn:matz-daily-log:problem:service-unavailable',
    title: STATUS_CODES[START_FAILED_STATUS] ?? 'Service Unavailable',
    status: START_FAILED_STATUS,
    code: ERROR_CODES.INTERNAL_ERROR,
    detail: 'The service could not start. Try again in a few seconds.',
  };
  res.statusCode = START_FAILED_STATUS;
  res.setHeader('Content-Type', 'application/problem+json');
  res.setHeader('Retry-After', RETRY_AFTER_SECONDS);
  res.end(JSON.stringify(problem));
}

/**
 * A request handler for a serverless platform, where there is no start-up step to await: the app
 * (settings, database connection, routes) is built by the first request an instance receives and
 * then reused by every later one, so a warm instance pays nothing. Requests that arrive while it
 * starts share the one start. A failed start is not remembered, so the next request tries again
 * (the database may have been unreachable for a moment) rather than the instance staying broken.
 */
export function createServerlessHandler(
  createApp: () => Promise<NodeHandler>,
  onStartFailure: (error: unknown) => void,
): NodeHandler {
  let starting: Promise<NodeHandler> | undefined;

  return (req, res) => {
    starting ??= createApp().catch((error: unknown) => {
      starting = undefined;
      throw error;
    });
    starting.then(
      (app) => app(req, res),
      (error: unknown) => {
        onStartFailure(error);
        respondUnavailable(res);
      },
    );
  };
}

/**
 * Vercel adds a lazy `req.body` that reads and parses the request stream the first time anything
 * touches it. Express's JSON parser touches it immediately (`req.body = req.body || {}`) and then
 * reads the stream itself, which by then has been emptied. Assigning first replaces the lazy
 * property without running it, so the stream is left for the parser. Harmless anywhere else.
 */
export function leaveBodyToExpress(handler: NodeHandler): NodeHandler {
  return (req, res) => {
    (req as IncomingMessage & { body?: unknown }).body = undefined;
    handler(req, res);
  };
}
