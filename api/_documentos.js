// Funções comuns dos documentos (Gestão do projeto) e das partilhas (Portal).
import { Aviso, armazem } from './_equipas.js';

export const PASTA = 'documentos';
export const CATEGORIAS = ['base', 'dados', 'novidades', 'dgs', 'outros'];
export const TIPOS = {
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', doc: 'application/msword', xls: 'application/vnd.ms-excel', ppt: 'application/vnd.ms-powerpoint',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};
export const MAXIMO = 45 * 1024 * 1024;
const NOME = /^\d{17}_[A-Za-z0-9_-]{4,900}\.[a-z]{3,4}$/;
export const texto = (v, n) => [...String(v ?? '').replace(/[\s\u0000-\u001f]+/g, ' ').trim()].slice(0, n).join('');
const aberto = new Set(['pdf', 'png', 'jpg', 'jpeg']); // abrem no navegador; os outros descarregam-se

export function le(o) {
  if (!NOME.test(o.name)) return null;
  try {
    const [categoria, titulo, ficheiro, p] = JSON.parse(Buffer.from(o.name.slice(18, o.name.lastIndexOf('.')), 'base64url').toString('utf8'));
    const t = o.name;
    return { k: t, categoria, titulo, ficheiro, partilhado: p === 1, tipo: t.slice(t.lastIndexOf('.') + 1), em: `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}T${t.slice(8, 10)}:${t.slice(10, 12)}:${t.slice(12, 14)}Z`, tamanho: o.metadata?.size || 0 };
  } catch { return null; }
}
export async function lista() {
  try {
    return (await armazem('object/list/' + PASTA, { method: 'POST', body: { prefix: '', limit: 1000, offset: 0, sortBy: { column: 'name', order: 'desc' } } })).map(le).filter(Boolean);
  } catch (e) { if (e.status === 400 || e.status === 404) return []; throw e; } // a pasta cria-se ao inserir o primeiro documento
}

// O nome guardado: data e hora, e o resto em código. A partilha também vai no nome, por isso mudá-la é mudar o nome.
export const nomeDe = (quando, { categoria, titulo, ficheiro, partilhado, tipo }) =>
  quando + '_' + Buffer.from(JSON.stringify([categoria, titulo, ficheiro, partilhado ? 1 : 0])).toString('base64url') + '.' + tipo;
export async function abre(k, soPartilhados, baixar) {
  const d = typeof k === 'string' && le({ name: k });
  if (!d || d.tipo === 'link' || (soPartilhados && !d.partilhado)) throw new Aviso('Documento não encontrado.');
  let r;
  try { r = await armazem('object/sign/' + PASTA + '/' + k, { method: 'POST', body: { expiresIn: 60 } }); } catch (e) { if (e.status === 400 || e.status === 404) throw new Aviso('Este documento já não está disponível. Atualiza a página.'); throw e; }
  return armazem.base + r.signedURL + (aberto.has(d.tipo) && !baixar ? '' : '&download=' + encodeURIComponent(d.ficheiro));
}
