export {};

declare global {
  namespace Express {
    interface Request {
      fields?: Record<string, string>;
      files?: Record<string, unknown>;
    }
  }
}
