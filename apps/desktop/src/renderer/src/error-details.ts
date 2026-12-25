export type ErrorDetails = {
  name: string;
  message: string;
  stack?: string;
};

/** Normalizes any thrown value into a small, log-safe object. */
export function errorDetails(error: unknown): ErrorDetails {
  try {
    if (error instanceof Error) {
      return {
        name: error.name,
        message: error.message,
        ...(error.stack !== undefined ? { stack: error.stack } : {}),
      };
    }
    return { name: 'Error', message: String(error) };
  } catch {
    return { name: 'Error', message: '[unprintable error]' };
  }
}
