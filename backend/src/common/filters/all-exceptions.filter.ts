import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';
import { STATUS_CODES } from 'node:http';

/** http-errors style 4xx raised by Express middleware (they set `expose: true` for client errors). */
function isClientHttpError(e: unknown): e is { status: number } {
  if (typeof e !== 'object' || e === null) return false;
  const { status, expose } = e as { status?: unknown; expose?: unknown };
  return typeof status === 'number' && status >= 400 && status < 500 && expose === true;
}

/** One consistent error envelope for every failure: { statusCode, error, message, details?, path, timestamp }. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exception');

  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const res = http.getResponse<Response>();
    const req = http.getRequest<Request>();

    let status = 500;
    let message = 'Internal server error';
    let details: unknown;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
      } else {
        const b = body as { message?: string | string[] };
        if (Array.isArray(b.message)) {
          message = 'Validation failed';
          details = b.message;
        } else {
          message = b.message ?? exception.message;
        }
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      switch (exception.code) {
        case 'P2002':
          status = 409;
          message = 'A record with the same unique value already exists';
          break;
        case 'P2025':
          status = 404;
          message = 'Resource not found';
          break;
        case 'P2003':
          status = 409;
          message = 'The request references a record that does not exist or is still in use';
          break;
        default:
          this.logger.error(`Prisma ${exception.code}: ${exception.message}`);
      }
    } else if (isClientHttpError(exception)) {
      // Errors raised by Express middleware before Nest routing (body-parser: oversized or malformed bodies).
      status = exception.status;
      message = status === 413 ? 'Request body is too large' : status === 415 ? 'Unsupported content type' : 'Malformed request';
    } else {
      // Never leak internals to the client.
      this.logger.error(exception instanceof Error ? (exception.stack ?? exception.message) : String(exception));
    }

    res.status(status).json({
      statusCode: status,
      error: STATUS_CODES[status] ?? 'Error',
      message,
      ...(details !== undefined ? { details } : {}),
      path: req.path,
      timestamp: new Date().toISOString(),
    });
  }
}
