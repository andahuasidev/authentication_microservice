#!/usr/bin/env node
/**
 * scripts/generate-keys.js
 *
 * Generates an RSA-2048 key pair for JWT RS256 signing.
 * Output: keys/private.pem  +  keys/public.pem
 *
 * Run once:  node scripts/generate-keys.js
 *
 * NEVER commit the keys/ directory to source control.
 */
const { generateKeyPairSync } = require('crypto');
const fs = require('fs');
const path = require('path');

const keysDir = path.join(__dirname, '..', 'keys');
if (!fs.existsSync(keysDir)) fs.mkdirSync(keysDir, { recursive: true });

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding:  { type: 'spki',  format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

fs.writeFileSync(path.join(keysDir, 'private.pem'), privateKey, { mode: 0o600 });
fs.writeFileSync(path.join(keysDir, 'public.pem'),  publicKey);

console.log('RSA key pair generated:');
console.log('  keys/private.pem  (keep secret!)');
console.log('  keys/public.pem   (share with other microservices)');
