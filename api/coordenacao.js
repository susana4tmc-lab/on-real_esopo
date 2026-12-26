// Logins da nossa equipa: criar, mudar a palavra-passe, suspender. Só para quem gere os acessos.
import { quemPede, rest, procura, pessoa, principais, cifra, novaSenha, responde, Aviso, LOGIN, ANTIGOS } from './_equipas.js';

// Três níveis: só o Portal; Portal e Gestão do projeto; e, além disso, gerir os acessos.
const mostra = ({ id, nome, gestao, acessos, ativa }) => ({ id, nome, ativa, nivel: !gestao ? 'portal' : acessos ? 'acessos' : 'gestao' });
const nivel = (n, tem) => {
  if (!['portal', 'gestao', 'acessos'].includes(n)) throw new Aviso('Escolhe onde a pessoa entra.');
  return { gestao: n !== 'portal', ...((tem || n === 'acessos') && { acessos: n === 'acessos' }) };
};

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  return responde(res, async () => {
    const quem = await quemPede(req.headers.authorization);
    if (!quem?.coordenacao || !quem.acessos) return res.status(403).json({ erro: 'Só para quem gere os acessos.' });
    const eu = quem.id.toLowerCase();
    try {
      if (req.method === 'GET') {
        const L = await rest('coordenacao?select=*&order=criado_em.asc'), a = L.find((x) => x.id === ANTIGOS);
        return res.status(200).json({ eu, antigos: !a || a.ativa, pessoas: L.filter((x) => x.id !== ANTIGOS).map(mostra),
          principais: [...new Set(principais().map(([u]) => u.toLowerCase()))].filter((u) => !L.some((x) => x.id === u)) });
      }
      // O cabeçalho próprio impede que outro site faça pedidos com o login guardado no navegador.
      if (req.method !== 'POST' || req.headers['x-onreal'] !== '1') return res.status(405).json({ erro: 'Pedido não permitido' });
      const { acao, ...d } = req.body || {}, id = String(d.id || '').trim().toLowerCase();
      const cria = async (body) => (await rest('coordenacao', { method: 'POST', body }))[0];
      const muda = async (quemE, body) => (await rest('coordenacao?id=eq.' + encodeURIComponent(quemE), { method: 'PATCH', body }))[0];

      if (acao === 'antigos') {
        const ativa = d.ativa === true;
        if (!ativa && !(await rest('coordenacao?select=id&ativa=eq.true')).some((x) => x.id !== ANTIGOS)) throw new Aviso('Primeiro, cria o login de cada colega. Só depois desligas os antigos.');
        if (await pessoa(ANTIGOS)) await muda(ANTIGOS, { ativa }); else await cria({ id: ANTIGOS, nome: 'Logins antigos do Portal', senha: '', gestao: false, ativa });
        return res.status(200).json({ antigos: ativa });
      }
      if (acao === 'criar') {
        const nome = String(d.nome || '').replace(/\s+/g, ' ').trim().slice(0, 80);
        if (nome.length < 2) throw new Aviso('Escreve o nome da pessoa.');
        if (!LOGIN.test(id)) throw new Aviso('O login tem de ter pelo menos três letras ou números, sem espaços nem acentos.');
        if (await pessoa(id)) throw new Aviso('Já existe o login «' + id + '». Escolhe outro.');
        if (await procura(id)) throw new Aviso('O login «' + id + '» é de uma equipa. Escolhe outro.');
        if (principais().some(([u]) => u.toLowerCase() === id)) throw new Aviso('O login «' + id + '» é o principal. Escolhe outro.');
        const senha = novaSenha();
        return res.status(200).json({ pessoa: mostra(await cria({ id, nome, senha: cifra(senha), ...nivel(d.nivel), ativa: true })), senha });
      }
      const p = id !== ANTIGOS && await pessoa(id);
      if (acao === 'senha') {
        const senha = novaSenha();
        if (p) return res.status(200).json({ pessoa: mostra(await muda(id, { senha: cifra(senha) })), senha });
        if (!LOGIN.test(id) || !principais().some(([u]) => u.toLowerCase() === id)) throw new Aviso('Login não encontrado.');
        return res.status(200).json({ pessoa: mostra(await cria({ id, nome: 'Login principal', senha: cifra(senha), ...nivel('acessos'), ativa: true })), senha });
      }
      if (!p) throw new Aviso('Login não encontrado.');
      if (id === eu) throw new Aviso('Este é o login com que entraste. Para o mudares, entra com outro.');
      if (acao === 'ativa') return res.status(200).json({ pessoa: mostra(await muda(id, { ativa: d.ativa === true })) });
      if (acao === 'nivel') return res.status(200).json({ pessoa: mostra(await muda(id, nivel(d.nivel, 'acessos' in p))) });
      throw new Aviso('Ação desconhecida.');
    } catch (e) {
      if (e.status === 400) throw new Aviso('Falta acrescentar a coluna «acessos» no Supabase.');
      if (e.status === 404) throw new Aviso('Falta criar a tabela dos logins no Supabase.');
      throw e;
    }
  });
}
