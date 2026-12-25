// Documentos do projeto: taxonomia, manuais, guias. Só para a coordenação.
// Os ficheiros ficam numa pasta privada do Supabase (Storage). O nome guardado leva a data, a categoria, o título e o nome do ficheiro.
import { quemPede, responde, Aviso, armazem } from './_equipas.js';
import { PASTA, CATEGORIAS, TIPOS, MAXIMO, texto, le, lista, abre, nomeDe } from './_documentos.js';

const agora = () => new Date().toISOString().replace(/\D/g, '').slice(0, 17);
// A pasta privada cria-se sozinha, da primeira vez.
async function comPasta(faz) {
  try { return await faz(); } catch (e) {
    if (e.status !== 400 && e.status !== 404) throw e;
    await armazem('bucket', { method: 'POST', body: { id: PASTA, name: PASTA, public: false } }).catch((x) => { if (x.status !== 400 && x.status !== 409) throw x; });
    return faz();
  }
}

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  return responde(res, async () => {
    if (!(await quemPede(req.headers.authorization))?.coordenacao) return res.status(403).json({ erro: 'Só para a coordenação.' });
    if (req.method === 'GET') {
      const k = req.query?.abrir;
      if (!k) return res.status(200).json(await lista());
      if (req.query.url) return res.status(200).json({ para: await abre(k) }); // para o visor.html
      res.setHeader('Location', await abre(k, false, !!req.query.baixar));
      res.setHeader('Referrer-Policy', 'no-referrer');
      return res.status(302).send('');
    }
    if (req.method !== 'POST' || req.headers['x-onreal'] !== '1') return res.status(405).json({ erro: 'Pedido não permitido' });
    const { acao, ...d } = req.body || {};
    if (acao === 'preparar') {
      const partilhado = d.partilhado === true, ficheiro = texto(d.ficheiro, 120), titulo = texto(d.titulo, 100), tipo = (ficheiro.match(/\.([A-Za-z]{3,4})$/)?.[1] || '').toLowerCase();
      if (!titulo) throw new Aviso('Falta o nome do documento.');
      if (!TIPOS[tipo]) throw new Aviso('Este tipo de ficheiro não é aceite. Usa PDF, Word, Excel, PowerPoint ou imagem.');
      if (!CATEGORIAS.includes(d.categoria)) throw new Aviso('Escolhe onde fica o documento.');
      if (!(d.tamanho > 0)) throw new Aviso('O ficheiro está vazio.');
      if (d.tamanho > MAXIMO) throw new Aviso('O ficheiro é grande de mais. O máximo é 45 MB.');
      const k = nomeDe(agora(), { categoria: d.categoria, titulo, ficheiro, partilhado, tipo });
      const pede = () => armazem('object/upload/sign/' + PASTA + '/' + k, { method: 'POST', body: {} });
      const r = await comPasta(pede);
      return res.status(200).json({ k, para: armazem.base + r.url, tipo: TIPOS[tipo] });
    }
    // Uma notícia ou página da internet: guarda-se só o endereço.
    if (acao === 'link') {
      const titulo = texto(d.titulo, 100); let u;
      try { u = new URL(String(d.link || '').trim()); } catch { /* fica por definir */ }
      if (!titulo) throw new Aviso('Falta o nome.');
      if (!u || !['https:', 'http:'].includes(u.protocol) || u.username || u.href.length > 400) throw new Aviso('Copia o endereço completo da página. Começa por https://');
      if (!CATEGORIAS.includes(d.categoria)) throw new Aviso('Escolhe onde fica.');
      const k = nomeDe(agora(), { categoria: d.categoria, titulo, ficheiro: u.href, partilhado: d.partilhado === true, tipo: 'link' });
      await comPasta(() => armazem('object/' + PASTA + '/' + k, { method: 'POST', body: { link: u.href } }));
      return res.status(200).json({ k });
    }
    if (acao === 'partilhar') {
      const x = le({ name: String(d.k || '') }); if (!x) throw new Aviso('Documento não encontrado.');
      const k = nomeDe(x.k.slice(0, 17), { ...x, partilhado: d.partilhado === true });
      if (k !== x.k) try { await armazem('object/move', { method: 'POST', body: { bucketId: PASTA, sourceKey: x.k, destinationKey: k } }); } catch (e) { if (e.status === 400 || e.status === 404) throw new Aviso('Este documento já não está disponível. Atualiza a página.'); throw e; }
      return res.status(200).json({ k });
    }
    if (acao === 'apagar') {
      if (!le({ name: String(d.k || '') })) throw new Aviso('Documento não encontrado.');
      await armazem('object/' + PASTA, { method: 'DELETE', body: { prefixes: [d.k] } });
      return res.status(200).json({ apagado: d.k });
    }
    throw new Aviso('Ação desconhecida.');
  });
}
