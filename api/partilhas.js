// O que a coordenação partilhou com as equipas. O Portal pede com o login de quem entrou.
import { quemPede, responde } from './_equipas.js';
import { lista, abre } from './_documentos.js';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  return responde(res, async () => {
    if (req.method !== 'GET') return res.status(405).json({ erro: 'Pedido não permitido' });
    if (!(await quemPede(req.headers.authorization))) return res.status(401).json({ erro: 'Login errado ou suspenso' });
    if (req.query?.abrir) return res.status(200).json({ para: await abre(req.query.abrir, true, !!req.query.baixar) });
    const vistos = new Set(); // de cada documento e formato, só a versão partilhada mais recente
    return res.status(200).json((await lista()).filter((d) => d.partilhado && !vistos.has(d.titulo + '|' + d.tipo) && vistos.add(d.titulo + '|' + d.tipo))
      .map(({ k, titulo, ficheiro, tipo, em, categoria }) => ({ k, titulo, tipo, em, categoria, ...(tipo === 'link' ? { link: ficheiro } : { ficheiro }) })));
  });
}
