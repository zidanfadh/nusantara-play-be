import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
} from '@nestjs/common';
import type { Request, Response } from 'express';

/** Machine-readable reasons the frontend turns into Indonesian messages (`lib/uploads/errors.ts`). */
export type UploadErrorCode =
  | 'uploads_disabled'
  | 'invalid_field'
  | 'type_not_allowed'
  | 'too_large'
  | 'empty_file'
  | 'too_many_pending'
  | 'not_found'
  | 'already_confirmed'
  | 'rejected'
  | 'expired'
  | 'upload_missing'
  | 'type_mismatch'
  | 'signature_mismatch';

/** An upload error with a `code` (Phase 32). */
export class UploadError extends HttpException {
  constructor(
    status: number,
    readonly code: UploadErrorCode,
    message: string,
  ) {
    super({ code, message }, status);
  }
}

/**
 * Keeps `code` in the answer (the global HttpExceptionFilter keeps only `message`); same shape as the global filter
 * otherwise. Scoped to the uploads controller.
 */
@Catch(UploadError)
export class UploadErrorFilter implements ExceptionFilter {
  catch(exception: UploadError, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    ctx.getResponse<Response>().status(exception.getStatus()).json({
      statusCode: exception.getStatus(),
      code: exception.code,
      message: exception.message,
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
    });
  }
}
