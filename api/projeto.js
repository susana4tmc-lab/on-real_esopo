// Formações sobre o projeto e textos do relatório do ano letivo. Só para a coordenação.
import { quemPede, rest, responde, Aviso } from './_equipas.js';

const GRUPOS = ['enfermeiros', 'professores', 'educadores', 'psicologos', 'medicos', 'assistentes_sociais', 'assistentes_operacionais', 'outros_saude', 'estudantes', 'outros'];
const texto = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

function valida(d) {
  const data = String(d.data || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || isNaN(new Date(data)) || new Date(data).toISOString().slice(0, 10) !== data || data < '2025-01-01' || data > '2100') throw new Aviso('Escreve a data da formação.');
  if (!['presencial', 'online', 'mista'].includes(d.modalidade)) throw new Aviso('Escolhe presencial, online ou mista.');
  const formandos = {};
  for (const g of GRUPOS) {
    const v = d.formandos?.[g]; if (v === undefined || v === null || v === '') continue;
    const n = Number(v); if (!Number.isInteger(n) || n < 0 || n > 2000) throw new Aviso('O número de formandos tem de ser um número inteiro.');
    if (n) formandos[g] = n;
  }
  // Grupos acrescentados pela coordenação: a chave é «x:» e o nome.
  const extra = Object.entries(d.formandos || {}).filter(([k, v]) => k.startsWith('x:') && v !== '' && v != null);
  if (extra.length > 10) throw new Aviso('São grupos a mais. O máximo é 10 acrescentados.');
  for (const [k, v] of extra) {
    const nome = texto(k.slice(2), 60), n = Number(v);
    if (nome.length < 2) throw new Aviso('Falta o nome de um dos grupos acrescentados.');
    if (!Number.isInteger(n) || n < 0 || n > 2000) throw new Aviso('O número de formandos tem de ser um número inteiro.');
    if (n) formandos['x:' + nome] = (formandos['x:' + nome] || 0) + n;
  }
  if (!Object.keys(formandos).length) throw new Aviso('Escreve quantos formandos houve, pelo menos num grupo.');
  const horas = d.horas === '' || d.horas == null ? null : Number(String(d.horas).replace(',', '.'));
  if (horas !== null && !(horas > 0 && horas <= 200)) throw new Aviso('A duração tem de ser um número de horas.');
  return { data, tema: texto(d.tema, 120) || 'Formação sobre o projeto ON-RE@L', entidade: texto(d.entidade, 120) || null, local: texto(d.local, 120) || null, modalidade: d.modalidade, horas, formandos };
}

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  return responde(res, async () => {
    if (!(await quemPede(req.headers.authorization))?.coordenacao) return res.status(403).json({ erro: 'Só para a coordenação.' });
    try {
      if (req.method === 'GET') return res.status(200).json({ formacoes: await rest('formacoes?select=*&order=data.asc,id.asc'), textos: await rest('relatorios?select=*') });
      if (req.method !== 'POST' || req.headers['x-onreal'] !== '1') return res.status(405).json({ erro: 'Pedido não permitido' });
      const { acao, id, ...d } = req.body || {};
      if (acao === 'textos') {
        if (!/^\d{4}\/\d{4}$/.test(d.ano || '')) throw new Aviso('Ano letivo inválido.');
        const textos = {}; for (const k of ['introducao', 'consideracoes']) if (typeof d.textos?.[k] === 'string') textos[k] = d.textos[k].slice(0, 8000);
        const body = { textos, atualizado_em: new Date().toISOString() }, q = 'relatorios?ano=eq.' + encodeURIComponent(d.ano);
        if (!(await rest(q, { method: 'PATCH', body })).length) await rest('relatorios', { method: 'POST', body: { ano: d.ano, ...body } });
        return res.status(200).json({ guardado: true });
      }
      if (acao === 'criar') return res.status(200).json((await rest('formacoes', { method: 'POST', body: valida(d) }))[0]);
      if (!Number.isInteger(id)) throw new Aviso('Formação não encontrada.');
      if (acao === 'mudar') { const r = await rest('formacoes?id=eq.' + id, { method: 'PATCH', body: valida(d) }); if (!r.length) throw new Aviso('Formação não encontrada.'); return res.status(200).json(r[0]); }
      if (acao === 'apagar') { await rest('formacoes?id=eq.' + id, { method: 'DELETE' }); return res.status(200).json({ apagada: id }); }
      throw new Aviso('Ação desconhecida.');
    } catch (e) {
      if (e.status === 404) throw new Aviso('Falta criar as tabelas das formações e do relatório no Supabase.');
      throw e;
    }
  });
}
