import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { reportError } from './error-reporter';

/** One error shape for every response: { statusCode, message, errors?, path }. Never leaks stack traces. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let body: Record<string, unknown> = { message: 'Something went wrong' };

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const r = exception.getResponse();
      body = typeof r === 'string' ? { message: r } : (r as Record<string, unknown>);
    } else {
      this.logger.error(exception instanceof Error ? exception.stack : String(exception));
      const user = (req as Request & { user?: { id?: string } }).user;
      reportError(exception, { route: req.route?.path ?? req.path, method: req.method, userId: user?.id });
    }
    res.status(status).json({ statusCode: status, ...body, path: req.url });
  }
}
