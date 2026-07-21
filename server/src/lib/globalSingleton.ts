// Reuses an instance across dev hot-reloads by caching it on globalThis (keyed by name),
// instead of creating a fresh one — and a fresh underlying connection — on every reload.
export function globalSingleton<T>(name: string, create: () => T): T {
  const store = globalThis as Record<string, unknown>;
  const instance = (store[name] as T | undefined) ?? create();

  if (process.env.NODE_ENV !== "production") store[name] = instance;

  return instance;
}
