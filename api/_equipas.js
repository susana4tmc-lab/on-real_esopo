// Funções comuns da gestão de equipas. O «_» no nome impede que isto seja uma página.
import { randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';

const SUPA = 'https://mpqxovtheecoqbermucw.supabase.co';
export const COORDENACAO = 'loures'; // equipa da coordenação: não pode ser suspensa nem apagada

export const supa = (caminho, o) => rest('equipas' + caminho, o);
export const rest = (caminho, o) => pede('/rest/v1/' + caminho, o);
// Ficheiros guardados no Supabase (Storage)
export const armazem = (caminho, o) => pede('/storage/v1/' + caminho, o);
armazem.base = SUPA + '/storage/v1';
async function pede(caminho, { method = 'GET', body } = {}) {
  const chave = (process.env.SUPABASE_SECRET_KEY || '').trim();
  if (!chave) throw new Error('SUPABASE_SECRET_KEY não configurada');
  const headers = { apikey: chave, 'Content-Type': 'application/json', Prefer: 'return=representation' };
  if (chave.startsWith('eyJ')) headers.Authorization = 'Bearer ' + chave;
  const r = await fetch(SUPA + caminho, { method, headers, body: body && JSON.stringify(body) });
  if (!r.ok) { const e = new Error('Supabase ' + r.status); e.status = r.status; throw e; }
  return r.json();
}
export const procura = async (id) => (/^[a-z0-9-]{3,30}$/.test(id) ? (await supa('?select=*&id=eq.' + id))[0] : undefined);

// Palavras-passe: guarda-se só o resultado do scrypt, nunca a palavra-passe.
export function cifra(senha) {
  const sal = randomBytes(16);
  return sal.toString('hex') + ':' + scryptSync(senha, sal, 32).toString('hex');
}
export function confere(senha, guardada) {
  if (!guardada) return false;
  const [sal, h] = guardada.split(':');
  return timingSafeEqual(scryptSync(senha, Buffer.from(sal, 'hex'), 32), Buffer.from(h, 'hex'));
}
// Sem letras que se confundem (0/O, 1/l/I). Três grupos de quatro.
export function novaSenha() {
  const L = 'abcdefghjkmnpqrstuvwxyz23456789';
  return [0, 1, 2].map(() => Array.from({ length: 4 }, () => L[randomInt(L.length)]).join('')).join('-');
}
export const paraId = (nome) => nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30).replace(/-+$/, '');

// Logins da nossa equipa, geridos em Gestão do projeto → Equipas (tabela «coordenacao»).
// gestao: true entra também na Gestão do projeto; false entra só no Portal.
// acessos: true pode ainda criar, mudar e suspender logins (os da nossa equipa e os das equipas de fora). O login principal pode sempre.
export const LOGIN = /^[a-z0-9][a-z0-9._@-]{2,39}$/;
export const ANTIGOS = '*antigos'; // linha que diz se os logins antigos do Portal (no Vercel) ainda entram
export async function pessoa(id) {
  if (!LOGIN.test(id) && id !== ANTIGOS) return undefined;
  try { return (await rest('coordenacao?select=*&id=eq.' + encodeURIComponent(id)))[0]; }
  catch (e) { if (e.status === 404) return undefined; throw e; } // tabela ainda por criar
}
const limpa = (t) => t.trim().replace(/^["']|["']$/g, '');
export const principais = () => limpa(process.env.PORTAL_USERS || '').split(',').map((p) => { const k = p.indexOf(':'); return k > 0 ? [limpa(p.slice(0, k)), limpa(p.slice(k + 1))] : null; }).filter((x) => x && x[1]);

// Quem fez o pedido: a coordenação (vê tudo), alguém da nossa equipa só com o Portal, uma equipa ativa, ou ninguém.
// «recusado»: o login existe na tabela, mas está suspenso ou a palavra-passe é outra. A do Vercel deixa de contar.
export async function quemPede(auth = '', comRecusa = false) {
  if (!auth.startsWith('Basic ')) return null;
  const par = Buffer.from(auth.slice(6), 'base64').toString('utf8'), i = par.indexOf(':');
  if (i < 0) return null;
  const user = par.slice(0, i).trim(), pass = par.slice(i + 1);
  let falha;
  try {
    const c = await pessoa(user.toLowerCase());
    if (c) {
      if (!c.ativa || !confere(pass.trim(), c.senha)) return comRecusa ? { recusado: true } : null;
      return c.gestao ? { coordenacao: true, acessos: c.acessos === true, id: c.id } : { interno: true, id: c.id };
    }
  } catch (e) { falha = e; }
  // Sem base de dados, o login principal continua a abrir: é a chave de reserva.
  if (pass && principais().some(([u, s]) => u === user && s === pass)) return { coordenacao: true, acessos: true, id: user };
  if (falha) throw falha;
  const e = await procura(user.toLowerCase());
  return e?.ativa && confere(pass.trim(), e.senha) ? { equipa: e } : null;
}
// O mesmo agrupamento escrito com ou sem acentos é o mesmo (igual ao Dashboard).
export const chaveAgr = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();

export class Aviso extends Error {}

// Como a equipa conheceu o projeto. A DGS pede quantas vieram pela divulgação das Boas Práticas.
export const ORIGENS = ['boas-praticas', 'encontro', 'colega', 'coordenacao', 'outra'];
export function validaOrigem(o) {
  if (!ORIGENS.includes(o)) throw new Aviso('Escolham uma das respostas.');
  return o;
}

// Formulários da Microsoft: link curto (/r/ ou /e/) ou a página de resposta.
async function validaMicrosoft(t, id) {
  const u = new URL(t);
  if (/designpage|sharingpage|shareformpage|analysis/i.test(u.pathname + u.search + u.hash)) throw new Aviso('Este é o link de editar ou de duplicar, que é só vosso. No Microsoft Forms, carreguem em «Recolher respostas» e copiem essa ligação.');
  const curto = u.pathname.match(/^\/(r|e)\/[A-Za-z0-9]{6,20}\/?$/), n = u.searchParams.get('id') || '';
  if (!curto && !(/^\/pages\/responsepage\.aspx$/i.test(u.pathname) && /^[A-Za-z0-9_-]{20,200}$/.test(n))) throw new Aviso('Este link não está completo. No Microsoft Forms, carreguem em «Recolher respostas» e copiem a ligação inteira.');
  const limpo = 'https://' + u.host + (curto ? u.pathname.replace(/\/$/, '') : '/Pages/ResponsePage.aspx?id=' + n);
  if ((await supa('?select=id&formulario=eq.' + encodeURIComponent(limpo))).some((e) => e.id !== id)) throw new Aviso('Este formulário já é de outra equipa. Cada equipa tem de criar o seu.');
  let para = '', estado = 200;
  try { const r = await fetch(limpo, { redirect: 'manual', signal: AbortSignal.timeout(6000) }); estado = r.status; para = r.headers.get('location') || ''; } catch { /* sem resposta da Microsoft: não impede de guardar */ }
  if (/login\.(microsoftonline|live|windows)\./.test(para)) throw new Aviso('O formulário está fechado: pede para entrar numa conta. Em «Recolher respostas», escolham «Qualquer pessoa pode responder».');
  if (estado === 404 || estado === 410) throw new Aviso('A Microsoft não encontra este formulário. Confirmem se copiaram a ligação inteira.');
  return limpo;
}

export async function validaFormulario(link, id) {
  const t = String(link || '').trim();
  if (!t) throw new Aviso('Falta o link do formulário.');
  if (/^https:\/\/forms\.(office\.com|cloud\.microsoft|microsoft\.com)\//i.test(t)) return validaMicrosoft(t, id);
  if (/^https:\/\/forms\.gle\//.test(t)) throw new Aviso('Este é o link curto. No Google Forms, desliga «Encurtar URL» e copia outra vez.');
  if (/^https:\/\/docs\.google\.com\/forms\/.*\/edit/.test(t)) throw new Aviso('Este é o link de editar, que é só teu. Copia o link para responder: no formulário, carrega na corrente 🔗.');
  const m = t.match(/^https:\/\/docs\.google\.com\/forms\/d\/e\/[A-Za-z0-9_-]{20,}\/viewform/);
  if (!m) throw new Aviso('Este link não é de um formulário. O do Google começa por https://docs.google.com/forms/d/e/ e acaba em /viewform. O da Microsoft começa por https://forms.office.com/ ou https://forms.cloud.microsoft/.');
  const usado = await supa('?select=id&formulario=eq.' + encodeURIComponent(m[0]));
  if (usado.some((e) => e.id !== id)) throw new Aviso('Este formulário já é de outra equipa. Cada equipa tem de criar o seu.');
  // A prova da porta: se o Google pedir para entrar numa conta, os pais não conseguem abrir.
  let porta = 200, para = '';
  try {
    const r = await fetch(m[0], { redirect: 'manual', signal: AbortSignal.timeout(6000) });
    porta = r.status; para = r.headers.get('location') || '';
  } catch { /* sem resposta do Google: não impede de guardar */ }
  if (/accounts\.google\.com|ServiceLogin/.test(para) || porta === 401 || porta === 403) throw new Aviso('O formulário está fechado: pede para entrar numa conta. Em «Publicado» → «Gerir», escolhe «Qualquer pessoa com o link».');
  if (porta === 404 || porta === 410) throw new Aviso('O Google não encontra este formulário. Confirma se copiaste o link inteiro e se o formulário está publicado.');
  if (/closedform/.test(para)) throw new Aviso('O formulário não está a aceitar respostas. Publica-o e tenta outra vez.');
  return m[0];
}

const texto = (v) => String(v ?? '').replace(/\s+/g, ' ').trim().toUpperCase().slice(0, 80);
// Turmas escritas de qualquer maneira («8.º A», «8ºa», «8 A») ficam sempre «8A».
const turma = (v) => String(v || '').toUpperCase().replace(/[\s.ºª°]/g, '').slice(0, 24);
export function leTurmas(t) {
  const fora = String(t || '').split(/[,;]/).flatMap((p) => {
    const m = [...p.matchAll(/(\d{1,2})\s*[.ºª°]*\s*([A-Za-z][A-Za-z0-9-]{0,8})(?=\s|$)/g)];
    return m.length > 1 ? m.map((x) => turma(x[1] + x[2])) : [turma(p)];
  }).filter(Boolean);
  return [...new Set(fora)].slice(0, 120);
}
export function validaEscolas(lista) {
  if (!Array.isArray(lista) || lista.length > 40) throw new Aviso('Lista de escolas inválida.');
  const vistos = new Set();
  return lista.map((x) => {
    const agrupamento = texto(x?.agrupamento);
    if (!agrupamento) throw new Aviso('Falta o nome de um agrupamento.');
    if (vistos.has(agrupamento)) throw new Aviso('O agrupamento «' + agrupamento + '» está repetido.');
    vistos.add(agrupamento);
    const escolas = [], turmas = {}; // cada linha: «ESCOLA», «ESCOLA: 7A, 7B, 8A» ou colada do Excel (escola numa coluna, turma noutra)
    for (const l of (Array.isArray(x.escolas) ? x.escolas : []).slice(0, 600)) {
      const s = String(l ?? '').slice(0, 4000).replace('\t', ':').replace(/\t/g, ','), i = s.indexOf(':'), nome = texto(i < 0 ? s : s.slice(0, i));
      if (!nome) { if (i >= 0 && s.slice(i + 1).trim()) throw new Aviso('Falta o nome da escola antes dos dois pontos.'); continue; }
      if (!escolas.includes(nome)) { if (escolas.length >= 60) throw new Aviso('São escolas a mais num só agrupamento.'); escolas.push(nome); }
      const t = i < 0 ? [] : leTurmas(s.slice(i + 1));
      if (t.length) turmas[nome] = [...new Set([...(turmas[nome] || []), ...t])];
    }
    return Object.keys(turmas).length ? { agrupamento, escolas, turmas } : { agrupamento, escolas };
  });
}
// Um agrupamento pertence a uma só equipa, para os dados não se misturarem.
export async function agrupamentoLivre(escolas, id) {
  const outras = (await supa('?select=id,escolas')).filter((e) => e.id !== id);
  for (const { agrupamento } of escolas)
    if (outras.some((e) => (e.escolas || []).some((a) => chaveAgr(a.agrupamento) === chaveAgr(agrupamento))))
      throw new Aviso('O agrupamento «' + agrupamento + '» já está noutra equipa. Fala com a coordenação do ON-RE@L.');
}
export const responde = (res, f) => f().catch((e) => e instanceof Aviso
  ? res.status(400).json({ erro: e.message })
  : (console.error(e), res.status(502).json({ erro: 'Sem ligação à base de dados. Tenta daqui a pouco.' })));
