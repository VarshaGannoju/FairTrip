import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { unauthorized } from '../lib/errors.js';

export const AUTH_COOKIE_NAME = 'tripsplit_token';

export interface AuthJwtPayload {
  userId: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: {
      id: string;
      name: string;
      email: string;
      upiId: string | null;
    };
    tripMembership?: {
      id: string;
      tripId: string;
      userId: string;
      role: 'OWNER' | 'MEMBER';
      joinDate: Date;
      leaveDate: Date;
    };
  }
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME] as string | undefined;
    if (!token) {
      throw unauthorized('Authentication required');
    }

    let decoded: AuthJwtPayload;
    try {
      decoded = jwt.verify(token, env.jwtSecret) as AuthJwtPayload;
    } catch {
      throw unauthorized('Invalid or expired session');
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, name: true, email: true, upiId: true }
    });

    if (!user) {
      throw unauthorized('User account no longer exists');
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}
