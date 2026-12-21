import { SUPABASE_URL } from './config.js';

const storageKey='eetg-abstellplan-edge-sitzung-v1';
function clearSession(){sessionStorage.removeItem(storageKey);}
function storeSession(token){sessionStorage.setItem(storageKey,token);}

async function request(path,options={}) {
  const project=new URL(SUPABASE_URL);
  if (project.protocol!=='https:' || !project.hostname.endsWith('.supabase.co')) {
    throw Error('Supabase-Projektadresse in config.js eintragen.');
  }
  const headers=new Headers(options.headers);
  const token=sessionStorage.getItem(storageKey);
  if (token) headers.set('Authorization','Bearer '+token);
  return fetch(new URL('/functions/v1/abstellplan-api'+path,project),{
    ...options,headers,cache:'no-store',credentials:'omit',redirect:'error'
  });
}

function post(path,data) {
  return request(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
}

export const teamApi={request,post,clearSession,storeSession,hasSession:()=>Boolean(sessionStorage.getItem(storageKey))};
