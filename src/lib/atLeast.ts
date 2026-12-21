/** Resolves with the promise's value, but never sooner than `ms` after the call. */
export async function atLeast<T>(promise: Promise<T>, ms: number): Promise<T> {
  const [value] = await Promise.all([
    promise,
    new Promise((resolve) => setTimeout(resolve, ms)),
  ]);
  return value;
}
