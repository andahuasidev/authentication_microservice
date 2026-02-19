import jwt from 'jsonwebtoken';
import { createHash, randomBytes } from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config';
import { getPrivateKey, getPublicKey } from '../utils/keyManager';
import {
  blacklistJti,
  deleteRefreshToken,
  getRefreshToken,
  isJtiBlacklisted,
  setRefreshToken,
} from '../config/redis';
import { prisma } from '../config/database';
import type { AccessTokenPayload, GrantType, RefreshTokenPayload, TokenPair } from '../types';
import { Errors } from '../utils/errors';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function sha256(data: string): string {
  return createHash('sha256').update(data).digest('hex');
}

function generateOpaqueToken(): string {
  return randomBytes(48).toString('hex');
}

// ─── Token Service ────────────────────────────────────────────────────────────

export class TokenService {
  /** Issue an access + refresh token pair for a user. */
  async issueUserTokens(userId: string, role: string): Promise<TokenPair> {
    return this._issue({ sub: userId, grant: 'user', extra: { role } });
  }

  /** Issue an access + refresh token pair for a client app. */
  async issueAppTokens(appId: string, scopes: string[]): Promise<TokenPair> {
    return this._issue({ sub: appId, grant: 'app', extra: { scopes } });
  }

  /** Verify and decode an access token. Throws HttpError on failure. */
  async verifyAccessToken(token: string): Promise<AccessTokenPayload> {
    let payload: AccessTokenPayload;
    try {
      payload = jwt.verify(token, getPublicKey(), {
        algorithms: [config.jwt.algorithm],
        issuer: config.jwt.issuer,
      }) as AccessTokenPayload;
    } catch (err) {
      throw Errors.unauthorized('Invalid or expired access token');
    }

    if (payload.type !== 'access') {
      throw Errors.unauthorized('Token is not an access token');
    }

    if (await isJtiBlacklisted(payload.jti)) {
      throw Errors.unauthorized('Token has been revoked');
    }

    return payload;
  }

  /** Rotate refresh token: revoke old one, issue new pair. */
  async rotateRefreshToken(rawRefreshToken: string): Promise<TokenPair> {
    const hash = sha256(rawRefreshToken);

    // Verify token exists in Redis
    const subject = await getRefreshToken(hash);
    if (!subject) {
      throw Errors.unauthorized('Refresh token is invalid or expired');
    }

    // Load DB record
    const record = await prisma.refreshToken.findFirst({
      where: { token: hash, revokedAt: null },
      include: { user: true, app: true },
    });

    if (!record || new Date() > record.expiresAt) {
      await deleteRefreshToken(hash);
      throw Errors.unauthorized('Refresh token is invalid or expired');
    }

    // Revoke old token
    await Promise.all([
      deleteRefreshToken(hash),
      prisma.refreshToken.update({
        where: { id: record.id },
        data: { revokedAt: new Date() },
      }),
    ]);

    // Issue new pair
    if (record.userId && record.user) {
      return this.issueUserTokens(record.userId, record.user.role);
    }
    if (record.appId && record.app) {
      return this.issueAppTokens(record.appId, record.app.scopes);
    }

    throw Errors.internal('Cannot determine grant type from refresh token');
  }

  /** Revoke a refresh token (logout). */
  async revokeRefreshToken(rawRefreshToken: string): Promise<void> {
    const hash = sha256(rawRefreshToken);
    await Promise.all([
      deleteRefreshToken(hash),
      prisma.refreshToken.updateMany({
        where: { token: hash },
        data: { revokedAt: new Date() },
      }),
    ]);
  }

  /** Blacklist an access token by JTI (used when a user logs out). */
  async revokeAccessToken(token: string): Promise<void> {
    try {
      const payload = jwt.decode(token) as AccessTokenPayload | null;
      if (!payload?.jti || !payload?.exp) return;
      const ttl = payload.exp - Math.floor(Date.now() / 1000);
      if (ttl > 0) await blacklistJti(payload.jti, ttl);
    } catch {
      // best effort
    }
  }

  // ─── Private ───────────────────────────────────────────────────────────────

  private async _issue(opts: {
    sub: string;
    grant: GrantType;
    extra: Record<string, unknown>;
  }): Promise<TokenPair> {
    const { sub, grant, extra } = opts;
    const now = Math.floor(Date.now() / 1000);
    const jti = uuidv4();

    const accessPayload: Record<string, unknown> = {
      sub,
      jti,
      type: 'access',
      grant,
      iss: config.jwt.issuer,
      iat: now,
      exp: now + config.jwt.accessTokenTtl,
      ...extra,
    };

    const accessToken = jwt.sign(accessPayload, getPrivateKey(), {
      algorithm: config.jwt.algorithm,
    });

    // Refresh token – opaque random string; hash stored in DB + Redis
    const rawRefresh = generateOpaqueToken();
    const refreshHash = sha256(rawRefresh);
    const expiresAt = new Date((now + config.jwt.refreshTokenTtl) * 1000);

    await Promise.all([
      // Persist hash in DB for audit / revocation
      prisma.refreshToken.create({
        data: {
          token: refreshHash,
          userId: grant === 'user' ? sub : undefined,
          appId:  grant === 'app'  ? sub : undefined,
          expiresAt,
        },
      }),
      // Fast lookup in Redis
      setRefreshToken(refreshHash, sub, config.jwt.refreshTokenTtl),
    ]);

    return {
      accessToken,
      refreshToken: rawRefresh,
      expiresIn: config.jwt.accessTokenTtl,
      tokenType: 'Bearer',
    };
  }
}

export const tokenService = new TokenService();
