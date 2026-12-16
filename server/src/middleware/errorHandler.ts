import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { AppError } from '../lib/errors.js';
import { SplitEngineError } from '../lib/splitEngine.js';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {})
      }
    });
    return;
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message
    }));
    const summary = details
      .map((d) => (d.path ? `${d.path}: ${d.message}` : d.message))
      .join('; ');
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: summary || 'Invalid request data',
        details
      }
    });
    return;
  }

  if (err instanceof SplitEngineError) {
    res.status(400).json({
      error: {
        code: 'SPLIT_VALIDATION_ERROR',
        message: err.message
      }
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res.status(409).json({
        error: {
          code: 'CONFLICT',
          message: 'A record with this unique value already exists'
        }
      });
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Requested record was not found'
        }
      });
      return;
    }
  }

  if (process.env.NODE_ENV !== 'test') {
    if (err instanceof Error) {
      console.error('[Server Error]', err.message);
      if (err.stack) {
        console.error(err.stack);
      }
    } else {
      console.error('[Server Error]', err);
    }
  }

  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred'
    }
  });
}
