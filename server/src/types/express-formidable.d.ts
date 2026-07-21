declare module "express-formidable" {
  import type { RequestHandler } from "express";

  interface FormidableMiddlewareOptions {
    encoding?: string;
    uploadDir?: string;
    multiples?: boolean;
  }

  function formidableMiddleware(options?: FormidableMiddlewareOptions): RequestHandler;

  export = formidableMiddleware;
}
