/** Tells an app what went wrong. A reporter that breaks must not break the app too. */
export const report = (
  { onError }: { onError?: (error: unknown) => void },
  error: unknown,
) => {
  try {
    onError?.(error);
  } catch {
    // There is nobody left to tell.
  }
};
