// Protecção por palavra-passe do dashboard ON-RE@L (projecto on-real-esopo).
// A grelha (index.html) continua aberta aos facilitadores.
// A coordenação vê tudo. As equipas entram com o login delas e só recebem os dados das suas escolas (ver api/dados.js).
// Utilizadores da coordenação na variável PORTAL_USERS do Vercel:  utilizador:palavrapasse  separados por vírgulas.

export const config = {
  matcher: ['/dashboard.html', '/dashboard', '/api/dados', '/api/equipas', '/api/projeto', '/api/documentos', '/visor.html', '/visor', '/ajuda/gestao.mp4', '/ajuda/gestao.jpg'],
};

const EQUIPA = 'https://on-real-esopo.vercel.app/api/equipa';
const confirmados = new Map(); // login de equipa confirmado → até quando (1 minuto)

function pedirLogin() {
  return new Response('Acesso reservado às equipas do ON-RE@L.', {
    status: 401,
    headers: {
      'WWW-Authenticate': 'Basic realm="Dashboard ON-RE@L", charset="UTF-8"',
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
}

function lerUtilizadores() {
  const bruto = (process.env.PORTAL_USERS || '').trim().replace(/^["']|["']$/g, '');
  const mapa = new Map();
  for (const par of bruto.split(',')) {
    const i = par.indexOf(':');
    if (i === -1) continue;
    const user = par.slice(0, i).trim().replace(/^["']|["']$/g, '');
    const pass = par.slice(i + 1).trim().replace(/^["']|["']$/g, '');
    if (user && pass) mapa.set(user, pass);
  }
  return mapa;
}

function lerCredenciais(auth) {
  const binario = atob(auth.slice(6));
  const bytes = Uint8Array.from(binario, (c) => c.charCodeAt(0));
  const texto = new TextDecoder('utf-8').decode(bytes);
  const i = texto.indexOf(':');
  if (i === -1) return null;
  return { user: texto.slice(0, i).trim(), pass: texto.slice(i + 1) };
}

export default async function middleware(request) {
  const utilizadores = lerUtilizadores();
  if (utilizadores.size === 0) {
    return new Response('Dashboard ainda não configurado.', { status: 503 });
  }
  const auth = request.headers.get('authorization') || '';
  if (!auth.startsWith('Basic ')) return pedirLogin();
  let cred;
  try { cred = lerCredenciais(auth); } catch { return pedirLogin(); }
  if (!cred) return pedirLogin();
  if (utilizadores.has(cred.user) && utilizadores.get(cred.user) === cred.pass) return; // coordenação: tudo
  // Login de uma equipa: entra no Dashboard, mas nunca na gestão das equipas.
  if ((confirmados.get(auth) || 0) <= Date.now()) {
    let r;
    try { r = await fetch(EQUIPA, { headers: { Authorization: auth } }); } catch { r = { status: 502 }; }
    if (r.status === 401) { confirmados.delete(auth); return pedirLogin(); }
    if (r.status !== 200) return new Response('Não foi possível confirmar o login. Tenta daqui a pouco.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    if (confirmados.size > 500) confirmados.clear();
    confirmados.set(auth, Date.now() + 60000);
  }
  if (new URL(request.url).pathname.replace(/\/+$/, '').toLowerCase().match(/^\/api\/(equipas|projeto|documentos)/)) return new Response('{"erro":"Só para a coordenação."}', { status: 403, headers: { 'Content-Type': 'application/json' } });
}
