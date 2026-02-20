/**
 * @file src/errors/CustomErrors.ts
 * @description Defines custom error classes that make TF-A failures easier to classify, handle, and log consistently.
 */
export enum ErrorCode {
  AI_SERVICE_UNAVAILABLE = "AI_001",
  AI_RATE_LIMIT = "AI_002",
  AI_INVALID_RESPONSE = "AI_003",
  AI_CONTEXT_TOO_LARGE = "AI_004",

  FILE_TOO_LARGE = "FILE_001",
  FILE_INVALID_FORMAT = "FILE_002",
  FILE_PROCESSING_FAILED = "FILE_003",

  INVALID_INPUT = "VAL_001",
  INVALID_NAME = "VAL_002",
  INVALID_URL = "VAL_003",

  DB_CONNECTION_FAILED = "DB_001",
  DB_QUERY_FAILED = "DB_002",
  DB_NOT_FOUND = "DB_003",

  RATE_LIMIT_EXCEEDED = "RATE_001",

  EID_GENERATION_FAILED = "EID_001",
  EID_PROFILE_NOT_FOUND = "EID_002",

  UNKNOWN_ERROR = "ERR_000",
}

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly userMessage: string;
  public readonly isOperational: boolean;
  public readonly statusCode?: number;

    /**
 * @description Initializes AppError with dependencies required for module execution.
 * @param code - Input code required to run this routine.
 * @param message - Input message required to run this routine.
 * @param userMessage - Input user message required to run this routine.
 * @param isOperational - Input is operational required to run this routine.
 * @param statusCode - Input status code required to run this routine.
 */
constructor(
    code: ErrorCode,
    message: string,
    userMessage: string,
    isOperational: boolean = true,
    statusCode?: number,
  ) {
    super(message);

    this.code = code;
    this.userMessage = userMessage;
    this.isOperational = isOperational;
    this.statusCode = statusCode;

    Error.captureStackTrace(this, this.constructor);
  }
}

export class AiServiceError extends AppError {
    /**
 * @description Initializes AiServiceError with dependencies required for module execution.
 * @param message - Input message required to run this routine.
 * @param userMessage - Input user message required to run this routine.
 */
constructor(message: string, userMessage?: string) {
    super(
      ErrorCode.AI_SERVICE_UNAVAILABLE,
      message,
      userMessage ||
        "AI service is temporarily unavailable. Please try again later.",
      true,
    );
  }
}

export class RateLimitError extends AppError {
  public readonly resetTime: number;

    /**
 * @description Initializes RateLimitError with dependencies required for module execution.
 * @param resetTime - Input reset time required to run this routine.
 */
constructor(resetTime: number) {
    const waitSeconds = Math.ceil(resetTime / 1000);
    super(
      ErrorCode.RATE_LIMIT_EXCEEDED,
      `Rate limit exceeded. Reset in ${waitSeconds}s`,
      `You're doing that too often. Please wait ${waitSeconds} seconds.`,
      true,
    );
    this.resetTime = resetTime;
  }
}

export class ValidationError extends AppError {
    /**
 * @description Initializes ValidationError with dependencies required for module execution.
 * @param message - Input message required to run this routine.
 * @param userMessage - Input user message required to run this routine.
 */
constructor(message: string, userMessage?: string) {
    super(
      ErrorCode.INVALID_INPUT,
      message,
      userMessage || "Invalid input provided.",
      true,
    );
  }
}

export class DatabaseError extends AppError {
    /**
 * @description Initializes DatabaseError with dependencies required for module execution.
 * @param message - Input message required to run this routine.
 * @param userMessage - Input user message required to run this routine.
 */
constructor(message: string, userMessage?: string) {
    super(
      ErrorCode.DB_QUERY_FAILED,
      message,
      userMessage || "A database error occurred. Please try again.",
      true,
    );
  }
}
