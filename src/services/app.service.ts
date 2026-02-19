import { randomBytes, createHash } from 'crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../config/database';
import { tokenService } from './token.service';
import { Errors } from '../utils/errors';
import type { TokenPair } from '../types';

const BCRYPT_ROUNDS = 12;

function generateSecret(): string {
  return randomBytes(32).toString('hex');
}

export class AppService {
  /** Register a new client application. Returns plain-text secret ONCE. */
  async registerApp(data: {
    name: string;
    scopes?: string[];
  }): Promise<{ id: string; clientId: string; clientSecret: string; name: string; scopes: string[] }> {
    const secret = generateSecret();
    const secretHash = await bcrypt.hash(secret, BCRYPT_ROUNDS);

    const app = await prisma.clientApp.create({
      data: {
        name: data.name,
        clientSecret: secretHash,
        scopes: data.scopes ?? [],
      },
    });

    // Return plain-text secret only here – never stored in plain text again
    return {
      id: app.id,
      clientId: app.clientId,
      clientSecret: secret, // raw – shown only once
      name: app.name,
      scopes: app.scopes,
    };
  }

  /** Authenticate a client app and issue tokens (Client Credentials flow). */
  async authenticateApp(clientId: string, clientSecret: string): Promise<TokenPair> {
    const app = await prisma.clientApp.findUnique({ where: { clientId } });

    const hash = app?.clientSecret ?? '$2b$12$invalidhashpadding000000000000000000000000000000000000000';
    const valid = await bcrypt.compare(clientSecret, hash);

    if (!app || !valid || !app.active) {
      throw Errors.unauthorized('Invalid client_id or client_secret');
    }

    await prisma.auditLog.create({
      data: { event: 'app.token_issued', appId: app.id },
    });

    return tokenService.issueAppTokens(app.id, app.scopes);
  }

  /** List all registered apps (admin only). */
  async listApps() {
    return prisma.clientApp.findMany({
      select: { id: true, name: true, clientId: true, scopes: true, active: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Deactivate a client app. */
  async deactivateApp(appId: string): Promise<void> {
    const app = await prisma.clientApp.findUnique({ where: { id: appId } });
    if (!app) throw Errors.notFound('App not found');

    await prisma.clientApp.update({
      where: { id: appId },
      data: { active: false },
    });
  }

  /** Rotate the secret of a client app. Returns new plain secret. */
  async rotateSecret(appId: string): Promise<{ clientSecret: string }> {
    const app = await prisma.clientApp.findUnique({ where: { id: appId } });
    if (!app) throw Errors.notFound('App not found');

    const newSecret = generateSecret();
    const newHash = await bcrypt.hash(newSecret, BCRYPT_ROUNDS);

    await prisma.clientApp.update({
      where: { id: appId },
      data: { clientSecret: newHash },
    });

    return { clientSecret: newSecret };
  }
}

export const appService = new AppService();
