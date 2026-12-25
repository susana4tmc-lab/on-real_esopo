// Gestão do projeto → Documentos. Os ficheiros ficam numa pasta privada; só a coordenação os abre (api/documentos.js).
const DO_CAT = { base: 'Taxonomia e manuais', dados: 'Análise de dados', novidades: 'Notícias, artigos e congressos', dgs: 'DGS e divulgação', outros: 'Outros documentos' };
const DO_TIPO = { pdf: 'PDF', docx: 'Word', doc: 'Word', xlsx: 'Excel', xls: 'Excel', pptx: 'PowerPoint', ppt: 'PowerPoint', png: 'Imagem', jpg: 'Imagem', jpeg: 'Imagem', link: 'Link' };
let doDocs = [], doFila = [];
async function pedeDocs(corpo) {
  const r = await fetch('/api/documentos', corpo ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-ONREAL': '1' }, body: JSON.stringify(corpo) } : {});
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || 'Não foi possível. Tenta daqui a pouco.');
  return d;
}
const doErro = m => { $e('do-erro').textContent = m || ''; $e('do-erro').hidden = !m; };
const doData = d => new Date(d.em).toLocaleDateString('pt-PT');
const doFormato = d => DO_TIPO[d.tipo] || d.tipo;
// Pelo nome do ficheiro, propõe o nome do documento e o sítio. A pessoa pode mudar.
function doPropoe(f) {
  const n = f.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/taxonomia/.test(n)) return ['Taxonomia ON-RE@L', 'base'];
  if (/manual/.test(n)) return /dgs/.test(n) ? ['Manual do Facilitador, versão DGS', 'dgs'] : ['Manual do Facilitador', 'base'];
  if (/relatorio.*explicado/.test(n)) return ['Exemplo de relatório explicado', 'dados'];
  if (/guia.*interpreta/.test(n)) return ['Guia de Interpretação dos Dados', 'dados'];
  if (/resumo/.test(n)) return ['Resumo do projeto', 'dgs'];
  if (/logotipo|imagem_dgs/.test(n)) return [/roxo/.test(n) ? 'Logótipo, fundo roxo' : 'Logótipo, fundo claro', 'dgs'];
  const t = f.replace(/\.[^.]+$/, '').replace(/_+/g, ' ').replace(/\s+/g, ' ').trim(), igual = doDocs.find(d => d.titulo.toLowerCase() === t.toLowerCase());
  return [t, igual ? igual.categoria : 'outros'];
}
// Uma versão nova de um documento partilhado já vem marcada para partilhar.
const doJa = (t, nome) => { const x = doDocs.find(d => d.titulo === t && DO_TIPO[d.tipo] === DO_TIPO[nome.split('.').pop().toLowerCase()]); return !!x && x.partilhado; };
function doEscolhidos(ficheiros, titulo, categoria) {
  doErro(); $e('do-ok').textContent = '';
  const maus = ficheiros.filter(f => !DO_TIPO[f.name.split('.').pop().toLowerCase()] || /\.link$/i.test(f.name) || !f.size || f.size > 45 * 1024 * 1024);
  doFila.push(...ficheiros.filter(f => !maus.includes(f)).map(f => { const [t, c] = titulo ? [titulo, categoria] : doPropoe(f.name); return { f, t, c, p: doJa(t, f.name) }; }));
  if (maus.length) doErro('Não posso guardar: ' + maus.map(f => f.name).join(', ') + '. Só PDF, Word, Excel, PowerPoint ou imagem, até 45 MB.');
  doLinhas();
}
function doLinhas() {
  $e('do-form').hidden = !doFila.length;
  $e('do-linhas').innerHTML = doFila.map((x, i) => `<div class="do-l" data-i="${i}"><b>${esc(x.f.name)}</b><label>Nome do documento<input data-t maxlength="100" required list="do-nomes" value="${esc(x.t)}"></label><label>Onde fica<select data-c>${Object.entries(DO_CAT).map(([k, t]) => `<option value="${k}"${k === x.c ? ' selected' : ''}>${t}</option>`).join('')}</select></label><label class="ck"><input type="checkbox" data-p${x.p ? ' checked' : ''}> Partilhar com as equipas</label><button type="button" class="limpar-btn" data-tira>Tirar</button></div>`).join('')
    + `<datalist id="do-nomes">${[...new Set(doDocs.map(d => d.titulo))].map(t => `<option value="${esc(t)}">`).join('')}</datalist>`;
}
$e('do-linhas').addEventListener('input', e => { const l = e.target.closest('.do-l'), x = l && doFila[l.dataset.i]; if (!x) return; if ('p' in e.target.dataset) x.p = e.target.checked; else if ('t' in e.target.dataset) x.t = e.target.value; else x.c = e.target.value; });
$e('do-linhas').addEventListener('click', e => { if ('tira' in e.target.dataset) { doFila.splice(e.target.closest('.do-l').dataset.i, 1); doLinhas(); } });
let doPara = null; // «Pôr versão nova» num documento: o nome já está escolhido
$e('do-abre-link').onclick = () => { $e('do-link').hidden = !$e('do-link').hidden; doErro(); if (!$e('do-link').hidden) $e('do-link').elements.link.focus(); };
$e('do-link').onsubmit = async e => {
  e.preventDefault(); doErro(); const f = e.target, b = f.querySelector('.filtrar-btn'); b.disabled = true; $e('do-ok').textContent = '';
  try { await pedeDocs({ acao: 'link', link: f.elements.link.value, titulo: f.elements.titulo.value, categoria: f.elements.categoria.value, partilhado: f.elements.partilhado.checked }); f.reset(); f.hidden = true; $e('do-ok').textContent = '✓ Link guardado'; await carregaDocs(); }
  catch (x) { doErro(x.message); }
  b.disabled = false;
};
$e('do-escolhe').onclick = () => { doPara = null; $e('do-fich').click(); };
$e('do-fich').onchange = e => { doEscolhidos([...e.target.files], ...(doPara || [])); e.target.value = ''; doPara = null; $e('do-cx').scrollIntoView({ block: 'start' }); };
$e('do-cancela').onclick = () => { doFila = []; doErro(); doLinhas(); };
const doLarga = $e('do-larga');
// Um ficheiro largado ao lado da caixa não faz sair da página.
['dragover', 'drop'].forEach(t => $e('p-docs').addEventListener(t, e => { e.preventDefault(); doLarga.classList.toggle('sobre', t === 'dragover'); if (t === 'drop') { const f = [...e.dataTransfer.files]; if (f.length) doEscolhidos(f); } }));
$e('p-docs').addEventListener('dragleave', () => doLarga.classList.remove('sobre'));
$e('do-form').onsubmit = async e => {
  e.preventDefault(); doErro(); const b = $e('do-guarda'), total = doFila.length; let feitos = 0; b.disabled = true;
  try {
    while (doFila.length) {
      const x = doFila[0]; $e('do-ok').textContent = `A guardar ${feitos + 1} de ${total}: ${x.f.name}`;
      const p = await pedeDocs({ acao: 'preparar', ficheiro: x.f.name, titulo: x.t, categoria: x.c, tamanho: x.f.size, partilhado: x.p });
      let r; try { r = await fetch(p.para, { method: 'PUT', headers: { 'Content-Type': p.tipo }, body: x.f, credentials: 'omit' }); } catch { r = { ok: false }; }
      if (!r.ok) throw new Error('Não foi possível guardar «' + x.f.name + '». Tenta outra vez.');
      doFila.shift(); feitos++;
    }
    $e('do-ok').textContent = feitos === 1 ? '✓ Documento guardado' : '✓ ' + feitos + ' documentos guardados';
  } catch (x) { doErro(x.message); $e('do-ok').textContent = feitos ? '✓ Guardados: ' + feitos + ' de ' + total : ''; }
  b.disabled = false; doLinhas(); if (feitos) await carregaDocs();
};
async function carregaDocs() {
  try { doDocs = await pedeDocs(); doMostra(); } catch (e) { $e('do-lista').innerHTML = '<div class="sem-dados">' + esc(e.message) + '</div>'; }
}
function doMostra() {
  // PDF e imagens abrem no navegador; Word e Excel abrem no visor.html; PowerPoint e formatos antigos só se descarregam.
  const abre = d => d.tipo === 'link' ? esc(d.ficheiro) : /^(pdf|png|jpe?g)$/.test(d.tipo) ? '/api/documentos?abrir=' + encodeURIComponent(d.k) : /^(docx|xlsx?)$/.test(d.tipo) ? '/visor.html?de=documentos#' + encodeURIComponent(d.k) : '';
  const lig = (d, antigo) => `<div class="do-f">${abre(d) ? `<a href="${abre(d)}" target="_blank" rel="noopener noreferrer">Abrir ${doFormato(d).replace('Link', 'página').replace('Imagem', 'imagem')}</a>` : ''}${d.tipo === 'link' ? '' : `<a class="${abre(d) ? 'bx' : ''}" href="/api/documentos?abrir=${encodeURIComponent(d.k)}&amp;baixar=1" aria-label="Descarregar ${esc(d.ficheiro)}">⬇ Descarregar${abre(d) ? '' : ' ' + doFormato(d)}</a>`}<button type="button" class="pt${d.partilhado ? ' sim' : ''}" data-p="${esc(d.k)}" aria-pressed="${d.partilhado}">${d.partilhado ? '📣 Partilhado' : '🔒 Só coordenação'}</button><small>${esc(d.ficheiro)} · ${antigo ? 'guardado' : 'atualizado'} a ${doData(d)}</small><button type="button" class="x" data-x="${esc(d.k)}" aria-label="Apagar ${esc(d.ficheiro)}">Apagar</button></div>`;
  $e('do-lista').innerHTML = Object.entries(DO_CAT).map(([c, nome]) => {
    const g = new Map(); // a lista vem da mais recente para a mais antiga
    doDocs.filter(d => (DO_CAT[d.categoria] ? d.categoria : 'outros') === c).forEach(d => g.set(d.titulo, [...(g.get(d.titulo) || []), d]));
    if (!g.size) return '';
    return `<h2 class="do-t">${nome}</h2><div class="do-gr">` + [...g].sort((a, b) => a[0].localeCompare(b[0], 'pt')).map(([t, L]) => {
      const atuais = L.filter((d, i) => L.findIndex(x => doFormato(x) === doFormato(d)) === i), velhos = L.filter(d => !atuais.includes(d));
      return `<section class="do-c"><h3>${esc(t)}</h3>${atuais.map(d => lig(d)).join('')}${velhos.length ? `<details><summary>Versões anteriores (${velhos.length})</summary>${velhos.map(d => lig(d, true)).join('')}</details>` : ''}${atuais.every(d => d.tipo === 'link') ? '' : `<button type="button" class="nv" data-nv="${esc(t)}" data-c="${c}">↻ Pôr versão nova</button>`}</section>`;
    }).join('') + '</div>';
  }).join('') || '<div class="sem-dados">Ainda não há documentos.</div>';
}
$e('do-lista').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.nv) { doPara = [b.dataset.nv, b.dataset.c]; $e('do-fich').click(); return; }
  if (b.dataset.p) {
    const d = doDocs.find(x => x.k === b.dataset.p); if (!d) return;
    if (!confirm(d.partilhado ? 'Deixar de partilhar «' + d.titulo + '»? As outras equipas deixam de o ver. Quem já o descarregou fica com ele.' : 'Partilhar «' + d.titulo + '» (' + doFormato(d) + ') com as outras equipas? Passam a vê-lo no Portal, em Novidades, e podem descarregá-lo.')) return;
    b.disabled = true; doErro();
    try { await pedeDocs({ acao: 'partilhar', k: d.k, partilhado: !d.partilhado }); await carregaDocs(); } catch (x) { doErro(x.message); b.disabled = false; $e('do-cx').scrollIntoView({ block: 'start' }); }
    return;
  }
  const d = doDocs.find(x => x.k === b.dataset.x); if (!d || !confirm('Apagar «' + d.ficheiro + '»? Deixa de existir para todos e não se pode recuperar.')) return;
  b.disabled = true; doErro();
  try { await pedeDocs({ acao: 'apagar', k: d.k }); await carregaDocs(); } catch (x) { doErro(x.message); b.disabled = false; $e('do-cx').scrollIntoView({ block: 'start' }); }
};
