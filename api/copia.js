// Recebe uma cópia guardada no computador (quando o envio falhou numa sessão) e põe-na no sítio certo.
// Não aceita a mesma sessão duas vezes: compara com o que já lá está.
import { Aviso, responde } from './_equipas.js';

const SUPA = 'https://mpqxovtheecoqbermucw.supabase.co/rest/v1/';
const TABELAS = { grelhas: 'criado_em', fazedor_assertivas: 'criado_em', fazedor_frases: 'criado_em', quiz_radar: 'criado_em', cena_cha_nomeacao: null };
const igual = (v) => v === null || v === undefined || v === '' ? '' : Array.isArray(v) ? '[' + v.map(igual).join() + ']'
  : typeof v === 'object' ? '{' + Object.keys(v).sort().map((k) => k + ':' + igual(v[k])).join() + '}' : String(v);

async function pede(caminho, body) {
  const chave = (process.env.SUPABASE_SECRET_KEY || '').trim();
  const headers = { apikey: chave, 'Content-Type': 'application/json', Prefer: 'return=minimal' };
  if (chave.startsWith('eyJ')) headers.Authorization = 'Bearer ' + chave;
  return fetch(SUPA + caminho, { method: body ? 'POST' : 'GET', headers, body: body && JSON.stringify(body) });
}

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*'); // quem chama é o portal, que está noutro endereço
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).send('');
  return responde(res, async () => {
    if (req.method !== 'POST') return res.status(405).json({ erro: 'Pedido não permitido' });
    const { tabela, corpo, em } = req.body || {};
    if (!Object.hasOwn(TABELAS, tabela) || !corpo || typeof corpo !== 'object' || Array.isArray(corpo)) throw new Aviso('Este ficheiro não é uma cópia do ON-RE@L.');
    const chaves = Object.keys(corpo);
    if (chaves.length > 80 || chaves.some((k) => !/^[a-z0-9_]{1,40}$/.test(k) || ['id', 'criado_em', 'created_at'].includes(k)) || JSON.stringify(corpo).length > 400000) throw new Aviso('Este ficheiro não é uma cópia do ON-RE@L.');
    if (!corpo.agrupamento || !corpo.turma) throw new Aviso('Falta o agrupamento ou a turma nesta cópia.');
    const quando = new Date(em), agora = Date.now();
    if (isNaN(quando) || quando > agora + 864e5 || quando < agora - 400 * 864e5) throw new Aviso('A data desta cópia não é válida.');

    const r = await pede(tabela + '?select=*&agrupamento=eq.' + encodeURIComponent(corpo.agrupamento) + '&turma=eq.' + encodeURIComponent(corpo.turma));
    if (!r.ok) throw new Error('Supabase ' + r.status);
    // O quiz não guarda a data da sessão: só é a mesma se tiver sido registado no mesmo dia da cópia ou depois.
    const repetida = (await r.json()).some((x) => chaves.every((k) => !(k in x) || igual(x[k]) === igual(corpo[k]))
      && (corpo.data_sessao || !x.criado_em || new Date(x.criado_em) > quando.getTime() - 432e5));
    if (repetida) throw new Aviso('Estes dados já estão no Dashboard. Não foi enviado nada.');

    const novo = { ...corpo };
    if (TABELAS[tabela]) novo[TABELAS[tabela]] = quando.toISOString(); // conta na data em que a sessão foi registada
    for (let i = 0; i < 6; i++) {
      const p = await pede(tabela, novo);
      if (p.ok) return res.status(200).json({ enviado: true });
      const falta = ((await p.json().catch(() => ({}))).message || '').match(/Could not find the '([a-z0-9_]+)' column/); // coluna que a tabela ainda não tem
      if (!falta || !(falta[1] in novo)) throw new Error('Supabase ' + p.status);
      delete novo[falta[1]];
    }
    throw new Error('Supabase: colunas em falta');
  });
}
