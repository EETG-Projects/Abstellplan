import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { authenticate, createSession, normalizeUsername, revokeSession, sessionAccount, getPlan, setPlan, saveAccount } from './accounts.mjs';
import { readLayout } from './plan-format.mjs';

const port = Number(process.env.PORT ?? 3000);
const site = new URL(process.env.APP_ORIGIN || process.env.RENDER_EXTERNAL_URL || 'http://localhost:3000');
const local = ['localhost', '127.0.0.1'].includes(site.hostname);
const secure = site.protocol === 'https:';
if (!local && !secure) throw new Error('APP_ORIGIN muss die öffentliche HTTPS-Adresse sein.');
const cookieName = secure ? '__Host-abstellplan_session' : 'abstellplan_session';
const plan = await readFile(new URL('./private/abstellplan.html', import.meta.url), 'utf8');
const loginPage = await readFile(new URL('./login.html', import.meta.url), 'utf8');
const logo = await readFile(new URL('./assets/img/eetg-logo.png',import.meta.url)).catch(error=>{
  if (error.code === 'ENOENT') return null;
  throw error;
});
const adminPage = await readFile(new URL('./admin.html', import.meta.url), 'utf8');
const bootstrapName = process.env.BOOTSTRAP_ADMIN_USERNAME;
const bootstrapPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
if (bootstrapName || bootstrapPassword) {
  const name = normalizeUsername(bootstrapName);
  if (!name || !bootstrapPassword || bootstrapPassword.length < 12 || bootstrapPassword.length > 512) {
    throw Error('Admin-Ersteinrichtung: Benutzername und Passwort prüfen.');
  }
  const created = await saveAccount('bootstrap',name,bootstrapPassword);
  console.log(created ? 'Erstes Admin-Konto eingerichtet. Bootstrap-Variablen jetzt entfernen.'
    : 'Admin-Ersteinrichtung war bereits abgeschlossen.');
}
const allowedErrors = {
  credentials: 'Anmeldung fehlgeschlagen. Benutzername oder Passwort prüfen.',
  unavailable: 'Die Anmeldung ist vorübergehend nicht erreichbar.',
  rate: 'Zu viele Anmeldeversuche. Versuche es später erneut.'
};

function reply(res, status, body, headers = {}) {
  res.writeHead(status, headers);
  res.end(body);
}
function redirect(res, target, headers = {}) {
  reply(res, 303, '', {Location: target, ...headers});
}
function cookie(token, seconds) {
  return cookieName + '=' + encodeURIComponent(token) + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' +
    seconds + (secure ? '; Secure' : '');
}
function sessionToken(req) {
  const match = req.headers.cookie?.split(';').map(value => value.trim()).find(value => value.startsWith(cookieName + '='));
  const token = match?.slice(cookieName.length + 1);
  return token && /^[A-Za-z0-9._-]+$/.test(token) ? token : null;
}
const attempts = new Map();
let windowEnd = 0;
let totalAttempts = 0;
let pendingChecks = 0;

function allowAttempt(username) {
  if (Date.now() >= windowEnd) {
    attempts.clear();
    totalAttempts = 0;
    windowEnd = Date.now() + 60_000;
  }
  const count = attempts.get(username) ?? 0;
  if (totalAttempts >= 60 || count >= 8 || pendingChecks >= 4) return false;
  totalAttempts += 1;
  attempts.set(username, count + 1);
  return true;
}

function loginResult(req,res,error,headers={}) {
  if (req.headers.accept === 'application/json') {
    const status = error === 'rate' ? 429 : error === 'unavailable' ? 503 : error ? 401 : 200;
    reply(res,status,JSON.stringify(error ? {message:allowedErrors[error]} : {ok:true}),
      {'Content-Type':'application/json; charset=utf-8',...headers});
    return;
  }
  redirect(res,error ? '/login?error='+error : '/',headers);
}

async function login(req, res) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/x-www-form-urlencoded') {
    reply(res, 415, 'Ungültiges Formular.');
    return;
  }
  let body = '';
  for await (const chunk of req) {
    body += chunk.toString();
    if (Buffer.byteLength(body) > 8192) {
      reply(res, 413, 'Formular zu groß.');
      return;
    }
  }
  const fields = new URLSearchParams(body);
  const username = normalizeUsername(fields.get('username'));
  const password = fields.get('password');
  if (!username || !password || password.length > 512) {
    loginResult(req,res,'credentials');
    return;
  }
  if (!allowAttempt(username)) {
    loginResult(req,res,'rate');
    return;
  }
  pendingChecks += 1;
  try {
    const account = await authenticate(username, password);
    const session = account && await createSession(account);
    if (!session) {
      loginResult(req,res,'credentials');
      return;
    }
    loginResult(req,res,null,{'Set-Cookie':cookie(session.token,session.seconds)});
  } catch {
    loginResult(req,res,'unavailable');
  } finally {
    pendingChecks -= 1;
  }
}

function json(res,status,object) {
  reply(res,status,JSON.stringify(object),{'Content-Type':'application/json; charset=utf-8'});
}

async function handlePlan(req,res) {
  if (req.method !== 'GET' && req.method !== 'PUT') {
    json(res,405,{error:'method'});
    return;
  }
  if (req.method === 'PUT' && req.headers.origin !== site.origin) {
    json(res,403,{error:'origin'});
    return;
  }
  const token = sessionToken(req);
  if (!token || !await sessionAccount(token)) {
    json(res,401,{error:'login'});
    return;
  }
  if (req.method === 'GET') {
    json(res,200,await getPlan());
    return;
  }
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
    json(res,415,{error:'content-type'});
    return;
  }
  let size=0;
  const chunks=[];
  for await (const chunk of req) {
    size+=chunk.length;
    if (size>1024*1024) {
      json(res,413,{error:'size'});
      return;
    }
    chunks.push(chunk);
  }
  let revision,document;
  try {
    const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    revision=data.revision;
    if (!Number.isInteger(revision) || revision<0 || revision>=2147483647) throw Error('revision');
    document={version:1,...readLayout(JSON.stringify(data.document))};
  } catch {
    json(res,400,{error:'format'});
    return;
  }
  const updated=await setPlan(revision,document);
  json(res,updated ? 200 : 409,updated ?? {error:'conflict'});
}

const adminMessages = {
  created:'Konto erstellt.',
  invalid:'Benutzername oder Passwort ist ungültig.',
  exists:'Der Benutzername ist bereits vergeben.'
};

async function handleAdmin(req,res,searchParams) {
  const token = sessionToken(req);
  const account = token && await sessionAccount(token);
  if (!account) {
    redirect(res,'/login');
    return;
  }
  if (account.is_admin !== true) {
    reply(res,403,'Nur für Administratoren.');
    return;
  }
  if (req.method === 'GET') {
    const status = searchParams.get('result');
    const message = Object.hasOwn(adminMessages,status) ? adminMessages[status] : '';
    reply(res,200,adminPage.replace('<!-- ADMIN_MESSAGE -->',message),{'Content-Type':'text/html; charset=utf-8'});
    return;
  }
  if (req.method !== 'POST' || req.headers.origin !== site.origin) {
    reply(res,403,'Anfrage abgelehnt.');
    return;
  }
  if (req.headers['content-type']?.split(';')[0] !== 'application/x-www-form-urlencoded') {
    reply(res,415,'Ungültiges Formular.');
    return;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 8192) {
      reply(res,413,'Formular zu groß.');
      return;
    }
    chunks.push(chunk);
  }
  const fields = new URLSearchParams(Buffer.concat(chunks).toString('utf8'));
  const name = normalizeUsername(fields.get('username'));
  const password = fields.get('password');
  if (!name || !password || password.length < 12 || password.length > 512) {
    redirect(res,'/admin?result=invalid');
    return;
  }
  if (pendingChecks >= 4) {
    reply(res,429,'Zu viele gleichzeitige Anfragen.');
    return;
  }
  pendingChecks += 1;
  try {
    const created = await saveAccount('create',name,password);
    redirect(res,'/admin?result='+(created ? 'created' : 'exists'));
  } finally {
    pendingChecks -= 1;
  }
}

const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
  try {
    const {pathname, searchParams} = new URL(req.url, site);
    if (pathname === '/admin') {
      await handleAdmin(req,res,searchParams);
      return;
    }
    if (pathname === '/api/plan') {
      await handlePlan(req,res);
      return;
    }
    if (req.method === 'POST' && ['/login', '/logout'].includes(pathname) && req.headers.origin !== site.origin) {
      reply(res, 403, 'Anfrage abgelehnt.');
      return;
    }
    if (req.method === 'GET' && pathname === '/assets/img/eetg-logo.png' && logo) {
      reply(res,200,logo,{'Content-Type':'image/png'});
      return;
    }
    if (req.method === 'GET' && pathname === '/login') {
      const token=sessionToken(req);
      if (token && await sessionAccount(token)) {
        redirect(res,'/');
        return;
      }
      const error = searchParams.get('error');
      const message = Object.hasOwn(allowedErrors, error) ? allowedErrors[error] : '';
      reply(res, 200, loginPage.replace('<!-- LOGIN_MESSAGE -->',message).replace('<!-- EETG_LOGO -->',logo ?
        '<img src="/assets/img/eetg-logo.png" alt="EETG">' : ''), {'Content-Type': 'text/html; charset=utf-8'});
      return;
    }
    if (req.method === 'POST' && pathname === '/login') {
      await login(req, res);
      return;
    }
    if (req.method === 'POST' && pathname === '/logout') {
      const token = sessionToken(req);
      if (token) await revokeSession(token);
      redirect(res, '/login', {'Set-Cookie': cookie('', 0)});
      return;
    }
    if ((req.method === 'GET' || req.method === 'HEAD') && pathname === '/') {
      const token = sessionToken(req);
      if (!token) {
        redirect(res, '/login');
        return;
      }
      const account = await sessionAccount(token);
      if (!account) {
        redirect(res, '/login', {'Set-Cookie': cookie('', 0)});
        return;
      }
      const html = plan.replace('<!-- ADMIN_LINK -->',account.is_admin === true ? '<a href="/admin">Konten verwalten</a>' : '');
      reply(res, 200, req.method === 'HEAD' ? '' : html, {'Content-Type': 'text/html; charset=utf-8'});
      return;
    }
    reply(res, 404, 'Seite nicht gefunden.');
  } catch {
    reply(res, 503, 'Der Abstellplan ist vorübergehend nicht erreichbar.');
  }
});
server.listen(port, '0.0.0.0');
