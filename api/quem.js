// Diz ao Portal e ao Dashboard de quem é o login. Não devolve mais nada.
import { quemPede, pessoa, responde, ANTIGOS } from './_equipas.js';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  return responde(res, async () => {
    if (req.method !== 'GET') return res.status(405).json({ erro: 'Pedido não permitido' });
    const q = await quemPede(req.headers.authorization, true);
    if (q) return res.status(200).json({ tipo: q.recusado ? 'recusado' : q.coordenacao ? 'coordenacao' : q.interno ? 'interno' : 'equipa' });
    const a = await pessoa(ANTIGOS);
    return res.status(200).json({ tipo: a && !a.ativa ? 'recusado' : 'desconhecido' });
  });
}
