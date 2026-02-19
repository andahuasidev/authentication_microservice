import bcrypt from 'bcryptjs';
import { prisma } from '../config/database';
import { tokenService } from './token.service';
import { Errors } from '../utils/errors';
import type { TokenPair } from '../types';

const BCRYPT_ROUNDS = 12;

export class AuthService {
  /** Register a new end-user. */
  async registerUser(data: {
    email: string;
    password: string;
    name?: string;
  }): Promise<{ id: string; email: string; name: string | null }> {
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) throw Errors.conflict('Email already registered');

    const passwordHash = await bcrypt.hash(data.password, BCRYPT_ROUNDS);

    const user = await prisma.user.create({
      data: {
        email: data.email,
        passwordHash,
        name: data.name,
      },
      select: { id: true, email: true, name: true },
    });

    return user;
  }

  /** Authenticate a user with email + password, return token pair. */
  async loginUser(email: string, password: string): Promise<TokenPair> {
    const user = await prisma.user.findUnique({ where: { email } });

    // Constant-time comparison even on missing user
    const hash = user?.passwordHash ?? '$2b$12$invalidhashpadding000000000000000000000000000000000000000';
    const valid = await bcrypt.compare(password, hash);

    if (!user || !valid || !user.active) {
      throw Errors.unauthorized('Invalid email or password');
    }

    await prisma.auditLog.create({
      data: { event: 'user.login', userId: user.id },
    });

    return tokenService.issueUserTokens(user.id, user.role);
  }

  /** Logout: revoke refresh token and blacklist access token. */
  async logoutUser(rawRefreshToken: string, accessToken?: string): Promise<void> {
    await tokenService.revokeRefreshToken(rawRefreshToken);
    if (accessToken) {
      await tokenService.revokeAccessToken(accessToken);
    }
  }

  /** Returns public user profile (no sensitive fields). */
  async getUser(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, role: true, createdAt: true },
    });
    if (!user) throw Errors.notFound('User not found');
    return user;
  }
}

export const authService = new AuthService();
