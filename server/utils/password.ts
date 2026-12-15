// Parol xeshi: Node scrypt (qo'shimcha paketsiz). Format: scrypt$<salt hex>$<hash hex>
import { randomBytes, scrypt as _scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
const scrypt = promisify(_scrypt) as (p: string, s: Buffer, n: number) => Promise<Buffer>

export async function hashPassword(pw: string) {
  const salt = randomBytes(16)
  const hash = await scrypt(pw, salt, 64)
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`
}

export async function verifyPassword(pw: string, stored: string) {
  const [alg, saltHex, hashHex] = stored.split('$')
  if (alg !== 'scrypt' || !saltHex || !hashHex) return false
  const hash = await scrypt(pw, Buffer.from(saltHex, 'hex'), 64)
  const want = Buffer.from(hashHex, 'hex')
  return want.length === hash.length && timingSafeEqual(want, hash)
}
