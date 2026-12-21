import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const port = Number(process.env.PORT ?? 3000);
const site = new URL(process.env.APP_ORIGIN ?? 'http://localhost:3000');
const provider = new URL(process.env.SUPABASE_URL ?? 'https://example.supabase.co');
const apiKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const local = ['localhost', '127.0.0.1'].includes(site.hostname);
const secure = site.protocol === 'https:';
if (!apiKey || (!local && !secure) || provider.protocol !== 'https:') {
  throw new Error('APP_ORIGIN, SUPABASE_URL und SUPABASE_PUBLISHABLE_KEY prüfen.');
}
const cookieName = secure ? '__Host-abstellplan_session' : 'abstellplan_session';
const plan = await readFile(new URL('./private/abstellplan.html', import.meta.url), 'utf8');
const loginPage = await readFile(new URL('./login.html', import.meta.url), 'utf8');
const allowedErrors = {
  credentials: 'Anmeldung fehlgeschlagen. Prüfe E-Mail und Passwort.',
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
async function auth(path, options = {}) {
  return fetch(new URL('/auth/v1/' + path, provider), {
    ...options,
    headers: {apikey: apiKey, ...options.headers},
    redirect: 'error',
    signal: AbortSignal.timeout(8000)
  });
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
  const email = fields.get('email')?.trim();
  const password = fields.get('password');
  if (!email || email.length > 254 || !password || password.length > 512) {
    redirect(res, '/login?error=credentials');
    return;
  }

  let response;
  try {
    response = await auth('token?grant_type=password', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({email, password})
    });
  } catch {
    redirect(res, '/login?error=unavailable');
    return;
  }
  if (!response.ok) {
    const error = response.status === 429 ? 'rate' : response.status >= 500 ? 'unavailable' : 'credentials';
    redirect(res, '/login?error=' + error);
    return;
  }
  const session = await response.json();
  if (typeof session.access_token !== 'string' || !/^[A-Za-z0-9._-]+$/.test(session.access_token) ||
      !Number.isInteger(session.expires_in) || session.expires_in < 1) {
    redirect(res, '/login?error=unavailable');
    return;
  }
  redirect(res, '/', {'Set-Cookie': cookie(session.access_token, Math.min(3600, session.expires_in))});
}

const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
  try {
    const {pathname, searchParams} = new URL(req.url, site);
    if (req.method === 'POST' && ['/login', '/logout'].includes(pathname) && req.headers.origin !== site.origin) {
      reply(res, 403, 'Anfrage abgelehnt.');
      return;
    }
    if (req.method === 'GET' && pathname === '/login') {
      const error = searchParams.get('error');
      const message = Object.hasOwn(allowedErrors, error) ? allowedErrors[error] : '';
      reply(res, 200, loginPage.replace('<!-- LOGIN_MESSAGE -->', message), {'Content-Type': 'text/html; charset=utf-8'});
      return;
    }
    if (req.method === 'POST' && pathname === '/login') {
      await login(req, res);
      return;
    }
    if (req.method === 'POST' && pathname === '/logout') {
      redirect(res, '/login', {'Set-Cookie': cookie('', 0)});
      return;
    }
    if ((req.method === 'GET' || req.method === 'HEAD') && pathname === '/') {
      const token = sessionToken(req);
      if (!token) {
        redirect(res, '/login');
        return;
      }
      const user = await auth('user', {headers: {Authorization: 'Bearer ' + token}});
      if (user.status === 401 || user.status === 403 || user.status === 404) {
        redirect(res, '/login', {'Set-Cookie': cookie('', 0)});
        return;
      }
      const account = user.ok ? await user.json() : null;
      if (!account || typeof account.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(account.id)) {
        reply(res, 503, 'Anmeldung kann gerade nicht geprüft werden.');
        return;
      }
      const accountPlan = plan.replace('nuernberg-hgbf-eigener-gleisplan-v1', 'abstellplan-' + account.id + '-v1');
      reply(res, 200, req.method === 'HEAD' ? '' : accountPlan, {'Content-Type': 'text/html; charset=utf-8'});
      return;
    }
    reply(res, 404, 'Seite nicht gefunden.');
  } catch {
    reply(res, 503, 'Der Abstellplan ist vorübergehend nicht erreichbar.');
  }
});
server.listen(port, '0.0.0.0');
