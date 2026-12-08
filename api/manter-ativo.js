// Mantém o projeto Supabase ativo (o plano gratuito pausa projetos com pouca atividade durante 7 dias).
// É chamado automaticamente pelo Vercel duas vezes por dia (ver vercel.json).
// Faz uma consulta mínima a cada tabela do projeto e não devolve dados nenhuns.
// Há uma segunda via, independente do Vercel: .github/workflows/manter-supabase-ativo.yml

const SUPA = 'https://mpqxovtheecoqbermucw.supabase.co';
const TABELAS = ['grelhas', 'fazedor_assertivas', 'fazedor_frases', 'quiz_radar', 'cena_cha_nomeacao'];

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  // Opcional: se existir a variável CRON_SECRET no Vercel, só o próprio Vercel pode chamar esta rota.
  const segredo = process.env.CRON_SECRET;
  if (segredo && req.headers.authorization !== `Bearer ${segredo}`) {
    return res.status(401).json({ ok: false });
  }

  const chave = (process.env.SUPABASE_SECRET_KEY || '').trim();
  if (!chave) return res.status(500).json({ ok: false, erro: 'SUPABASE_SECRET_KEY não configurada' });
  const headers = { apikey: chave };
  if (chave.startsWith('eyJ')) headers.Authorization = 'Bearer ' + chave;

  const resultado = {};
  await Promise.all(TABELAS.map(async (t) => {
    try {
      const r = await fetch(`${SUPA}/rest/v1/${t}?select=*&limit=1`, { headers });
      resultado[t] = r.status;
    } catch (e) {
      resultado[t] = 'sem ligação';
    }
  }));
  const ok = Object.values(resultado).some((s) => s === 200);
  return res.status(ok ? 200 : 502).json({ ok, tabelas: resultado, quando: new Date().toISOString() });
}
