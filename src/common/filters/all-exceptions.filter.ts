import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { mapException } from '../errors/error-mapper';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();

    const { status, body } = mapException(exception, request);

    if (status >= 500) {
      this.logger.error(
        `${request.method} ${request.path} -> ${status}: ${this.describe(exception)}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    if (response.headersSent) {
      return;
    }

    response.status(status).json(body);
  }

  private describe(exception: unknown): string {
    if (exception instanceof Error) {
      const code = (exception as NodeJS.ErrnoException).code;
      return exception.message || code || exception.name;
    }
    return String(exception);
  }
}
