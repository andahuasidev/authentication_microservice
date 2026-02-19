// Shared TypeScript types across the microservice

export type GrantType = 'user' | 'app';

export interface AccessTokenPayload {
  sub: string;        // userId or clientId
  jti: string;        // unique token ID (for blacklisting)
  type: 'access';
  grant: GrantType;
  role?: string;      // only for user grants
  scopes?: string[];  // only for app grants
  iss: string;
  iat: number;
  exp: number;
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string;
  type: 'refresh';
  grant: GrantType;
  iss: string;
  iat: number;
  exp: number;
}

export interface JwksKey {
  kty: string;
  use: string;
  alg: string;
  kid: string;
  n: string;
  e: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;  // seconds until access token expires
  tokenType: 'Bearer';
}

export interface AppError extends Error {
  statusCode: number;
  code: string;
}
