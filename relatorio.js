// Gestão do projeto: registo de formações e relatório do ano letivo. Só a coordenação vê isto.
// Os números saem das mesmas funções do Dashboard (dashboard.html), para nunca haver dois resultados diferentes.
const GRUPOS = { enfermeiros: 'Enfermeiros', professores: 'Professores', educadores: 'Educadores de infância', psicologos: 'Psicólogos', medicos: 'Médicos', assistentes_sociais: 'Assistentes sociais', assistentes_operacionais: 'Assistentes operacionais e técnicos', outros_saude: 'Outros profissionais de saúde', estudantes: 'Estudantes', outros: 'Outros' };
const MODAL = { presencial: 'Presencial', online: 'Online', mista: 'Mista' };
let formacoes = [], textosRel = {}, projetoErro = 'A carregar…', editaF = null;
const dataPt = d => String(d || '').slice(0, 10).split('-').reverse().join('/');
const somaF = f => Object.values(f.formandos || {}).reduce((a, b) => a + (+b || 0), 0);
const anoDe = d => { const [a, m] = d.split('-').map(Number); return m >= 9 ? a + '/' + (a + 1) : (a - 1) + '/' + a; };
const hoje = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);

async function pedirProjeto(corpo) {
  const r = await fetch('/api/projeto', corpo ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-ONREAL': '1' }, body: JSON.stringify(corpo) } : {});
  const d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.erro || 'Não foi possível. Tenta daqui a pouco.'); return d;
}
async function carregarProjeto() {
  try { const d = await pedirProjeto(); formacoes = d.formacoes.sort((a, b) => a.data.localeCompare(b.data) || a.id - b.id); textosRel = Object.fromEntries(d.textos.map(t => [t.ano, t.textos])); projetoErro = ''; }
  catch (e) { projetoErro = e.message; }
  renderFormacoes(); enchAnos();
}

// ── Formações ──
$e('fo-grupos').innerHTML = Object.entries(GRUPOS).map(([k, t]) => `<label>${t}<input type="number" min="0" max="2000" step="1" inputmode="numeric" data-g="${k}" placeholder="0"></label>`).join('');
const nomeGrupo = k => GRUPOS[k] || k.replace(/^x:/, '');
const gruposDe = f => [...Object.keys(GRUPOS).filter(k => f[k]), ...Object.keys(f).filter(k => !GRUPOS[k] && f[k]).sort()];
function poeExtra(nome = '', n = '') {
  const d = document.createElement('div'); d.className = 'ex';
  d.innerHTML = '<label>Nome do grupo<input class="ex-n" maxlength="60" placeholder="ex.: Técnicos da CPCJ"></label><label>Formandos<input class="ex-q" type="number" min="0" max="2000" step="1" inputmode="numeric" placeholder="0"></label><button type="button" class="limpar-btn">Tirar</button>';
  d.querySelector('.ex-n').value = nome; d.querySelector('.ex-q').value = n; d.querySelector('button').onclick = () => { d.remove(); totalForm(); }; $e('fo-extra').append(d); return d;
}
$e('fo-mais').onclick = () => poeExtra().querySelector('input').focus();
const totalForm = () => { $e('fo-total').textContent = [...document.querySelectorAll('[data-g], .ex-q')].reduce((a, i) => a + (+i.value || 0), 0); };
$e('fo-grupos').oninput = $e('fo-extra').oninput = totalForm;
function preencheF(f) {
  editaF = f ? f.id : null; const F = $e('fo-form'); F.reset(); $e('fo-extra').replaceChildren();
  if (f) { for (const k of ['data', 'tema', 'entidade', 'local', 'modalidade', 'horas']) F.elements[k].value = f[k] ?? ''; document.querySelectorAll('[data-g]').forEach(i => i.value = (f.formandos || {})[i.dataset.g] || ''); Object.entries(f.formandos).filter(([k]) => k.startsWith('x:')).forEach(([k, n]) => poeExtra(k.slice(2), n)); }
  $e('fo-guarda').textContent = f ? 'Guardar alterações' : '+ Registar formação'; $e('fo-larga').hidden = !f; $e('fo-erro').hidden = true; totalForm();
}
$e('fo-larga').onclick = () => preencheF(null);
$e('fo-form').onsubmit = async ev => {
  ev.preventDefault(); const F = ev.target, b = $e('fo-guarda'), d = { acao: editaF ? 'mudar' : 'criar', ...(editaF && { id: editaF }), formandos: {} };
  for (const k of ['data', 'tema', 'entidade', 'local', 'modalidade', 'horas']) d[k] = F.elements[k].value;
  document.querySelectorAll('[data-g]').forEach(i => d.formandos[i.dataset.g] = i.value);
  const ex = [...document.querySelectorAll('.ex')].map(q => [q.querySelector('.ex-n').value.trim(), q.querySelector('.ex-q').value]).filter(([n, q]) => n || q);
  if (ex.some(([n]) => !n)) { $e('fo-erro').textContent = 'Falta o nome de um dos grupos acrescentados.'; $e('fo-erro').hidden = false; return; }
  ex.forEach(([n, q]) => d.formandos['x:' + n] = (+d.formandos['x:' + n] || 0) + (+q || 0));
  b.disabled = true; $e('fo-erro').hidden = true;
  try { await pedirProjeto(d); preencheF(null); await carregarProjeto(); } catch (x) { $e('fo-erro').textContent = x.message; $e('fo-erro').hidden = false; }
  b.disabled = false;
};
function renderFormacoes() {
  const el = $e('fo-lista'); if (projetoErro) { el.innerHTML = `<div class="sem-dados">${esc(projetoErro)}</div>`; return; }
  if (!formacoes.length) { el.innerHTML = '<div class="sem-dados">Ainda não há formações registadas.</div>'; return; }
  el.innerHTML = `<div class="tabela-scroll"><table><thead><tr><th>N.º</th><th>Data</th><th>Formação</th><th>Para quem</th><th>Local</th><th>Modalidade</th><th>Formandos</th><th></th></tr></thead><tbody>` + formacoes.map((f, i) => `<tr><td>${i + 1}</td><td>${dataPt(f.data)}</td><td>${esc(f.tema)}${f.horas ? ' (' + String(f.horas).replace('.', ',') + ' h)' : ''}</td><td>${esc(f.entidade || '—')}</td><td>${esc(f.local || '—')}</td><td>${MODAL[f.modalidade]}</td><td><b>${somaF(f)}</b><br><small>${gruposDe(f.formandos).map(k => esc(nomeGrupo(k)) + ': ' + f.formandos[k]).join('<br>')}</small></td><td><button type="button" class="limpar-btn" data-ed="${f.id}">Corrigir</button> <button type="button" class="limpar-btn" data-ap="${f.id}">Apagar</button></td></tr>`).reverse().join('') + '</tbody></table></div>';
}
$e('fo-lista').onclick = async ev => {
  const b = ev.target.closest('button'); if (!b) return; const f = formacoes.find(x => x.id === +(b.dataset.ed || b.dataset.ap));
  if (b.dataset.ed) { preencheF(f); $e('fo-form').scrollIntoView({ block: 'start' }); return; }
  if (!confirm(`Apagar a formação de ${dataPt(f.data)}, com ${plural(somaF(f), 'formando', 'formandos')}? Não se pode desfazer.`)) return;
  try { await pedirProjeto({ acao: 'apagar', id: f.id }); if (editaF === f.id) preencheF(null); await carregarProjeto(); } catch (x) { alert(x.message); }
};

// ── Relatório ──
const introPadrao = ano => `O ON-RE@L é um projeto da Equipa de Saúde Escolar da Unidade de Cuidados na Comunidade de Loures (ULS Loures-Odivelas, E.P.E.) para a prevenção dos riscos associados ao uso da internet por crianças e adolescentes, em contexto escolar. Segue a metodologia de investigação-ação. O diagnóstico, realizado através da pedagogia da narrativa, mostrou que a problemática considerada mais importante pelos alunos era o grooming, o que orientou o desenho das intervenções.

Há uma intervenção para cada etapa: «Contos, Capas e Carapaças», no 1.º ciclo; «O Fazedor e a Ampulheta», no 2.º ciclo; e «A Cena do Chá», no 3.º ciclo, no ensino secundário e com encarregados de educação. Todas têm por base a Taxonomia ON-RE@L, com 12 famílias de manobras de pressão, e incluem avaliação em dois momentos.

O projeto foi classificado como Boa Prática em Saúde Escolar em 2026. Este relatório apresenta a sua atividade e os seus resultados no ano letivo de ${ano}.`;

function enchAnos() {
  const s = $e('re-ano'), v = s.value, A = new Set([anoDe(hoje())]);
  for (const l of Object.values(todos)) l.forEach(r => { const d = r.data_sessao || r.criado_em || r.created_at; if (/^\d{4}-\d{2}/.test(d || '')) A.add(anoDe(d)); });
  formacoes.forEach(f => A.add(anoDe(f.data)));
  s.replaceChildren(...[...A].sort().reverse().map(a => new Option(a, a))); s.value = [...A].includes(v) ? v : anoDe(hoje());
  poeTextos();
}
function poeTextos() { const a = $e('re-ano').value, t = textosRel[a] || {}; $e('re-intro').value = t.introducao ?? introPadrao(a); $e('re-cons').value = t.consideracoes ?? ''; renderRelatorio(); }
$e('re-ano').onchange = poeTextos;
$e('re-intro').oninput = $e('re-cons').oninput = () => { $e('re-guardado').textContent = 'Textos por guardar.'; renderRelatorio(); };
$e('re-guarda').onclick = async ev => {
  const b = ev.currentTarget, ano = $e('re-ano').value, textos = { introducao: $e('re-intro').value, consideracoes: $e('re-cons').value }; b.disabled = true;
  try { await pedirProjeto({ acao: 'textos', ano, textos }); textosRel[ano] = textos; $e('re-guardado').textContent = '✓ Textos guardados.'; } catch (x) { $e('re-guardado').textContent = x.message; }
  b.disabled = false;
};

const m1 = l => { const x = l.filter(v => v !== null && !isNaN(v)); return x.length ? Math.round(x.reduce((a, b) => a + b, 0) / x.length * 10) / 10 : null; };
const num = v => v === null || v === undefined ? '—' : String(v).replace('.', ',');
const pc = v => v === null || v === undefined || v === '' ? '—' : num(v) + '%';
const man = v => num(v) + (v === 1 ? ' manobra' : ' manobras');
const pts = v => v === null ? '—' : (v > 0 ? '+' : '') + num(v);

// Os números do ano letivo.
function numerosDoAno(ano) {
  const [a, b] = ano.split('/'), ini = a + '-09-01', fim = b + '-08-31';
  const dia = r => (r.data_sessao || r.criado_em || r.created_at || '').slice(0, 10), noAno = r => dia(r) >= ini && dia(r) <= fim;
  const D = Object.fromEntries(Object.keys(dados).map(k => [k, (todos[k] || []).filter(noAno)]));
  const semEE = l => l.filter(r => !ehEE(r)), quiz = D.quiz.filter(r => !ehRepeticao(r));
  const cont = contaAlunos(D), pais = paisPorSessao(D.cha, D.quiz);
  const ciclos = [[cont.g, semEE(D.grelhas)], [cont.f, semEE([...D.assertivas, ...D.frases])], [cont.c3, [...semEE(D.cha), ...semEE(quiz)]]];
  const v = x => String(x || '').replace('—', '').trim(), escolasDe = l => new Set(l.filter(r => v(r.escola)).map(r => chaveAgr(r.agrupamento) + '|' + chaveAgr(r.escola)));
  const agrDe = l => new Set(l.map(r => chaveAgr(r.agrupamento)).filter(k => k && k !== '—' && k !== 'OUTRO' && !k.startsWith('SEM AGRUPAMENTO')));
  const nota = ciclos.flatMap(([, l]) => l);
  // resultados
  const anc = ancoraPorTurma(semEE(D.grelhas)).filter(x => x.dif !== null);
  const g = n => semEE(D.grelhas).filter(r => sessaoGrelha(r) === n), sensEsp = l => ({ n: l.length, s: media(l.map(sensGrelha)), e: media(l.map(espGrelha)) });
  const tipo = t => { const x = statsPor(semEE(D.frases), 'tipo').find(p => p.label === t); return x ? x.pct : null; }, M2 = reconhecimentoM1(semEE(D.assertivas)), pct = z => z.n ? Math.round(z.ok / z.n * 100) : null;
  const escolha = statsPor(semEE(D.assertivas), 'tipo').filter(x => x.label !== 'respeito').reduce((z, x) => ({ n: z.n + x.n, ok: z.ok + x.ok }), { n: 0, ok: 0 });
  const cha = l => { const p = paresCha(l.filter(r => r.momento === 'PRE'), l.filter(r => r.momento === 'POS')); return { ...(indicadoresPares(p) || { n: 0 }), pre: m1(p.map(([x]) => x.total_identificadas || 0)), pos: m1(p.map(([, y]) => y.total_identificadas || 0)) }; };
  const quizN = l => { let s = 0, sn = 0, e = 0, en = 0; l.forEach(r => Object.values(r.respostas && typeof r.respostas === 'object' ? r.respostas : {}).forEach(q => { const f = famQuiz(q); if (ehSemPressao(f)) { en++; if (q.correto) e++; } else if (f) { sn++; if (q.correto) s++; } })); return { n: l.length, s: sn ? Math.round(s / sn * 100) : null, e: en ? Math.round(e / en * 100) : null }; };
  // Ganhos manobra a manobra: em quantas sessões (com antes e depois) cada manobra foi nomeada.
  const manobras = l => { const p = paresCha(l.filter(r => r.momento === 'PRE'), l.filter(r => r.momento === 'POS')); return MANOBRAS_CHA.map(([k, nome]) => ({ nome, n: p.length, a: p.filter(([q]) => q[k]).length, d: p.filter(([, q]) => q[k]).length })).sort((q, w) => w.d - q.d || w.a - q.a); };
  // Quiz por família (sem a pergunta que mistura três famílias, tal como no Dashboard).
  const quizFam = l => { const z = {}; l.forEach(r => Object.values(r.respostas && typeof r.respostas === 'object' ? r.respostas : {}).forEach(q => { const f = famQuiz(q); if (!f || ehSemPressao(f) || FORA_DAS_BARRAS.includes(f)) return; z[f] = z[f] || { n: 0, ok: 0 }; z[f].n++; if (q.correto) z[f].ok++; })); return Object.entries(z).map(([f, q]) => ({ f, n: q.n, p: Math.round(q.ok / q.n * 100) })).sort((q, w) => w.p - q.p); };
  // Fazedor por família: reconhecer que há pressão, nos dois módulos.
  const fz = {}, junta = (l, m, certo) => l.filter(temRespostas).forEach(r => r.respostas.forEach(i => { if (blocoDe(i) !== 'monitorizacao' || i.tipo === 'respeito' || i.tipo === 'engano' || (m === 'd' && !('sem_pressao' in i))) return; famsRef(i).forEach(f => { f = f || '—'; fz[f] = fz[f] || { a: { n: 0, ok: 0 }, d: { n: 0, ok: 0 } }; fz[f][m].n++; if (certo(i)) fz[f][m].ok++; }); }));
  junta(semEE(D.frases), 'a', i => i.correto); junta(semEE(D.assertivas), 'd', i => !i.sem_pressao);
  const fazFam = Object.entries(fz).map(([f, q]) => ({ f, a: pct(q.a), d: pct(q.d), na: q.a.n, nd: q.d.n })).sort((q, w) => (w.d ?? w.a ?? 0) - (q.d ?? q.a ?? 0));
  const situacoes = [1, 2].flatMap(n => ['s1', 's2', 's3', 's4'].map(q => { const alvo = GRELHA_CFG[n].alvo.includes(q); return { sessao: GRELHA_CFG[n].nome, t: GRELHA_CFG[n].rotulo[q].replace(/^S\d — /, ''), alvo, p: media(g(n).map(r => (alvo ? pctAlerta : pctVerde)(r, q))) }; })).filter(q => q.p !== null);
  // equipas e formações
  const eq = equipas.filter(e => e.id !== 'loures' && (e.criado_em || '').slice(0, 10) <= fim), novas = eq.filter(e => (e.criado_em || '').slice(0, 10) >= ini);
  const F = formacoes.filter(f => f.data >= ini && f.data <= fim), grupos = {}; F.forEach(f => Object.entries(f.formandos).forEach(([k, n]) => grupos[k] = (grupos[k] || 0) + n));
  const porEquipa = [...new Set([...equipas.map(e => e.id)])].map(id => { const so = Object.fromEntries(Object.keys(D).map(k => [k, D[k].filter(r => equipaDoRegisto(k, r) === id)])), c = contaAlunos(so), l = [...so.grelhas, ...so.assertivas, ...so.frases, ...so.cha, ...so.quiz.filter(r => !ehRepeticao(r))].filter(r => !ehEE(r)); return { nome: nomeEquipa(id), agr: agrDe(l).size, esc: escolasDe(l).size, tur: c.g.turmas + c.f.turmas + c.c3.turmas, alu: c.g.total + c.f.total + c.c3.total, pais: paisPorSessao(so.cha, so.quiz).total }; }).filter(x => x.tur || x.pais);
  return { ini, fim, ano, D, ciclos: ciclos.map(([c, l]) => ({ ...c, escolas: escolasDe(l).size })), total: cont.g.total + cont.f.total + cont.c3.total, turmas: cont.g.turmas + cont.f.turmas + cont.c3.turmas, semN: cont.g.semN + cont.f.semN + cont.c3.semN, escolas: escolasDe(nota).size, semEscola: nota.filter(r => !v(r.escola)).length, agr: agrDe(nota).size, pais,
    interesse: Object.entries(SESSAO_MAIL).map(([k, t]) => [t, D.interesse.filter(r => r.sessao === k).length]), nInteresse: D.interesse.length, anc, s1: sensEsp(g(1)), s2: sensEsp(g(2)),
    m1: { n: semEE(D.frases).filter(temRespostas).length, p: tipo('pressao'), r: tipo('respeito') }, m2: { n: semEE(D.assertivas).filter(temRespostas).length, p: pct(M2.pressao), r: pct(M2.respeito), a: pct(escolha) },
    man: manobras(semEE(D.cha)), manEE: manobras(D.cha.filter(ehEE)), qf: quizFam(semEE(quiz)), qfEE: quizFam(quiz.filter(ehEE)), qEE: quizN(quiz.filter(ehEE)), fazFam, situacoes, cha: cha(semEE(D.cha)), chaEE: cha(D.cha.filter(ehEE)), qc: quizN(semEE(quiz).filter(ehColetivo)), qi: quizN(semEE(quiz).filter(r => !ehColetivo(r))), eq, novas, F, grupos, porEquipa };
}

const lista = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l.at(-1) : l[0] || '';
// Tabela e leitura das manobras nomeadas antes e depois do filme. quem = «turma» ou «sessão».
function ganhosManobras(M, B, um, varios) {
  const n = M[0].n, dif = q => q.d - q.a, meio = q => q.d * 2 >= n;
  B.push({ cab: ['Manobra', 'Nomeada antes', 'Nomeada depois', 'Ganho'], L: M.map(q => [q.nome, `${q.a} de ${n}`, `${q.d} de ${n}`, (dif(q) > 0 ? '+' : '') + dif(q)]) });
  const max = Math.max(...M.map(dif)), g = M.filter(q => dif(q) === max), rec = M.filter(meio), fal = M.filter(q => q.d && !meio(q)), nun = M.filter(q => !q.d), min = q => q.nome.replace(/^./, c => c.toLowerCase());
  const F = [max > 0 ? `Maior ganho: ${lista(g.map(min))}.` : 'Nenhuma manobra foi nomeada em mais sessões no fim do que no início.'];
  if (rec.length) F.push(`Reconhecidas no fim em pelo menos metade das ${varios}: ${lista(rec.map(min))}.`);
  if (fal.length) F.push(`Reconhecidas em menos de metade: ${lista(fal.map(min))}.`);
  if (nun.length) F.push(`Não reconhecidas em nenhuma ${um}: ${lista(nun.map(min))}.`);
  F.forEach(p => B.push({ p }));
}
// O relatório em blocos: serve para o ecrã e para o Word.
function blocosDoRelatorio(ano, intro, cons) {
  const x = numerosDoAno(ano), B = [], h = t => B.push({ h: t }), p = t => B.push({ p: t }), t = (cab, L, tot) => B.push({ cab, L, tot }), textoLivre = v => v.split(/\n\s*\n|\n/).map(q => q.trim()).filter(Boolean).forEach(p);
  const parcial = hoje() < x.fim;
  B.push({ sub: `Ano letivo ${ano} · dados de ${dataPt(x.ini)} a ${dataPt(parcial ? hoje() : x.fim)}` + (parcial ? ' (ano letivo em curso)' : '') });
  h('1. Introdução'); textoLivre(intro);
  h('2. Abrangência');
  if (!x.turmas && !x.pais.sessoes) p('Ainda não há sessões registadas neste ano letivo.');
  else {
    p(`O projeto abrangeu ${plural(x.total, 'aluno', 'alunos')} de ${plural(x.turmas, 'turma', 'turmas')}, em ${plural(x.escolas, 'escola', 'escolas')} de ${plural(x.agr, 'agrupamento', 'agrupamentos')}` + (x.pais.sessoes ? `, e ${plural(x.pais.total, 'encarregado de educação', 'encarregados de educação')}, em ${plural(x.pais.sessoes, 'sessão', 'sessões')}.` : '.'));
    t(['Ciclo de ensino', 'Escolas', 'Turmas', 'Alunos'], ['1.º ciclo', '2.º ciclo', '3.º ciclo e secundário'].map((c, i) => [c, x.ciclos[i].escolas, x.ciclos[i].turmas, x.ciclos[i].total]), ['Total', x.escolas, x.turmas, x.total]);
    if (x.escolas < x.ciclos.reduce((a, c) => a + c.escolas, 0)) p('Uma escola com mais do que um ciclo conta uma só vez no total.');
    if (x.porEquipa.length > 1) t(['Equipa', 'Agrupamentos', 'Escolas', 'Turmas', 'Alunos', 'Enc. de educação'], x.porEquipa.map(e => [e.nome, e.agr, e.esc, e.tur, e.alu, e.pais]));
    if (x.semN) p(`${plural(x.semN, 'turma não tem', 'turmas não têm')} o número de alunos registado, pelo que esses alunos não entram no total.`);
    if (x.semEscola) p(`${plural(x.semEscola, 'registo não indica', 'registos não indicam')} a escola e não ${x.semEscola === 1 ? 'entra' : 'entram'} na contagem de escolas.`);
  }
  h('3. Interesse dos encarregados de educação');
  if (x.nInteresse) { p(`Nos e-mails enviados às famílias depois das sessões, houve ${plural(x.nInteresse, 'registo', 'registos')} de interesse em sessões para encarregados de educação.`); t(['E-mail da sessão', 'Registos de interesse'], x.interesse, ['Total', x.nInteresse]); p('O registo é anónimo. A mesma família pode ter respondido em mais do que uma sessão.'); }
  else p('Não há registos de interesse neste ano letivo.');
  h('4. Resultados');
  const S = [];
  if (x.anc.length) { const m = x.anc.filter(q => q.dif > 0).length; S.push(['1.º ciclo', 'Sinal de alerta na mesma situação', pc(m1(x.anc.map(q => q.a1))), pc(m1(x.anc.map(q => q.a2))), pts(m1(x.anc.map(q => q.dif))) + ' p.p.']); }
  if (x.m1.p !== null && x.m2.p !== null) S.push(['2.º ciclo', 'Pressão reconhecida', pc(x.m1.p), pc(x.m2.p), pts(x.m2.p - x.m1.p) + ' p.p.']);
  if (x.cha.n) S.push(['3.º ciclo e secundário', 'Manobras nomeadas, em média', num(x.cha.pre), num(x.cha.pos), pts(Math.round((x.cha.pos - x.cha.pre) * 10) / 10)]);
  if (x.chaEE.n) S.push(['Encarregados de educação', 'Manobras nomeadas, em média', num(x.chaEE.pre), num(x.chaEE.pos), pts(Math.round((x.chaEE.pos - x.chaEE.pre) * 10) / 10)]);
  if (S.length) { B.push({ h2: 'Ganhos entre os dois momentos' }); t(['Grupo', 'O que se mede', '1.º momento', '2.º momento', 'Diferença'], S); if (S.some(l => /p\.p\./.test(l[4]))) p('p.p. = pontos percentuais.'); }
  let algum = false; const r = (n, f) => { if (n) { algum = true; f(); } };
  r(x.s1.n + x.s2.n, () => { B.push({ h2: '1.º ciclo: «Contos, Capas e Carapaças»' });
    t(['Sessão', 'Registos', 'Reconhecem o perigo', 'Reconhecem o que é seguro'], [['A Raposa e o Corvo', x.s1.n, pc(x.s1.s), pc(x.s1.e)], ['O Nome Secreto', x.s2.n, pc(x.s2.s), pc(x.s2.e)]]);
    p(x.anc.length ? `Na situação igual nas duas sessões, em ${plural(x.anc.length, 'turma', 'turmas')} com as duas, a percentagem média de alunos que deram sinal de alerta passou de ${pc(m1(x.anc.map(q => q.a1)))} para ${pc(m1(x.anc.map(q => q.a2)))} (${pts(m1(x.anc.map(q => q.dif)))} pontos percentuais).` : 'Ainda não há turmas com as duas sessões, pelo que não é possível comparar os dois momentos.');
    if (x.anc.length) { const c = f => x.anc.filter(f).length; p(`Nessa situação, ${plural(c(q => q.dif > 0), 'turma melhorou', 'turmas melhoraram')}, ${plural(c(q => q.dif === 0), 'ficou igual', 'ficaram iguais')} e ${plural(c(q => q.dif < 0), 'desceu', 'desceram')}.`); }
    t(['Sessão', 'Situação da ficha', 'Resposta esperada', 'Reconhecida por'], x.situacoes.map(q => [q.sessao, q.t, q.alvo ? 'alerta' : 'segura', pc(q.p) + ' dos alunos'])); });
  r(x.m1.n + x.m2.n, () => { B.push({ h2: '2.º ciclo: «O Fazedor e a Ampulheta»' });
    t(['Indicador', 'Módulo 1 (primeiro momento)', 'Módulo 2 (segundo momento)'], [['Sessões com respostas', x.m1.n, x.m2.n], ['Pressão reconhecida', pc(x.m1.p), pc(x.m2.p)], ['Frases respeitadoras reconhecidas', pc(x.m1.r), pc(x.m2.r)], ['Escolha da resposta assertiva', 'não se aplica', pc(x.m2.a)]]);
    if (x.fazFam.length) { t(['Família de manobras', 'Módulo 1', 'Módulo 2', 'Diferença'], x.fazFam.map(q => [q.f, pc(q.a), pc(q.d), q.a === null || q.d === null ? '—' : pts(q.d - q.a) + ' p.p.'])); const b = x.fazFam.filter(q => q.d !== null), a = b.filter(q => q.d >= 50), f = b.filter(q => q.d < 50); if (a.length) p(`Reconhecidas como pressão, no segundo momento, em pelo menos metade das respostas: ${lista(a.map(q => q.f))}.`); if (f.length) p(`Reconhecidas em menos de metade, a reforçar: ${lista(f.map(q => q.f))}.`); }
    p('Os dois módulos usam frases diferentes das mesmas famílias de manobras. Contam só as frases do bloco de monitorização.'); });
  r(x.D.cha.some(q => !ehEE(q)) || x.qc.n || x.qi.n, () => { B.push({ h2: '3.º ciclo e secundário: «A Cena do Chá»' });
    p(x.cha.n ? `Em ${plural(x.cha.n, 'sessão', 'sessões')} com registo antes e depois, as turmas nomearam em média ${man(x.cha.pre)} na primeira visualização do filme e ${num(x.cha.pos)} na segunda. Em média, ${man(x.cha.novas)} ${x.cha.novas === 1 ? 'foi nomeada' : 'foram nomeadas'} só na segunda.` : 'Ainda não há sessões com registo antes e depois do filme.');
    if (x.cha.n) ganhosManobras(x.man, B, 'turma', 'turmas');
    if (x.qc.n || x.qi.n) t(['Quiz Radar', 'Registos', 'Reconhecem a pressão', 'Reconhecem a ausência de pressão'], [['Coletivo (por turma)', x.qc.n, pc(x.qc.s), pc(x.qc.e)], ['Individual', x.qi.n, pc(x.qi.s), pc(x.qi.e)]]);
    if (x.qf.length) { t(['Família de manobras, no Quiz Radar', 'Respostas certas'], x.qf.map(q => [q.f, pc(q.p) + ` (${q.n} ${q.n === 1 ? 'resposta' : 'respostas'})`])); p('O Quiz Radar faz-se uma só vez, depois da dramatização. Por isso, mostra o que foi reconhecido, e não um ganho.'); } });
  r(x.pais.sessoes, () => { B.push({ h2: 'Encarregados de educação: «A Cena do Chá»' }); p(x.chaEE.n ? `Em ${plural(x.chaEE.n, 'sessão', 'sessões')} com registo antes e depois, os participantes nomearam em média ${man(x.chaEE.pre)} na primeira visualização e ${num(x.chaEE.pos)} na segunda.` : 'Ainda não há sessões com registo antes e depois do filme.');
    if (x.chaEE.n) ganhosManobras(x.manEE, B, 'sessão', 'sessões');
    if (x.qEE.n) { t(['Quiz Radar com encarregados de educação', 'Respostas certas'], [...x.qfEE.map(q => [q.f, pc(q.p) + ` (${q.n} ${q.n === 1 ? 'resposta' : 'respostas'})`])]); } });
  if (!algum) p('Ainda não há resultados registados neste ano letivo.');
  else p('Os resultados são descritivos. Comparam as mesmas turmas em dois momentos, sem grupo de controlo.');
  h('5. Equipas que aderiram ao projeto'); const via = (l, k) => l.filter(e => (e.origem || '') === k).length;
  if (x.eq.length) {
    p(`Aderiram ao projeto ${plural(x.novas.length, 'equipa nova', 'equipas novas')} neste ano letivo, ${via(x.novas, 'boas-praticas')} em resultado da divulgação das Boas Práticas em Saúde Escolar. Desde o início, são ${plural(x.eq.length, 'equipa', 'equipas')}, além da equipa da UCC Loures.`);
    t(['Como conheceram o projeto', 'Neste ano letivo', 'Desde o início'], [...Object.entries(ORIGENS), ['', 'Ainda não entraram no portal']].map(([k, q]) => [q, via(x.novas, k), via(x.eq, k)]).filter((l, i) => i < 5 || l[2]), ['Total', x.novas.length, x.eq.length]);
    if (x.novas.length) p('Equipas novas: ' + x.novas.map(e => e.nome).join('; ') + '.');
  } else p('Até ao momento, não aderiram outras equipas.');
  h('6. Formação sobre o projeto');
  if (x.F.length) { const tot = x.F.reduce((a, f) => a + somaF(f), 0);
    p(`Foram realizadas ${plural(x.F.length, 'formação', 'formações')}, com ${plural(tot, 'formando', 'formandos')}.`);
    t(['N.º', 'Data', 'Formação', 'Local', 'Modalidade', 'Formandos'], x.F.map((f, i) => [i + 1, dataPt(f.data), f.tema + (f.entidade ? ' — ' + f.entidade : ''), f.local || '—', MODAL[f.modalidade], somaF(f)]));
    t(['Formandos por grupo', 'N.º'], gruposDe(x.grupos).map(k => [nomeGrupo(k), x.grupos[k]]), ['Total', tot]); }
  else p('Não há formações registadas neste ano letivo.');
  h('7. Considerações da coordenação'); if (cons.trim()) textoLivre(cons); else B.push({ falta: 'Por escrever.' });
  h('Nota sobre os dados'); p('Os dados são recolhidos pelas ferramentas do projeto, sem elementos que identifiquem os alunos ou os encarregados de educação. Cada turma conta uma só vez, com o maior número de alunos registado. As repetições do Quiz Radar feitas fora da sessão não entram nas contagens.');
  p(`Relatório criado a partir do portal ON-RE@L a ${dataPt(hoje())}.`);
  return B;
}
const LOGO_RAZAO = 0.279, TIT = 'ON-RE@L: Relatório do ano letivo', ASSINA = 'Equipa de Saúde Escolar · UCC Loures · ULS Loures-Odivelas, E.P.E.';
const pronto = () => projetoErro || (Object.keys(dados).some(k => !Array.isArray(todos[k])) ? 'Os dados não carregaram todos. Atualiza a página antes de criares o relatório.' : '');
function renderRelatorio() {
  const erro = pronto(); $e('re-word').disabled = !!erro; if (erro) { $e('re-ver').innerHTML = `<div class="sem-dados">${esc(erro)}</div>`; return; }
  const c = (v, i, tag = 'td') => `<${tag}${i ? ' class="n"' : ''}>${esc(v)}</${tag}>`;
  $e('re-ver').innerHTML = `<h2>${TIT}</h2>` + blocosDoRelatorio($e('re-ano').value, $e('re-intro').value, $e('re-cons').value).map(b => b.sub ? `<p class="sub">${esc(b.sub)}<br>${ASSINA}</p>` : b.h ? `<h3>${esc(b.h)}</h3>` : b.h2 ? `<h4>${esc(b.h2)}</h4>` : b.p ? `<p>${esc(b.p)}</p>` : b.falta ? `<p class="falta">⚠️ ${b.falta} Escreve o texto na caixa «Considerações», em cima.</p>`
    : `<div class="tabela-scroll"><table><thead><tr>${b.cab.map((v, i) => c(v, i, 'th')).join('')}</tr></thead><tbody>${b.L.map(l => `<tr>${l.map((v, i) => c(v, i)).join('')}</tr>`).join('')}${b.tot ? `<tr class="tot">${b.tot.map((v, i) => c(v, i)).join('')}</tr>` : ''}</tbody></table></div>`).join('');
}
async function criaWord() {
  if (!window.docx) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/ler/docx.js'; s.onload = ok; s.onerror = () => no(Error('Sem ligação. Tenta outra vez.')); document.head.append(s); });
  const X = window.docx, ano = $e('re-ano').value, R = (t, o = {}) => new X.TextRun({ text: String(t), ...o }), larg = 9354;
  const cel = (v, w, i, o = {}) => new X.TableCell({ width: { size: w, type: X.WidthType.DXA }, verticalAlign: 'center', margins: { top: 60, bottom: 60, left: 100, right: 100 }, ...(o.fundo && { shading: { type: X.ShadingType.CLEAR, fill: o.fundo, color: 'auto' } }), children: [new X.Paragraph({ keepNext: !!o.junto, spacing: { before: 0, after: 0 }, children: [R(v, { bold: o.bold, color: o.cor, size: 20 })] })] });
  const logo = await (await fetch('/ler/logo.png')).arrayBuffer().catch(() => null), corpo = [];
  if (logo) corpo.push(new X.Paragraph({ spacing: { after: 160, line: 240, lineRule: X.LineRuleType.AUTO }, children: [new X.ImageRun({ type: 'png', data: logo, transformation: { width: 210, height: Math.round(210 * LOGO_RAZAO) }, altText: { name: 'ON-RE@L', title: 'ON-RE@L', description: 'Logótipo do projeto ON-RE@L' } })] }));
  corpo.push(new X.Paragraph({ heading: X.HeadingLevel.TITLE, children: [R(TIT)] }));
  for (const b of blocosDoRelatorio(ano, $e('re-intro').value, $e('re-cons').value)) {
    if (b.sub) corpo.push(new X.Paragraph({ children: [R(b.sub, { color: '555555' })], spacing: { after: 40 } }), new X.Paragraph({ children: [R(ASSINA, { color: '555555' })] }));
    else if (b.h || b.h2) corpo.push(new X.Paragraph({ heading: b.h ? X.HeadingLevel.HEADING_1 : X.HeadingLevel.HEADING_2, children: [R(b.h || b.h2)] }));
    else if (b.p || b.falta) corpo.push(new X.Paragraph({ children: [R(b.p || '[' + b.falta + ']', b.falta ? { highlight: 'yellow' } : {})] }));
    else {
      const P = b.cab.map((c, i) => Math.max(5, ...[c, ...b.L.map(l => l[i])].map(v => Math.min(34, Math.max(...String(v).split(' ').map(q => q.length + 2), String(v).length * 0.6))))), s = P.reduce((a, c) => a + c, 0), w = P.map(v => Math.floor(v / s * larg)); w[0] += larg - w.reduce((a, c) => a + c, 0);
      const linha = (l, o = {}, cab) => new X.TableRow({ tableHeader: !!cab, cantSplit: true, children: l.map((v, i) => cel(v, w[i], i, o)) }), bd = { style: X.BorderStyle.SINGLE, size: 4, color: 'BFA6DF' };
      corpo.push(new X.Table({ width: { size: larg, type: X.WidthType.DXA }, columnWidths: w, borders: { top: bd, bottom: bd, left: bd, right: bd, insideHorizontal: bd, insideVertical: bd }, rows: [linha(b.cab, { bold: true, cor: 'FFFFFF', fundo: '4A148C', junto: true }, true), ...b.L.map((l, i) => linha(l, { junto: b.L.length < 15 && (b.tot || i < b.L.length - 1) })), ...(b.tot ? [linha(b.tot, { bold: true, fundo: 'F1EDF7' })] : [])] }), new X.Paragraph({ spacing: { before: 0, after: 80 }, children: [] }));
    }
  }
  const tit = (size, before, after, color = '4A148C') => ({ run: { font: 'Calibri', size, bold: true, color }, paragraph: { spacing: { before, after }, keepNext: true } });
  const doc = new X.Document({ creator: 'Projeto ON-RE@L · UCC Loures', title: TIT + ' ' + ano, language: { value: 'pt-PT' }, styles: { default: { document: { run: { font: 'Calibri', size: 23 }, paragraph: { spacing: { after: 140, line: 276, lineRule: X.LineRuleType.AUTO } } }, title: tit(40, 0, 80), heading1: tit(28, 320, 120), heading2: tit(24, 220, 100, '2D3A84') } },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1276, bottom: 1276, left: 1276, right: 1276 } } }, footers: { default: new X.Footer({ children: [new X.Paragraph({ alignment: X.AlignmentType.CENTER, children: [new X.TextRun({ size: 18, color: '666666', children: ['Projeto ON-RE@L · Saúde Escolar · ', X.PageNumber.CURRENT, ' de ', X.PageNumber.TOTAL_PAGES] })] })] }) }, children: corpo }] });
  const a = document.createElement('a'); a.href = URL.createObjectURL(await X.Packer.toBlob(doc)); a.download = 'ON-REAL_Relatorio_' + ano.replace('/', '-') + '.docx'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
$e('re-word').onclick = async ev => { const b = ev.currentTarget; b.disabled = true; try { await criaWord(); } catch (x) { console.error(x); alert('Não foi possível criar o Word. ' + (x.message || '')); } b.disabled = false; };
