import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { conflict, unauthorized } from '../lib/errors.js';

const SALT_ROUNDS = 10;

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  upiId: string | null;
  createdAt: Date;
}

function signToken(userId: string): string {
  return jwt.sign({ userId }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn']
  });
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
  upiId?: string;
}): Promise<{ user: PublicUser; token: string }> {
  const existing = await prisma.user.findUnique({
    where: { email: input.email }
  });

  if (existing) {
    throw conflict('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash,
      upiId: input.upiId ?? null
    },
    select: {
      id: true,
      name: true,
      email: true,
      upiId: true,
      createdAt: true
    }
  });

  const token = signToken(user.id);
  return { user, token };
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<{ user: PublicUser; token: string }> {
  const user = await prisma.user.findUnique({
    where: { email: input.email }
  });

  if (!user) {
    throw unauthorized('Invalid email or password');
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw unauthorized('Invalid email or password');
  }

  const token = signToken(user.id);
  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      upiId: user.upiId,
      createdAt: user.createdAt
    },
    token
  };
}

export async function getUserById(userId: string): Promise<PublicUser | null> {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      upiId: true,
      createdAt: true
    }
  });
}

export async function updateUserProfile(
  userId: string,
  input: { name?: string; upiId?: string | null }
): Promise<PublicUser> {
  return prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.upiId !== undefined ? { upiId: input.upiId } : {})
    },
    select: {
      id: true,
      name: true,
      email: true,
      upiId: true,
      createdAt: true
    }
  });
}
