// Lê os dados do Supabase no servidor, com a chave secreta.
// A coordenação recebe tudo. Uma equipa só recebe os registos das suas escolas: os outros nem saem do servidor.
import { quemPede, supa, chaveAgr } from './_equipas.js';

// Só é acessível depois do login (ver middleware.js).
// A chave fica na variável de ambiente SUPABASE_SECRET_KEY do Vercel — nunca no código.

const SUPA = 'https://mpqxovtheecoqbermucw.supabase.co';

// Só estas tabelas podem ser pedidas (lista fechada).
const TABELAS = {
  grelhas:    '/rest/v1/grelhas?select=*&order=criado_em.desc',
  assertivas: '/rest/v1/fazedor_assertivas?select=*&order=criado_em.desc',
  frases:     '/rest/v1/fazedor_frases?select=*&order=criado_em.desc',
  quiz:       '/rest/v1/quiz_radar?select=*&order=criado_em.desc',
  cha:        '/rest/v1/cena_cha_nomeacao?select=*&order=created_at.desc',
  interesse:  '/rest/v1/interesse_pais?select=*&order=criado_em.desc',
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  let quem;
  try { quem = await quemPede(req.headers.authorization); } catch (e) { console.error(e); return res.status(502).json({ erro: 'Sem ligação à base de dados' }); }
  if (!quem?.coordenacao && !quem?.equipa) return res.status(401).json({ erro: 'Login errado ou suspenso' });
  const eq = quem.equipa;
  if (req.query.tabela === 'eu') return res.status(200).json(eq ? { equipa: { id: eq.id, nome: eq.nome, escolas: eq.escolas || [] } } : { coordenacao: true, acessos: quem.acessos });

  const caminho = Object.hasOwn(TABELAS, String(req.query.tabela)) && TABELAS[req.query.tabela];
  if (!caminho) return res.status(400).json({ erro: 'Tabela desconhecida' });

  const chave = (process.env.SUPABASE_SECRET_KEY || '').trim();
  if (!chave) return res.status(500).json({ erro: 'SUPABASE_SECRET_KEY não configurada' });

  const headers = { apikey: chave };
  if (chave.startsWith('eyJ')) headers.Authorization = 'Bearer ' + chave; // chave antiga "service_role"

  try {
    // O Supabase devolve no máximo um certo número de linhas por pedido (1000 por defeito):
    // pede-se em páginas até vir uma vazia, para não ficarem registos de fora sem aviso.
    let r, corpo, linhas = [];
    for (let i = 0; i < 100; i++) {
      r = await fetch(SUPA + caminho + '&limit=1000&offset=' + linhas.length, { headers });
      corpo = await r.text();
      const pagina = r.ok ? JSON.parse(corpo) : null;
      if (!Array.isArray(pagina)) break;
      linhas = linhas.concat(pagina);
      corpo = JSON.stringify(linhas);
      if (!pagina.length) break;
    }
    if (eq) {
      if (!r.ok) return res.status(502).json({ erro: 'Sem ligação ao Supabase' });
      let meu = (x) => x.equipa === eq.id; // interesse dos pais: a equipa vai escrita no registo
      if (req.query.tabela !== 'interesse') {
        // Se um agrupamento estiver em duas equipas, é da mais antiga, tal como no Dashboard.
        const dono = new Map();
        for (const e of await supa('?select=id,escolas&order=criado_em.asc')) for (const a of e.escolas || []) { const k = chaveAgr(a.agrupamento); if (!dono.has(k)) dono.set(k, e.id); }
        const sem = chaveAgr('SEM AGRUPAMENTO (' + eq.id + ')');
        meu = (x) => { const k = chaveAgr(x.agrupamento); return !!k && k !== 'OUTRO' && k !== '—' && (dono.get(k) === eq.id || k === sem); };
      }
      corpo = JSON.stringify(JSON.parse(corpo).filter(meu));
    }
    res.status(r.status).setHeader('Content-Type', 'application/json').send(corpo);
  } catch (e) {
    res.status(502).json({ erro: 'Sem ligação ao Supabase' });
  }
}
