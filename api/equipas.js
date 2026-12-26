// Gestão das equipas. Só para a coordenação: protegido pelo login do Dashboard (ver middleware.js).
import { pessoa, quemPede, supa, procura, cifra, novaSenha, paraId, validaFormulario, validaEscolas, validaOrigem, agrupamentoLivre, responde, Aviso, COORDENACAO } from './_equipas.js';

const mostra = ({ senha, ...e }) => ({ ...e, tem_senha: !!senha });

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  return responde(res, async () => {
    const quem = await quemPede(req.headers.authorization);
    if (!quem?.coordenacao) return res.status(403).json({ erro: 'Só para a coordenação.' });
    if (req.method === 'GET') return res.status(200).json((await supa('?select=*&order=criado_em.asc')).map(mostra));
    // O cabeçalho próprio impede que outro site faça pedidos com o login guardado no navegador.
    if (req.method !== 'POST' || req.headers['x-onreal'] !== '1') return res.status(405).json({ erro: 'Pedido não permitido' });
    const { acao, id, ...d } = req.body || {};
    if (['criar', 'senha', 'ativa', 'apagar'].includes(acao) && !quem.acessos) return res.status(403).json({ erro: 'Só quem gere os acessos pode fazer isto.' });

    if (acao === 'criar') {
      const nome = String(d.nome || '').replace(/\s+/g, ' ').trim().slice(0, 80), novo = paraId(nome);
      if (nome.length < 3 || novo.length < 3) throw new Aviso('Escreve o nome da equipa, com pelo menos três letras.');
      if (await procura(novo) || await pessoa(novo)) throw new Aviso('Já existe uma equipa com o login «' + novo + '». Usa um nome diferente.');
      const senha = novaSenha();
      const [e] = await supa('', { method: 'POST', body: { id: novo, nome, senha: cifra(senha) } });
      return res.status(200).json({ equipa: mostra(e), senha });
    }
    const e = await procura(String(id || ''));
    if (!e) throw new Aviso('Equipa não encontrada.');
    const muda = async (body) => mostra((await supa('?id=eq.' + e.id, { method: 'PATCH', body }))[0]);

    if (acao === 'formulario') return res.status(200).json({ equipa: await muda({ formulario: await validaFormulario(d.formulario, e.id) }) });
    if (acao === 'escolas') {
      const escolas = validaEscolas(d.escolas); await agrupamentoLivre(escolas, e.id);
      return res.status(200).json({ equipa: await muda({ escolas }) });
    }
    if (e.id === COORDENACAO) throw new Aviso('A equipa da coordenação não pode ser alterada aqui.');
    if (acao === 'origem') return res.status(200).json({ equipa: await muda({ origem: validaOrigem(d.origem) }) });
    if (acao === 'senha') { const senha = novaSenha(); return res.status(200).json({ equipa: await muda({ senha: cifra(senha) }), senha }); }
    if (acao === 'ativa') return res.status(200).json({ equipa: await muda({ ativa: d.ativa === true }) });
    if (acao === 'apagar') {
      if (e.ativa) throw new Aviso('Suspende a equipa antes de a apagares.');
      await supa('?id=eq.' + e.id, { method: 'DELETE' });
      return res.status(200).json({ apagada: e.id });
    }
    throw new Aviso('Ação desconhecida.');
  });
}
