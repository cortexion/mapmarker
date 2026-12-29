import { Catch, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';

@Catch()
export class PrivacyExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrivacyExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(`Unhandled server error (${getSafeErrorContext(exception)})`);
    }

    const response = host.switchToHttp().getResponse<Response>();
    response.status(status).json({
      statusCode: status,
      message:
        status >= HttpStatus.INTERNAL_SERVER_ERROR ? 'Internal server error' : 'Request failed',
    });
  }
}

function getSafeErrorContext(exception: unknown): string {
  const errorType =
    exception instanceof Error && /^[A-Za-z][A-Za-z0-9]{0,79}$/.test(exception.constructor.name)
      ? exception.constructor.name
      : 'Unknown';
  const code = getSafeCode(getProperty(exception, 'code'));
  const metadata = getProperty(exception, 'meta');
  const driverError = getProperty(metadata, 'driverAdapterError');
  const databaseCause = getProperty(driverError, 'cause');
  const databaseCode = getSafeCode(getProperty(databaseCause, 'originalCode'));

  return [
    errorType,
    code ? `code=${code}` : undefined,
    databaseCode ? `databaseCode=${databaseCode}` : undefined,
  ]
    .filter((part): part is string => part !== undefined)
    .join(', ');
}

function getProperty(value: unknown, key: string): unknown {
  if (typeof value !== 'object' || value === null || !(key in value)) {
    return undefined;
  }

  const property: unknown = Reflect.get(value, key);
  return property;
}

function getSafeCode(value: unknown): string | undefined {
  const code =
    typeof value === 'string'
      ? value
      : typeof value === 'number' && Number.isInteger(value)
        ? String(value)
        : undefined;

  return code && /^[A-Za-z0-9_-]{1,32}$/.test(code) ? code : undefined;
}
