// Uma equipa. Com o login dela: lê e altera a sua ficha (é o portal que chama).
// Sem login, com ?e=: só o que os pais e as ferramentas já podem ver (nome, formulário e escolas).
import { supa, procura, confere, validaFormulario, validaEscolas, validaOrigem, agrupamentoLivre, responde } from './_equipas.js';

const ficha = ({ id, nome, formulario, escolas }) => ({ id, nome, formulario, escolas });
// Só a própria equipa vê como respondeu. Se a coluna ainda não existir, o portal não faz a pergunta.
const minha = (e) => ({ ...ficha(e), ...('origem' in e && { origem: e.origem }) });

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  return responde(res, async () => {
    const auth = req.headers.authorization || '';
    if (!auth.startsWith('Basic ')) {
      res.setHeader('Access-Control-Allow-Origin', '*'); // as ferramentas estão noutros endereços
      const e = await procura(String(req.query.e || ''));
      return e?.ativa ? res.status(200).json(ficha(e)) : res.status(404).json({ erro: 'Equipa não encontrada' });
    }
    const par = Buffer.from(auth.slice(6), 'base64').toString('utf8'), i = par.indexOf(':');
    const e = await procura(par.slice(0, i).trim().toLowerCase());
    if (!e?.ativa || !confere(par.slice(i + 1).trim(), e.senha)) return res.status(401).json({ erro: 'Login errado ou suspenso' });
    if (req.method === 'GET') return res.status(200).json(minha(e));
    if (req.method !== 'POST') return res.status(405).json({ erro: 'Pedido não permitido' });
    const d = req.body || {}, body = {};
    if ('origem' in d) body.origem = validaOrigem(d.origem);
    if ('formulario' in d) body.formulario = await validaFormulario(d.formulario, e.id);
    if ('escolas' in d) { body.escolas = validaEscolas(d.escolas); await agrupamentoLivre(body.escolas, e.id); }
    if ('origem' in e && !e.origem && !body.origem) return res.status(400).json({ erro: 'Primeiro, digam-nos como conheceram o projeto.' });
    if (!Object.keys(body).length) return res.status(400).json({ erro: 'Nada para guardar' });
    return res.status(200).json(minha((await supa('?id=eq.' + e.id, { method: 'PATCH', body }))[0]));
  });
}
