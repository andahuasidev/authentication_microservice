import fs from 'fs';
import path from 'path';
import jose from 'node-jose';
import { config } from '../config';

let _privateKey: string;
let _publicKey: string;
let _jwks: { keys: object[] };
let _kid: string;

/** Load PEM files from disk once and cache them. */
function loadKeys(): void {
  if (_privateKey && _publicKey) return;

  const privPath = path.resolve(config.jwt.privateKeyPath);
  const pubPath  = path.resolve(config.jwt.publicKeyPath);

  if (!fs.existsSync(privPath) || !fs.existsSync(pubPath)) {
    console.error(
      '[KeyManager] PEM files not found. Run: node scripts/generate-keys.js',
    );
    process.exit(1);
  }

  _privateKey = fs.readFileSync(privPath, 'utf-8');
  _publicKey  = fs.readFileSync(pubPath,  'utf-8');
}

export function getPrivateKey(): string {
  loadKeys();
  return _privateKey;
}

export function getPublicKey(): string {
  loadKeys();
  return _publicKey;
}

/** Build and cache the JWKS document from the public PEM. */
export async function getJwks(): Promise<{ keys: object[] }> {
  if (_jwks) return _jwks;

  loadKeys();

  const keystore = jose.JWK.createKeyStore();
  const key = await keystore.add(_publicKey, 'pem', {
    use: 'sig',
    alg: 'RS256',
  });

  _kid = key.kid;
  _jwks = keystore.toJSON() as { keys: object[] };
  return _jwks;
}

export function getKid(): string {
  return _kid;
}
