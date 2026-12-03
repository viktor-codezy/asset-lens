import type { ApiErrorResponse } from "@asset-lens/contracts";
import { SpreadsheetError } from "@asset-lens/extraction-engine";
import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from "@nestjs/common";
import type { Response } from "express";

/** Every error leaves the API in the same shape, so the UI can always show a clear message. */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const body = this.toErrorResponse(exception);
    host.switchToHttp().getResponse<Response>().status(body.statusCode).json(body);
  }

  private toErrorResponse(exception: unknown): ApiErrorResponse {
    if (exception instanceof SpreadsheetError) {
      return {
        statusCode: HttpStatus.UNPROCESSABLE_ENTITY,
        code: exception.code,
        message: exception.message,
        details: [],
      };
    }
    if (exception instanceof HttpException) return this.fromHttpException(exception);
    this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    return {
      statusCode: 500,
      code: "internal_error",
      message: "Something went wrong on our side. Please try again.",
      details: [],
    };
  }

  private fromHttpException(exception: HttpException): ApiErrorResponse {
    const statusCode = exception.getStatus();
    if (statusCode === HttpStatus.PAYLOAD_TOO_LARGE) {
      return { statusCode, code: "too_large", message: "This file is larger than 10 MB.", details: [] };
    }
    const payload = exception.getResponse();
    const messages =
      typeof payload === "object" && "message" in payload && Array.isArray(payload.message)
        ? payload.message.map(String)
        : [];
    return {
      statusCode,
      code: (HttpStatus[statusCode] ?? "error").toLowerCase(),
      message: messages.length > 0 ? "Some of the values sent are not valid." : exception.message,
      details: messages,
    };
  }
}
