import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const endpoint = new URL(process.env.SUPABASE_URL ?? 'https://example.supabase.co');
const apiKey = process.env.SUPABASE_SECRET_KEY;
if (endpoint.protocol !== 'https:' || !apiKey?.startsWith('sb_secret_')) {
  throw Error('SUPABASE_URL und SUPABASE_SECRET_KEY prüfen.');
}
const dummySalt = randomBytes(16);
const dummyHash = randomBytes(64);

async function rpc(name, operation, payload = {}) {
  const response = await fetch(new URL('/rest/v1/rpc/abstellplan_' + name,endpoint),{
    method:'POST',
    headers:{apikey:apiKey,'Content-Type':'application/json'},
    body:JSON.stringify({operation,payload}),
    redirect:'error',
    signal:AbortSignal.timeout(8000)
  });
  if (!response.ok) throw Error('Datenbankanfrage fehlgeschlagen: ' + response.status);
  return response.json();
}

export function normalizeUsername(value) {
  const name = value?.trim().toLowerCase();
  return name && /^[a-z0-9._-]{2,32}$/.test(name) ? name : null;
}

function passwordHash(password,salt) {
  return derive(password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024});
}

export async function saveAccount(operation, username, password) {
  const salt = randomBytes(16);
  const hash = await passwordHash(password,salt);
  return rpc('account',operation,{id:randomUUID(),username,salt:salt.toString('hex'),password_hash:hash.toString('hex')});
}

export function removeAccount(username) {
  return rpc('account','remove',{username});
}

export async function authenticate(username,password) {
  const account = await rpc('account','read',{username});
  const valid = account && /^[0-9a-f]{32}$/.test(account.salt) && /^[0-9a-f]{128}$/.test(account.password_hash);
  const hash = await passwordHash(password,valid ? Buffer.from(account.salt,'hex') : dummySalt);
  return timingSafeEqual(hash,valid ? Buffer.from(account.password_hash,'hex') : dummyHash) && valid ? account : null;
}

function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex');
}

export async function createSession(account) {
  const token = randomBytes(32).toString('base64url');
  const created = await rpc('session','create',{token_hash:tokenHash(token),account_id:account.id,password_hash:account.password_hash});
  return created ? {token,seconds:3600} : null;
}

export function sessionAccount(token) {
  return rpc('session','read',{token_hash:tokenHash(token)});
}

export function revokeSession(token) {
  return rpc('session','remove',{token_hash:tokenHash(token)});
}

export function getPlan() {
  return rpc('shared','read');
}

export function setPlan(revision,document) {
  return rpc('shared','write',{revision,document});
}
