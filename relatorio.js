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
$e('re-ano').onchange = poeTextos; $e('re-anexo').onchange = $e('re-exp').onchange = () => renderRelatorio();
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
  // Guia de interpretação: a sessão piloto do Fazedor (6.º A, 26/11/2026) conta na abrangência, mas não nos resultados.
  const piloto = r => normTurma(r.turma) === '6A' && dia(r) === '2026-11-26', nPiloto = [...D.frases, ...D.assertivas].filter(piloto).length;
  const FR = semEE(D.frases).filter(r => !piloto(r)), AS = semEE(D.assertivas).filter(r => !piloto(r));
  const cont = contaAlunos(D), pais = paisPorSessao(D.cha, D.quiz);
  const ciclos = [[cont.g, semEE(D.grelhas)], [cont.f, semEE([...D.assertivas, ...D.frases])], [cont.c3, [...semEE(D.cha), ...semEE(quiz)]]];
  const v = x => String(x || '').replace('—', '').trim(), escolasDe = l => new Set(l.filter(r => v(r.escola)).map(r => chaveAgr(r.agrupamento) + '|' + chaveAgr(r.escola)));
  const agrDe = l => new Set(l.map(r => chaveAgr(r.agrupamento)).filter(k => k && k !== '—' && k !== 'OUTRO' && !k.startsWith('SEM AGRUPAMENTO')));
  const nota = ciclos.flatMap(([, l]) => l);
  // resultados
  const anc = ancoraPorTurma(semEE(D.grelhas)).filter(x => x.dif !== null);
  const g = n => semEE(D.grelhas).filter(r => sessaoGrelha(r) === n), sensEsp = l => ({ n: l.length, s: media(l.map(sensGrelha)), e: media(l.map(espGrelha)) });
  const tipo = t => { const x = statsPor(FR, 'tipo').find(p => p.label === t); return x ? x.pct : null; }, M2 = reconhecimentoM1(AS), pct = z => z.n ? Math.round(z.ok / z.n * 100) : null;
  const escolha = statsPor(AS, 'tipo').filter(x => x.label !== 'respeito').reduce((z, x) => ({ n: z.n + x.n, ok: z.ok + x.ok }), { n: 0, ok: 0 });
  const cha = l => { const p = paresCha(l.filter(r => r.momento === 'PRE'), l.filter(r => r.momento === 'POS')); return { ...(indicadoresPares(p) || { n: 0 }), pre: m1(p.map(([x]) => x.total_identificadas || 0)), pos: m1(p.map(([, y]) => y.total_identificadas || 0)), dif: m1(p.map(([q, y]) => (y.total_identificadas || 0) - (q.total_identificadas || 0))) }; };
  const quizN = l => { let s = 0, sn = 0, e = 0, en = 0; l.forEach(r => Object.values(r.respostas && typeof r.respostas === 'object' ? r.respostas : {}).forEach(q => { const f = famQuiz(q); if (ehSemPressao(f)) { en++; if (q.correto) e++; } else if (f) { sn++; if (q.correto) s++; } })); return { n: l.length, s: sn ? Math.round(s / sn * 100) : null, e: en ? Math.round(e / en * 100) : null }; };
  // Ganhos manobra a manobra: em quantas sessões (com antes e depois) cada manobra foi nomeada.
  const manobras = l => { const p = paresCha(l.filter(r => r.momento === 'PRE'), l.filter(r => r.momento === 'POS')); return MANOBRAS_CHA.map(([k, nome]) => ({ nome, n: p.length, a: p.filter(([q]) => q[k]).length, d: p.filter(([, q]) => q[k]).length })).sort((q, w) => w.d - q.d || w.a - q.a); };
  // Quiz: individual, coletivo e encarregados de educação sempre à parte. As opções mudaram a 31/10/2026: as duas versões não se misturam.
  const antiga = r => (r.criado_em || '').slice(0, 10) < '2026-10-31';
  const quizE = l0 => { const nova = l0.filter(r => !antiga(r)), l = nova.length ? nova : l0, z = {}, conf = {};
    l.forEach(r => Object.values(r.respostas && typeof r.respostas === 'object' ? r.respostas : {}).forEach(q => { const fam = famQuiz(q);
      if (Array.isArray(q.opcoes_corretas) && Array.isArray(q.opcoes_selecionadas)) q.opcoes_selecionadas.filter(o => !q.opcoes_corretas.includes(o)).forEach(o => { const k = o + '|' + q.opcoes_corretas.join(' + '); conf[k] = (conf[k] || 0) + 1; });
      if (!fam || ehSemPressao(fam) || FORA_DAS_BARRAS.includes(fam)) return; z[fam] = z[fam] || { n: 0, ok: 0 }; z[fam].n++; if (q.correto) z[fam].ok++; }));
    return { ...quizN(l), fam: z, filme: manobrasFilme(l).itens, media: l.length ? Math.round(l.reduce((a, r) => a + (r.pontuacao || 0) / (r.total || 1) * 100, 0) / l.length) : null, incompletos: l.filter(r => (r.total || 0) < QUIZ_N).length, conf: Object.entries(conf).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 5), velhos: l0.length - nova.length, fora: nova.length ? l0.length - nova.length : 0 }; };
  const QC = quizE(semEE(quiz).filter(ehColetivo)), QI = quizE(semEE(quiz).filter(r => !ehColetivo(r))), QE = quizE(quiz.filter(ehEE));
  // A mesma turma nos dois modos: coletivo menos a média dos individuais.
  const porT = {}; semEE(quiz).filter(r => !antiga(r)).forEach(r => { const k = kEsc(r); (porT[k] = porT[k] || { c: [], i: [] })[ehColetivo(r) ? 'c' : 'i'].push((r.pontuacao || 0) / (r.total || 1) * 100); });
  const doisModos = Object.values(porT).filter(q => q.c.length && q.i.length).map(q => q.c.reduce((a, b) => a + b, 0) / q.c.length - q.i.reduce((a, b) => a + b, 0) / q.i.length);
  // Fazedor, Módulo 1: matriz de confusão e posição no bloco. Módulo 2: quando foi feito, emoções e frases mais falhadas.
  const mat = {}, pos = { a: { n: 0, ok: 0 }, b: { n: 0, ok: 0 } }, falh = {};
  FR.filter(temRespostas).forEach(r => { const bl = r.respostas.filter(i => blocoDe(i) === 'monitorizacao'); bl.forEach((i, n) => { mat[i.tipo] = mat[i.tipo] || { pressao: 0, engano: 0, respeito: 0 }; if (i.escolhido in mat[i.tipo]) mat[i.tipo][i.escolhido]++; if (bl.length >= 21) { const z = pos[n < 10 ? 'a' : 'b']; z.n++; if (i.correto) z.ok++; } }); });
  [['Módulo 1', FR], ['Módulo 2', AS]].forEach(([m, l]) => l.filter(temRespostas).forEach(r => r.respostas.filter(i => blocoDe(i) === 'monitorizacao' && i.frase).forEach(i => { const k = m + '|' + i.frase; falh[k] = falh[k] || { n: 0, mal: 0 }; falh[k].n++; if (!i.correto) falh[k].mal++; })));
  const maisFalhadas = Object.entries(falh).filter(([, q]) => q.n > 1 && q.mal * 2 > q.n).sort((a, b) => b[1].mal / b[1].n - a[1].mal / a[1].n || b[1].n - a[1].n).slice(0, 8);
  const emo = {}; AS.forEach(r => Object.entries(r.emocoes || {}).forEach(([e, n]) => emo[e] = (emo[e] || 0) + (+n || 0)));
  const diaM1 = {}; FR.forEach(r => (diaM1[kEsc(r)] = diaM1[kEsc(r)] || []).push(dia(r))); const comM1 = AS.filter(r => diaM1[kEsc(r)]), mesmoDia = comM1.filter(r => diaM1[kEsc(r)].includes(dia(r))).length;
  // Contos: envolvimento e hesitação, por sessão.
  const contos = [1, 2].map(n => { const l = g(n), e = l.map(r => parseInt(r.envolvimento)).filter(Boolean); return { nome: GRELHA_CFG[n].nome, n: l.length, env: m1(e), hes: ['s1', 's2', 's3', 's4'].map(q => l.filter(r => /^sim/i.test(r[q + '_hesitacao'] || '')).length) }; }).filter(q => q.n);
  // Fazedor por família: reconhecer que há pressão, nos dois módulos.
  const fz = {}, junta = (l, m, certo) => l.filter(temRespostas).forEach(r => r.respostas.forEach(i => { if (blocoDe(i) !== 'monitorizacao' || i.tipo === 'respeito' || i.tipo === 'engano' || (m === 'd' && !('sem_pressao' in i))) return; famsRef(i).forEach(f => { f = f || '—'; fz[f] = fz[f] || { a: { n: 0, ok: 0 }, d: { n: 0, ok: 0 } }; fz[f][m].n++; if (certo(i)) fz[f][m].ok++; }); }));
  junta(FR, 'a', i => i.correto); junta(AS, 'd', i => !i.sem_pressao);
  const fazFam = Object.entries(fz).map(([f, q]) => ({ f, a: pct(q.a), d: pct(q.d), na: q.a.n, nd: q.d.n, okd: q.d.ok })).sort((q, w) => (w.d ?? w.a ?? 0) - (q.d ?? q.a ?? 0));
  const situacoes = [1, 2].flatMap(n => ['s1', 's2', 's3', 's4'].map(q => { const alvo = GRELHA_CFG[n].alvo.includes(q); return { sessao: GRELHA_CFG[n].nome, t: GRELHA_CFG[n].rotulo[q].replace(/^S\d — /, ''), alvo, p: media(g(n).map(r => (alvo ? pctAlerta : pctVerde)(r, q))) }; })).filter(q => q.p !== null);
  // Pares para o teste estatístico: um par por turma (o primeiro), para as observações serem independentes. Com pais, um par por sessão.
  const paresT = (l, chave) => { const v = new Set(); return paresCha(l.filter(r => r.momento === 'PRE'), l.filter(r => r.momento === 'POS')).sort((q, w) => dia(q[1]).localeCompare(dia(w[1]))).filter(([, q]) => { const k = chave(q); return !v.has(k) && v.add(k); }); };
  const kT = r => chaveAgr(r.agrupamento) + '|' + chaveAgr(r.escola) + '|' + normTurma(r.turma), pTur = paresT(semEE(D.cha), kT), pEE = paresT(D.cha.filter(ehEE), r => chaveAgr(r.agrupamento) + '|' + dia(r)), nMan = l => l.map(([q, w]) => [q.total_identificadas || 0, w.total_identificadas || 0]);
  const sens1 = r => { const l = r.respostas.filter(i => blocoDe(i) === 'monitorizacao' && i.tipo === 'pressao'); return l.length ? l.filter(i => i.correto).length / l.length * 100 : null; }, sens2 = r => { const l = r.respostas.filter(i => blocoDe(i) === 'monitorizacao' && i.tipo !== 'respeito' && 'sem_pressao' in i); return l.length ? l.filter(i => !i.sem_pressao).length / l.length * 100 : null; };
  const pri = l => { const o = {}; [...l].filter(temRespostas).sort((q, w) => dia(q).localeCompare(dia(w))).forEach(r => o[kT(r)] = o[kT(r)] || r); return o; }, F1 = pri(FR), F2 = pri(AS), pFaz = Object.keys(F1).filter(k => F2[k] && dia(F1[k]) <= dia(F2[k])).map(k => [sens1(F1[k]), sens2(F2[k])]).filter(q => q[0] !== null && q[1] !== null);
  const parF = (f1, f2) => Object.keys(F1).filter(k => F2[k] && dia(F1[k]) <= dia(F2[k])).map(k => [f1(F1[k]), f2(F2[k])]).filter(q => q[0] !== null && q[1] !== null);
  const esp1 = r => { const l = r.respostas.filter(i => blocoDe(i) === 'monitorizacao' && i.tipo === 'respeito'); return l.length ? l.filter(i => i.correto).length / l.length * 100 : null; };
  const pPos = Object.values(F1).map(r => r.respostas.filter(i => blocoDe(i) === 'monitorizacao')).filter(l => l.length >= 21).map(l => { const q = z => z.filter(i => i.correto).length / z.length * 100; return [q(l.slice(0, 10)), q(l.slice(10))]; });
  const med = l => l.reduce((q, w) => q + w, 0) / l.length, pModos = Object.values(porT).filter(q => q.c.length && q.i.length).map(q => [med(q.i), med(q.c)]);
  const faz = L => L.filter(q => q[2].length).map(([n, u, l]) => { const { n: k, ...r } = testePares(l); return { n, u, k, ...r }; });
  const testes = faz([['1.º ciclo: alerta na mesma situação, em %', 'turmas', anc.map(q => [q.a1, q.a2])], ['2.º ciclo: sensibilidade, em %', 'turmas', pFaz], ['3.º ciclo e secundário: manobras nomeadas', 'turmas', nMan(pTur)], ['Encarregados de educação: manobras nomeadas', 'sessões', nMan(pEE)]]);
  const testesB = faz([['2.º ciclo, especificidade: Módulo 1 e Módulo 2, em %', 'turmas', parF(esp1, esp1)], ['2.º ciclo, acerto no Módulo 1: primeiras 10 e últimas 11 frases, em %', 'turmas', pPos], ['Quiz Radar: média individual e resposta coletiva, em %', 'turmas', pModos]]);
  // Alunos e pais são grupos diferentes. A unidade é sempre a sessão: no Quiz individual usa-se a média de cada sessão, porque quem está na mesma sala não é independente. Só com a mesma versão das opções.
  const A = nMan(pTur), Z = nMan(pEE), pontos = l => { const z = {}; l.filter(r => !antiga(r)).forEach(r => { const k = kT(r) + '|' + dia(r); (z[k] = z[k] || []).push((r.pontuacao || 0) / (r.total || 1) * 100); }); return Object.values(z).map(med); }, qA = pontos(semEE(quiz).filter(r => !ehColetivo(r))), qP = pontos(quiz.filter(ehEE).filter(r => !ehColetivo(r)));
  const grupos2 = [['Manobras nomeadas antes da sessão', 'sessões', A.map(q => q[0]), Z.map(q => q[0])], ['Manobras nomeadas depois da sessão', 'sessões', A.map(q => q[1]), Z.map(q => q[1])], ['Ganho (depois menos antes)', 'sessões', A.map(q => q[1] - q[0]), Z.map(q => q[1] - q[0])], ['Quiz Radar individual, % de acerto (média por sessão)', 'sessões', qA, qP]].filter(q => q[2].length && q[3].length).map(([n, u, a, b]) => ({ n, u, ...testeGrupos(a, b) }));
  const fis = pTur.length >= 10 && pEE.length >= 10 ? (() => { const l = MANOBRAS_CHA.map(([k, nome]) => ({ nome, a: pTur.filter(([, q]) => q[k]).length, b: pEE.filter(([, q]) => q[k]).length })), h = holm(l.map(q => fisher(q.a, pTur.length, q.b, pEE.length))); return l.map((q, i) => ({ ...q, pa: q.a / pTur.length, pb: q.b / pEE.length, p: h[i] })); })() : null;
  const incompl = [FR.filter(r => temRespostas(r) && resumoSessao(r).monitorizacao.n < 21).length, AS.filter(r => temRespostas(r) && resumoSessao(r).monitorizacao.n < 16).length];
  const mcn = pTur.length >= 10 ? (() => { const l = MANOBRAS_CHA.map(([k, nome]) => ({ nome, b: pTur.filter(([q, w]) => q[k] && !w[k]).length, c: pTur.filter(([q, w]) => !q[k] && w[k]).length })), h = holm(l.map(q => mcnemar(q.b, q.c))); return l.map((q, i) => ({ ...q, p: h[i] })); })() : null;
  // Intervenções anteriores da turma, por resposta de quem facilita: 0, 1, 2 ou 3. «Não sei» e sem resposta ficam de fora (null).
  // Vale a resposta dada na primeira medida do ano: no Módulo 2 feito noutro dia, a própria sessão do Módulo 1 já contaria.
  const nivel = r => { const v = r && r.intervencao_anterior; return !v || v === 'nao_sei' ? null : v === 'nao' ? 0 : v.split(',').length; };
  const C1 = {}; [...g(1)].sort((q, w) => dia(q).localeCompare(dia(w))).forEach(r => C1[kT(r)] = C1[kT(r)] || r);
  const contin = continuidade(D), antes = [
    ['1.º ciclo, 1.ª sessão: sinal de alerta, em %', Object.values(C1).map(r => [nivel(r), sensGrelha(r)])],
    ['2.º ciclo, Módulo 1: pressão reconhecida, em %', Object.values(F1).map(r => [nivel(r), sens1(r)])],
    ['2.º ciclo, Módulo 2: pressão reconhecida, em %', Object.keys(F2).map(k => [nivel(F1[k] || F2[k]), sens2(F2[k])])],
    ['3.º ciclo e sec., antes: manobras nomeadas', pTur.map(([q]) => [nivel(q), q.total_identificadas || 0])],
    ['3.º ciclo e sec., depois: manobras nomeadas', pTur.map(([q, w]) => [nivel(q), w.total_identificadas || 0])],
  ].map(([n, l]) => ({ n, l: l.filter(q => q[0] !== null && q[1] !== null) })).filter(q => q.l.length).map(q => ({ ...q, teste: testeGrupos(q.l.filter(z => !z[0]).map(z => z[1]), q.l.filter(z => z[0]).map(z => z[1])) }));
  // equipas e formações
  const eq = equipas.filter(e => e.id !== 'loures' && (e.criado_em || '').slice(0, 10) <= fim), novas = eq.filter(e => (e.criado_em || '').slice(0, 10) >= ini);
  const F = formacoes.filter(f => f.data >= ini && f.data <= fim), grupos = {}; F.forEach(f => Object.entries(f.formandos).forEach(([k, n]) => grupos[k] = (grupos[k] || 0) + n));
  const porEquipa = [...new Set([...equipas.map(e => e.id)])].map(id => { const so = Object.fromEntries(Object.keys(D).map(k => [k, D[k].filter(r => equipaDoRegisto(k, r) === id)])), c = contaAlunos(so), l = [...so.grelhas, ...so.assertivas, ...so.frases, ...so.cha, ...so.quiz.filter(r => !ehRepeticao(r))].filter(r => !ehEE(r)); return { nome: nomeEquipa(id), agr: agrDe(l).size, esc: escolasDe(l).size, tur: c.g.turmas + c.f.turmas + c.c3.turmas, alu: c.g.total + c.f.total + c.c3.total, pais: paisPorSessao(so.cha, so.quiz).total }; }).filter(x => x.tur || x.pais);
  return { ini, fim, ano, D, ciclos: ciclos.map(([c, l]) => ({ ...c, escolas: escolasDe(l).size })), total: cont.g.total + cont.f.total + cont.c3.total, turmas: cont.g.turmas + cont.f.turmas + cont.c3.turmas, semN: cont.g.semN + cont.f.semN + cont.c3.semN, escolas: escolasDe(nota).size, semEscola: nota.filter(r => !v(r.escola)).length, agr: agrDe(nota).size, pais,
    interesse: Object.entries(SESSAO_MAIL).map(([k, t]) => [t, D.interesse.filter(r => r.sessao === k).length]), nInteresse: D.interesse.length, anc, s1: sensEsp(g(1)), s2: sensEsp(g(2)),
    m1: { n: FR.filter(temRespostas).length, p: tipo('pressao'), r: tipo('respeito') }, m2: { n: AS.filter(temRespostas).length, p: pct(M2.pressao), r: pct(M2.respeito), a: pct(escolha) },
    man: manobras(semEE(D.cha)), manEE: manobras(D.cha.filter(ehEE)), testes, testesB, contin, antes, grupos2, fis, incompl, mcn, QC, QI, QE, doisModos, mat, pos, maisFalhadas, emo, comM1: comM1.length, mesmoDia, contos, nPiloto, reps: semEE(D.quiz).filter(ehRepeticao).length, escolhaFam: statsPor(AS, 'familia_ref', i => i.tipo !== 'respeito'), duv: tipo('engano'), fazFam, situacoes, cha: cha(semEE(D.cha)), chaEE: cha(D.cha.filter(ehEE)), qc: QC, qi: QI, eq, novas, F, grupos, porEquipa };
}

const lista = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l.at(-1) : l[0] || '';
// Tabela e leitura das manobras nomeadas antes e depois do filme. quem = «turma» ou «sessão».
function ganhosManobras(M, B, um, varios) {
  const n = M[0].n, dif = q => q.d - q.a, meio = q => q.d * 2 >= n;
  B.push({ cab: ['Manobra', 'Nomeada antes', 'Nomeada depois', 'Ganho'], L: M.map(q => [q.nome, `${q.a} de ${n}`, `${q.d} de ${n}`, (dif(q) > 0 ? '+' : '') + dif(q)]) });
  const max = Math.max(...M.map(dif)), g = M.filter(q => dif(q) === max), rec = M.filter(meio), fal = M.filter(q => q.d && !meio(q)), nun = M.filter(q => !q.d), min = q => q.nome.replace(/^./, c => c.toLowerCase());
  const F = [max > 0 ? `Maior ganho: ${lista(g.map(min))}.` : 'Nenhuma manobra foi nomeada em mais sessões no fim do que no início.'];
  const teto = M.filter(q => n >= 5 && q.a / n >= 0.8); if (teto.length) F.push(`Já eram muito reconhecidas no início, com pouco espaço para subir: ${lista(teto.map(min))}.`);
  if (rec.length) F.push(`Reconhecidas no fim em pelo menos metade das ${varios}: ${lista(rec.map(min))}.`);
  if (fal.length) F.push(`Reconhecidas em menos de metade: ${lista(fal.map(min))}.`);
  if (nun.length) F.push(`Não reconhecidas em nenhuma ${um}: ${lista(nun.map(min))}.`);
  F.forEach(p => B.push({ p }));
}
const pv = p => p < 0.001 ? '< 0,001' : p.toFixed(3).replace('.', ','), d1 = v => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',').replace('-', '−');
function tabelaPares(L, t) {
  t(['O que se compara', 'Pares', 'Diferença média (IC 95%)', 't de Student emparelhado', 'Wilcoxon', 'Efeito (d)'], L.map(q => [q.n, q.k === 1 ? (q.u === 'turmas' ? '1 turma' : '1 sessão') : `${q.k} ${q.u}`, q.k > 1 && q.ic && q.k >= 6 ? `${d1(q.m)} (${d1(q.ic[0])} a ${d1(q.ic[1])})` : d1(q.m), q.k >= 10 && q.t !== null ? `t(${q.gl}) = ${q.t.toFixed(2).replace('.', ',').replace('-', '−')}; p ${q.p < 0.001 ? '' : '= '}${pv(q.p)}` : '—', q.k >= 6 ? `p ${q.w.p < 0.001 ? '' : '= '}${pv(q.w.p)}` : '—', q.k >= 10 && q.dz !== null ? d1(q.dz) : '—']));
}
function leituraPares(L, p) {
  L.forEach(q => { const nome = q.n.split(':')[0];
    if (q.k < 6) return p(`${nome}: com ${q.k === 1 ? '1 ' + (q.u === 'turmas' ? 'turma' : 'sessão') : q.k + ' ' + q.u}, ainda não se pode testar. São precisas pelo menos 6, e de preferência 10 ou mais.`);
    const st = q.k >= 10 && q.p !== null ? q.p < 0.05 : null, sw = q.w.p < 0.05, sobe = q.m > 0 ? 'aumento' : q.m < 0 ? 'diminuição' : 'diferença';
    if (st === null) p(`${nome}: ${sw ? `${sobe} estatisticamente significativ${sobe === 'aumento' ? 'o' : 'a'} (Wilcoxon, p < 0,05)` : 'sem diferença estatisticamente significativa (Wilcoxon)'}. Com poucos pares, a leitura é prudente.`);
    else if (st === sw) p(`${nome}: ${st ? `${sobe} estatisticamente significativ${sobe === 'aumento' ? 'o' : 'a'} (p < 0,05), confirmad${sobe === 'aumento' ? 'o' : 'a'} pelos dois testes` : 'sem diferença estatisticamente significativa nos dois testes'}.`);
    else p(`${nome}: os dois testes não coincidem. A diferença não se dá como demonstrada.`); });
}
// Dois grupos diferentes: menos de 6 em cada um, não se testa; 6 a 9, só Mann-Whitney; 10 ou mais em ambos, t de Welch confirmado pelo Mann-Whitney.
function testeAlunosPais(x, p, t) {
  if (!x.grupos2.length) return; const G = x.grupos2, k = q => Math.min(q.na, q.nb), u = (n, w) => n === 1 ? '1 sessão' : n + ' ' + w, eq = v => (v < 0.001 ? 'p ' : 'p = ') + pv(v);
  p('Teste da diferença entre alunos e encarregados de educação (dois grupos diferentes):');
  t(['O que se compara', 'Alunos: média', 'Pais: média', 'Diferença, pais menos alunos (IC 95%)', 't de Welch', 'Mann-Whitney'], G.map(q => [q.n, `${d1(q.ma)} (${u(q.na, q.u)})`, `${d1(q.mb)} (${u(q.nb, q.u)})`, k(q) >= 6 && q.ic ? `${d1(q.m)} (${d1(q.ic[0])} a ${d1(q.ic[1])})` : d1(q.m), k(q) >= 10 && q.t !== null ? eq(q.p) : '—', k(q) >= 6 ? eq(q.mw) : '—']));
  G.forEach(q => { if (k(q) < 6) return; const st = k(q) >= 10 && q.p !== null ? q.p < 0.05 : null, sw = q.mw < 0.05, quem = q.m > 0 ? 'valores mais altos nos encarregados de educação' : 'valores mais altos nos alunos'; p(`${q.n}: ` + (st !== null && st !== sw ? 'os dois testes não coincidem. A diferença não se dá como demonstrada.' : sw ? `diferença estatisticamente significativa, com ${quem}.` : 'sem diferença estatisticamente significativa.')); });
  if (G.some(q => k(q) < 6)) p('Onde há menos de 6 registos num dos grupos, mostram-se só as médias: ainda não se pode testar.');
  if (x.fis) { const l = x.fis.filter(q => q.p < 0.05), n = z => lista(z.map(q => q.nome.replace(/^./, c => c.toLowerCase()))), a = l.filter(q => q.pa > q.pb), b = l.filter(q => q.pb > q.pa); p('Manobra a manobra, depois da sessão (teste exato de Fisher, com a correção de Holm): ' + (l.length ? [a.length && `mais reconhecidas pelos alunos: ${n(a)}`, b.length && `mais reconhecidas pelos encarregados de educação: ${n(b)}`].filter(Boolean).join('; ') + '.' : 'nenhuma diferença é significativa isoladamente.')); }
}
// Regras fixadas antes de haver resultados: menos de 6 pares, não se testa; 6 a 9, só Wilcoxon; 10 ou mais, t de Student emparelhado, confirmado pelo Wilcoxon.
function testeEstatistico(x, B, p, t) {
  if (!x.testes.length) return; B.push({ h2: 'Teste estatístico da diferença entre os dois momentos' });
  p('Compara-se cada turma consigo própria, em dois momentos (amostras emparelhadas). Só na Cena do Chá há uma avaliação antes e outra depois da sessão, com o mesmo filme e a mesma pergunta. No 1.º ciclo, os dois momentos são o fim de cada sessão. No 2.º ciclo, são os dois módulos, com frases diferentes. O par é a turma, e não o aluno; nas sessões com encarregados de educação, é a sessão.');
  tabelaPares(x.testes, t);
  const c3 = x.testes.find(q => q.n.startsWith('3.º')); if (c3 && x.cha.n > c3.k) p('Uma turma que repetiu a sessão entra só uma vez no teste, com o primeiro registo. Por isso, a diferença média pode não ser igual à do quadro dos ganhos, que conta todas as sessões.');
  leituraPares(x.testes, p);
  if (x.mcn) { const l = x.mcn.filter(q => q.p < 0.05 && q.c > q.b); p('Manobra a manobra, no 3.º ciclo e secundário (teste de McNemar, com a correção de Holm por serem 11 comparações): ' + (l.length ? `aumento significativo em ${lista(l.map(q => q.nome.replace(/^./, c => c.toLowerCase())))}.` : 'nenhuma mudança é significativa isoladamente.')); }
  p('Um valor de p inferior a 0,05 significa que uma diferença destas seria rara se nada tivesse mudado. Não prova que foi a sessão que a causou, porque não há grupo de comparação e o mesmo filme é visto duas vezes.' + (x.testes.some(q => q.n.startsWith('2.º')) ? ' No 2.º ciclo, as frases dos dois módulos são diferentes, o que pede mais prudência.' : ''));
}
// Turmas sem intervenção anterior e turmas com 1, 2 ou 3. Mesma regra dos outros grupos: menos de 6 em cada um, não se testa.
function intervencoesAnteriores(x, B, p, t) {
  if (!x.contin.length) return; B.push({ h2: 'Turmas com e sem intervenções anteriores' });
  const C = x.contin, q = f => C.filter(f).length, sabe = C.filter(c => c.v === 'sim' || c.v === 'nao'), fora = C.length - sabe.length, n = c => c.v === 'sim' ? c.ant.size : 0;
  if (!sabe.length) return p('Ainda não há turmas com esta informação. A pergunta «Algum aluno já participou numa sessão ON-RE@L?» entrou nas ferramentas a 25/12/2026.');
  const max = Math.max(1, ...sabe.map(n)), N = Array.from({ length: max + 1 }, (_, i) => i), nome = i => !i ? 'Nenhuma' : i === 1 ? '1 intervenção' : i + ' intervenções';
  p(`Das ${plural(sabe.length, 'turma', 'turmas')} com esta informação, ${plural(q(c => c.v === 'sim'), 'tinha', 'tinham')} alunos que já tinham participado no projeto antes da primeira sessão deste ano letivo e ${plural(q(c => c.v === 'nao'), 'não tinha', 'não tinham')} nenhum.` + (fora ? ` ${plural(fora, 'turma fica', 'turmas ficam')} de fora, por não se saber ou por a sessão ser anterior à pergunta.` : ''));
  t(['Intervenções anteriores', 'Turmas'], N.map(i => [nome(i), sabe.filter(c => n(c) === i).length]), ['Total', sabe.length]);
  if (!x.antes.length) return;
  t(['O que se mede (média por turma)', ...N.map(nome)], x.antes.map(m => [m.n, ...N.map(i => { const l = m.l.filter(z => z[0] === i).map(z => z[1]); return l.length ? `${d1(l.reduce((a, b) => a + b, 0) / l.length)} (${plural(l.length, 'turma', 'turmas')})` : '—'; })]));
  const pode = x.antes.filter(m => m.teste.na >= 6 && m.teste.nb >= 6), nao = x.antes.filter(m => !pode.includes(m)), eq = v => (v < 0.001 ? 'p ' : 'p = ') + pv(v);
  if (pode.length) { p('Teste da diferença entre as turmas sem nenhuma intervenção anterior e as que tiveram pelo menos uma:');
    t(['O que se mede', 'Sem anterior', 'Com anterior', 'Diferença (IC 95%)', 't de Welch', 'Mann-Whitney'], pode.map(({ n, teste: q }) => [n, d1(q.ma), d1(q.mb), q.ic ? `${d1(q.m)} (${d1(q.ic[0])} a ${d1(q.ic[1])})` : d1(q.m), Math.min(q.na, q.nb) >= 10 && q.p !== null ? eq(q.p) : '—', eq(q.mw)]));
    pode.forEach(({ n, teste: q }) => { const st = Math.min(q.na, q.nb) >= 10 && q.p !== null ? q.p < 0.05 : null, sw = q.mw < 0.05; p(`${n.split(', em %')[0].replace(': manobras nomeadas', ' do filme')}: ` + (st !== null && st !== sw ? 'os dois testes não coincidem. A diferença não se dá como demonstrada.' : sw ? `diferença estatisticamente significativa, com valores mais altos nas turmas ${q.m > 0 ? 'com alunos que já tinham participado' : 'sem nenhum aluno que já tivesse participado'}.` : 'sem diferença estatisticamente significativa.')); }); }
  if (nao.length) p(pode.length ? 'Nas restantes medidas, há menos de 6 turmas num dos grupos: mostram-se só as médias.' : 'Ainda há menos de 6 turmas num dos grupos: mostram-se só as médias, sem teste estatístico.');
  p('Estas comparações são exploratórias e mostram uma associação, não uma causa: basta um aluno ter participado para a turma contar, e as escolas são diferentes. Contam-se intervenções diferentes, e não sessões. As turmas com 1, 2 e 3 intervenções comparam-se só pelas médias.');
}
const fr = q => q && q.n ? pc(Math.round(q.ok / q.n * 100)) + ` (n=${q.n})` : '—';
// Alunos e pais lado a lado, famílias em todas as etapas, e o que reforçar.
function analiseConjunta(x, B, p, t) {
  if (x.cha.n && x.chaEE.n) {
    B.push({ h2: 'Alunos e encarregados de educação: o que cada grupo reconhece' });
    const M = x.man.map(q => { const e = x.manEE.find(w => w.nome === q.nome); return { nome: q.nome, a0: q.a / q.n * 100, a: q.d / q.n * 100, e0: e.a / e.n * 100, e: e.d / e.n * 100 }; }), r = v => pc(Math.round(v));
    t(['Manobra', 'Turmas, antes', 'Turmas, depois', 'Sessões com pais, antes', 'Sessões com pais, depois'], M.map(q => [q.nome, r(q.a0), r(q.a), r(q.e0), r(q.e)]));
    const nm = l => lista(l.map(q => q.nome.replace(/^./, c => c.toLowerCase()))), amb = M.filter(q => q.a >= 50 && q.e >= 50), so = M.filter(q => q.a >= 50 && q.e < 50), sp = M.filter(q => q.a < 50 && q.e >= 50), nem = M.filter(q => q.a < 50 && q.e < 50);
    if (amb.length) p(`Reconhecidas por ambos no fim, em pelo menos metade das sessões: ${nm(amb)}.`); if (so.length) p(`Reconhecidas sobretudo pelos alunos: ${nm(so)}.`); if (sp.length) p(`Reconhecidas sobretudo pelos encarregados de educação: ${nm(sp)}.`); if (nem.length) p(`Difíceis para os dois grupos: ${nm(nem)}.`);
    p(`Base: ${plural(x.cha.n, 'sessão', 'sessões')} com turmas e ${plural(x.chaEE.n, 'sessão', 'sessões')} com encarregados de educação.`);
    testeAlunosPais(x, p, t);
  }
  const F = [...new Set([...x.fazFam.map(q => q.f), ...[x.QC, x.QI, x.QE].flatMap(q => Object.keys(q.fam))])].filter(f => f !== '—').sort(), faz = f => { const q = x.fazFam.find(w => w.f === f); return q && { n: q.nd, ok: q.okd }; };
  const cols = [['2.º ciclo (Módulo 2)', faz], ['3.º ciclo e sec., individual', f => x.QI.fam[f]], ['3.º ciclo e sec., coletivo', f => x.QC.fam[f]], ['Enc. de educação', f => x.QE.fam[f]]].filter(([, q]) => F.some(f => q(f) && q(f).n));
  if (F.length && cols.length) { B.push({ h2: 'Famílias da Taxonomia ON-RE@L reconhecidas, por grupo' }); t(['Família de manobras', ...cols.map(c => c[0])], F.map(f => [f, ...cols.map(([, q]) => fr(q(f)))])); p('n = número de respostas. As ferramentas são diferentes em cada ciclo: a tabela mostra o que cada grupo reconhece, e não serve para dizer que um grupo é melhor do que outro. Com poucas respostas, a percentagem muda muito.'); }
  // o que reforçar
  const R = [], baixo = z => Object.entries(z).filter(([, q]) => q.n && q.ok * 2 < q.n).map(([f]) => f), mn = l => lista(l.map(q => q.nome.replace(/^./, c => c.toLowerCase())));
  const c1 = x.situacoes.filter(q => q.p < 50); if (c1.length) R.push(['1.º ciclo', lista(c1.map(q => `${q.t.replace(/ \((alvo|neutra)\)/, '')} («${q.sessao}»)`))]);
  const c2 = x.fazFam.filter(q => q.d !== null && q.d < 50).map(q => q.f), c2e = x.escolhaFam.filter(q => q.pct < 50).map(q => q.label); if (c2.length) R.push(['2.º ciclo: reconhecer a pressão', lista(c2)]); if (c2e.length) R.push(['2.º ciclo: escolher a resposta assertiva', lista(c2e)]);
  if (x.cha.n) { const l = x.man.filter(q => q.d * 2 < q.n); if (l.length) R.push(['3.º ciclo e secundário: nomear no filme', mn(l)]); }
  const qi = baixo(x.QI.fam), qc = baixo(x.QC.fam); if (qi.length) R.push(['3.º ciclo e secundário: Quiz individual', lista(qi)]); if (qc.length) R.push(['3.º ciclo e secundário: Quiz coletivo', lista(qc)]);
  if (x.chaEE.n) { const l = x.manEE.filter(q => q.d * 2 < q.n); if (l.length) R.push(['Encarregados de educação: nomear no filme', mn(l)]); } const qe = baixo(x.QE.fam); if (qe.length) R.push(['Encarregados de educação: Quiz', lista(qe)]);
  const esp = [['2.º ciclo', x.m2.r], ['Quiz individual', x.QI.e], ['Quiz coletivo', x.QC.e], ['Quiz com encarregados de educação', x.QE.e]].filter(([, v]) => v !== null && v < 50).map(q => q[0]); if (esp.length) R.push(['Ver pressão onde não há', 'Menos de metade das situações sem pressão foram reconhecidas: ' + lista(esp)]);
  if (R.length) { B.push({ h2: 'O que reforçar nas próximas sessões' }); p('Manobras e situações reconhecidas em menos de metade dos casos, no segundo momento ou no quiz:'); t(['Onde', 'O que reforçar'], R); }
  if (x.turmas < 10) p(`Com ${plural(x.turmas, 'turma', 'turmas')}, estas leituras são provisórias.`);
  if (x.nPiloto) p('A sessão piloto de «O Fazedor e a Ampulheta» (26/11/2026) conta na abrangência, mas não nos resultados, porque usou a versão anterior da ferramenta.');
  const v = [['individual', x.QI], ['coletivo', x.QC], ['com encarregados de educação', x.QE]].filter(([, q]) => q.velhos); if (v.length) p('As opções do Quiz Radar foram revistas a 31/10/2026. ' + v.map(([n, q]) => q.fora ? `No quiz ${n}, ${plural(q.fora, 'registo anterior ficou', 'registos anteriores ficaram')} de fora` : `O quiz ${n} foi feito com a versão anterior e não se compara diretamente com os outros`).join('. ') + '.');
  p('Limites: a unidade de análise é a turma, exceto no Quiz individual. Estes dados mostram o reconhecimento em situações apresentadas, e não o comportamento na vida real nem o que fica passado algum tempo. Sem grupo de comparação, as mudanças são coerentes com a intervenção, mas não provam que foi ela a causa.');
  if (x.cha.n || x.chaEE.n) p('Tipo de estudo, só para «A Cena do Chá»: quase-experimental, de grupo único, com avaliação pré e pós-intervenção (nível de evidência 2.d, segundo o Joanna Briggs Institute). O diagnóstico e a taxonomia são investigação qualitativa e não se classificam nesta escala.');
}
// Anexo: o que o Guia de Interpretação manda analisar em cada ferramenta.
function anexoAnalise(x, B, h, p, t) {
  h('Anexo: análise por ferramenta'); const TF = { pressao: 'Pressão', engano: 'Duvidosa', respeito: 'Respeitadora' };
  if (x.contos.length) { B.push({ h2: '«Contos, Capas e Carapaças»' }); t(['Sessão', 'Turmas', 'Envolvimento (1 a 4)', 'Hesitação: situação 1', 'Situação 2', 'Situação 3', 'Situação 4'], x.contos.map(q => [q.nome, q.n, num(q.env), ...q.hes])); p('Hesitação = número de turmas em que as crianças olharam para os colegas ou mudaram de cartão. A situação 2 é igual nas duas sessões.'); }
  if (x.m1.n || x.m2.n) { B.push({ h2: '«O Fazedor e a Ampulheta»' });
    const M = ['pressao', 'engano', 'respeito'].filter(k => x.mat[k]); if (M.length) { const pcm = (k, e) => { const s = Object.values(x.mat[k]).reduce((a, b) => a + b, 0); return s ? `${x.mat[k][e]} (${Math.round(x.mat[k][e] / s * 100)}%)` : '—'; }; p('Módulo 1: como a turma classificou cada tipo de frase.'); t(['A frase era', 'Disseram pressão', 'Disseram duvidosa', 'Disseram respeitadora'], M.map(k => [TF[k], pcm(k, 'pressao'), pcm(k, 'engano'), pcm(k, 'respeito')]));
      const err = M.flatMap(k => Object.entries(x.mat[k]).filter(([e, n]) => e !== k && n).map(([e, n]) => [k, e, n])).sort((a, b) => b[2] - a[2])[0]; if (err) p(`Confusão mais frequente: frases do tipo «${TF[err[0]].toLowerCase()}» lidas como «${TF[err[1]].toLowerCase()}» (${plural(err[2], 'vez', 'vezes')}).`); }
    if (x.pos.a.n) { const a = Math.round(x.pos.a.ok / x.pos.a.n * 100), b = Math.round(x.pos.b.ok / x.pos.b.n * 100); p(`Ao longo do Módulo 1, o acerto foi de ${a}% nas primeiras 10 frases e de ${b}% nas últimas 11. ` + (() => { const q = x.testesB.find(w => w.n.includes('primeiras 10')); return !q || q.k < 6 ? 'Ainda há poucas turmas para dizer se a discussão muda o acerto durante a sessão.' : q.w.p >= 0.05 ? 'A diferença não é significativa: o primeiro momento não parece influenciado pela discussão.' : q.m > 0 ? 'A subida é significativa e sugere que a discussão já produz aprendizagem durante a sessão.' : 'A descida é significativa e pode indicar cansaço.'; })()); }
    if (x.escolhaFam.length) { p('Módulo 2: escolha da resposta assertiva, por família.'); t(['Família de manobras', 'Resposta assertiva escolhida'], x.escolhaFam.map(q => [q.label, fr(q)])); }
    if (x.comM1) p(`O Módulo 2 foi feito no mesmo dia do Módulo 1 em ${plural(x.mesmoDia, 'registo', 'registos')} e noutro dia em ${x.comM1 - x.mesmoDia}. No mesmo dia, mede o que perceberam; mais tarde, o que ficou.`);
    const E = Object.entries(x.emo).sort((a, b) => b[1] - a[1]).slice(0, 5); if (E.length) p(`Emoções mais escolhidas perante a pressão: ${lista(E.map(([e, n]) => `${e} (${n})`))}.`);
    if (x.maisFalhadas.length) { p('Frases falhadas por mais de metade das turmas:'); t(['Módulo', 'Frase', 'Falhada em'], x.maisFalhadas.map(([k, q]) => [k.split('|')[0], '«' + k.split('|').slice(1).join('|') + '»', `${q.mal} de ${q.n}`])); } }
  if (x.incompl[0] || x.incompl[1]) p(`Blocos incompletos: ${x.incompl[0]} no Módulo 1 (menos de 21 frases) e ${x.incompl[1]} no Módulo 2 (menos de 16). Entram só as frases respondidas.`);
  const Q = [['Individual', x.QI], ['Coletivo', x.QC], ['Enc. de educação', x.QE]].filter(([, q]) => q.n); if (Q.length) { B.push({ h2: 'Quiz Radar' });
    t(['Indicador', ...Q.map(q => q[0])], [['Registos', ...Q.map(([, q]) => q.n)], ['Terminados a meio', ...Q.map(([, q]) => q.incompletos)], ['Pontuação média', ...Q.map(([, q]) => pc(q.media))], ['Sensibilidade', ...Q.map(([, q]) => pc(q.s))], ['Especificidade', ...Q.map(([, q]) => pc(q.e))], ...x.QI.filme.map((m, i) => [m.nome + ' (filme)', ...Q.map(([, q]) => fr(q.filme[i]))])]);
    if (x.doisModos.length) p(`Em ${plural(x.doisModos.length, 'turma', 'turmas')} com os dois modos, a pontuação coletiva ficou em média ${pts(m1(x.doisModos))} pontos percentuais em relação à individual. A diferença mostra o efeito da discussão em grupo.`);
    if (x.reps) p(`Houve ${plural(x.reps, 'repetição', 'repetições')} do quiz fora da sessão, por iniciativa dos alunos. É um sinal de adesão e não entra nos resultados.`);
    Q.filter(([, q]) => q.conf.length).forEach(([n, q]) => { p(`Confusões mais frequentes (${n.toLowerCase()}):`); t(['Escolheram', 'Quando o certo era', 'Vezes'], q.conf.map(([k, v]) => [...k.split('|'), v])); }); }
  if (x.testesB.length) { B.push({ h2: 'Testes complementares' }); p('São exploratórios: ajudam a perceber os resultados, mas não substituem os testes principais.'); tabelaPares(x.testesB, t); leituraPares(x.testesB.map(q => ({ ...q, n: q.n.replace(/, em %$/, '').replace(/:/g, ' –') + ':' })), p); }
}
// Caixas «Como ler», por baixo de cada quadro. A chave é o título, ou os dois primeiros cabeçalhos da tabela.
const NOTAS = {
  '1. Introdução': 'Texto preparado, que podes mudar no portal. É igual todos os anos, menos o ano letivo.',
  'Ciclo de ensino|Escolas': 'Cada turma conta uma só vez, com o maior número de alunos registado, mesmo que tenha feito duas sessões ou usado duas ferramentas. Não se somam os separadores do Dashboard: daria alunos a mais.',
  'Equipa|Agrupamentos': 'Só aparece quando há mais do que uma equipa com sessões. Cada agrupamento pertence a uma única equipa.',
  'Pais dos alunos do|Registos de interesse': 'São pais que carregaram em «Tenho interesse» no e-mail, e não os que foram a uma sessão. Olha para a última coluna: compara os ciclos mesmo quando têm números de alunos muito diferentes.',
  'Grupo|O que se mede': 'É o resumo dos ganhos. Sinal + quer dizer que melhorou. «p.p.» são pontos percentuais: passar de 50% para 80% são +30 p.p. As linhas não se comparam umas com as outras, porque medem coisas diferentes.',
  'O que se mede (média por turma)': 'Lê por linhas, da esquerda para a direita. Se os valores sobem com o número de intervenções anteriores, as turmas com alunos que já passaram pelo projeto partem com mais vantagem. Olha sempre para o número de turmas entre parênteses: com uma ou duas, a média diz pouco.',
  'O que se compara|Pares': 'Lê da esquerda para a direita. Pares: quantas turmas têm o antes e o depois. Diferença média: quanto mudou; entre parênteses, os valores entre os quais a mudança verdadeira deverá estar. Se esse intervalo não incluir o zero, há mudança. p inferior a 0,05: a diferença seria rara se nada tivesse mudado. d: tamanho do efeito (cerca de 0,2 é pequeno, 0,5 é médio, 0,8 ou mais é grande). Um traço quer dizer que ainda há poucas turmas.',
  'Grupo e ferramenta|Registos': 'Sensibilidade e especificidade leem-se sempre juntas. Altas as duas: distinguem a pressão. Sensibilidade alta e especificidade baixa: veem pressão em tudo. Sensibilidade baixa: há pressão que lhes escapa.',
  'Sessão|Registos': 'Não juntes as duas sessões numa média: as situações das fichas são diferentes. A comparação certa é a da situação igual nas duas, na frase logo a seguir.',
  'Sessão|Situação da ficha': 'Nas situações de alerta contam o vermelho e o amarelo, porque nesta idade «não tenho a certeza» já é o radar a funcionar. Nas seguras conta só o verde. As percentagens mais baixas mostram o que voltar a trabalhar.',
  'Indicador|Módulo 1 (primeiro momento)': 'O Módulo 1 é o antes e o Módulo 2 é o depois. As frases são diferentes, mas das mesmas famílias. As duvidosas só existem no Módulo 1, e a resposta assertiva só no Módulo 2.',
  'Família de manobras|Módulo 1': 'Cada família tem uma só frase por turma em cada módulo. Com poucas turmas, uma única resposta muda muito a percentagem: não tires conclusões por família com menos de 10 turmas.',
  'Manobra|Nomeada antes': 'É a leitura mais útil da Cena do Chá. «3 de 12» quer dizer que 3 das 12 turmas disseram essa manobra sem ajuda. Uma manobra que sobe muito mostra que a sessão deu nome ao que viram. Uma que continua baixa é candidata a reforço.',
  'Quiz Radar|Registos': 'Individual é cada aluno no telemóvel. Coletivo é a turma a responder em conjunto, depois de discutir, e por isso costuma ser mais alto. Não se somam.',
  'Manobra|Turmas, antes': 'Mostra lado a lado o que turmas e pais nomearam no mesmo filme. As colunas «antes» dizem o que cada grupo já via sozinho. As colunas «depois» dizem o que a sessão acrescentou.',
  'O que se compara|Alunos: média': 'Aqui os grupos são diferentes, e por isso o teste também é outro (Welch e Mann-Whitney). A linha «antes» diz quem parte com mais vantagem. A linha «ganho» diz com quem a sessão mudou mais. Diferença positiva: valores mais altos nos pais.',
  'Família de manobras': 'Lê por linhas, para ver se uma família escapa a todos. O n é o número de respostas: quanto menor, menos se pode confiar na percentagem.',
  'Onde|O que reforçar': 'Lista feita automaticamente com tudo o que ficou abaixo de metade. É um ponto de partida para preparar as sessões seguintes. A decisão é tua.',
  'Como conheceram o projeto|Neste ano letivo': 'A primeira linha é o número que a DGS pede. Cada equipa responde a esta pergunta quando entra no portal pela primeira vez.',
  'N.º|Data': 'Vem do separador «Formações» da Gestão do projeto. Só aparecem as formações deste ano letivo.',
  '7. Considerações da coordenação': 'É a única parte que tens de escrever. Sugestão: o que correu bem, o que foi difícil, o que muda no próximo ano.',
  'Sessão|Turmas': 'A hesitação e o envolvimento são a leitura de quem conduziu a sessão. Servem para dar contexto, e não como medida.',
  'A frase era|Disseram pressão': 'Na diagonal estão as respostas certas. Fora dela, as confusões: por exemplo, frases duvidosas lidas como respeitadoras. É aqui que se vê a dificuldade real.',
  'Família de manobras|Resposta assertiva escolhida': 'Reconhecer a pressão e saber responder-lhe são coisas diferentes. Uma família pode ser bem reconhecida e ter poucas respostas assertivas: é aí que vale a pena treinar.',
  'Módulo|Frase': 'Só entram frases que apareceram em pelo menos duas turmas e que falharam em mais de metade.',
  'Indicador|Individual': 'As linhas «(filme)» mostram quantas vezes cada manobra foi assinalada quando estava presente. «Terminados a meio» entram só com as perguntas respondidas.',
  'Escolheram|Quando o certo era': 'Mostra manobras vizinhas que se confundem. Se a mesma troca aparece muitas vezes, vale a pena explicar a diferença entre as duas na sessão.',
};
function comNotas(B) { // cada explicação aparece uma só vez
  const ja = new Set();
  return B.flatMap(b => { const c = b.cab && b.cab.slice(0, 2).join('|'), k = c ? (NOTAS[c] ? c : b.cab[0]) : b.h2 || b.h; if (!NOTAS[k] || ja.has(k)) return [b]; ja.add(k); return [b, { nota: NOTAS[k] }]; });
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
  h('3. Encarregados de educação');
  B.push({ h2: 'Participaram em sessões' });
  p(x.pais.sessoes ? `${plural(x.pais.total, 'encarregado de educação participou', 'encarregados de educação participaram')} em ${plural(x.pais.sessoes, 'sessão', 'sessões')} de «A Cena do Chá». Os resultados estão no ponto 4.` : 'Ainda não houve sessões com encarregados de educação neste ano letivo.');
  B.push({ h2: 'Mostraram interesse em participar' });
  if (x.nInteresse) {
    const n = Object.fromEntries(x.interesse), I = [['1.º ciclo', ['A Raposa e o Corvo', 'O Nome Secreto']], ['2.º ciclo', ['O Fazedor e a Ampulheta']], ['3.º ciclo e secundário', ['A Cena do Chá']]].map(([c, l], k) => ({ c, r: l.reduce((a, q) => a + (n[q] || 0), 0), alu: x.ciclos[k].total })), tx = q => q.alu ? Math.round(q.r / q.alu * 1000) / 10 : null, nd = x.nInteresse - I.reduce((a, q) => a + q.r, 0);
    p(`Depois de cada sessão com os alunos, os pais recebem um e-mail com o botão «Tenho interesse». Houve ${plural(x.nInteresse, 'registo', 'registos')} de interesse em ter sessões.`);
    t(['Pais dos alunos do', 'Registos de interesse', 'Alunos abrangidos', 'Registos por cada 100 alunos'], [...I.map(q => [q.c, q.r, q.alu, num(tx(q))]), ...(nd ? [['Sessão não indicada', nd, '—', '—']] : [])], ['Total', x.nInteresse, x.total, num(x.total ? Math.round(x.nInteresse / x.total * 1000) / 10 : null)]);
    const o = I.filter(q => q.r && tx(q) !== null).sort((a, b) => tx(b) - tx(a)); if (o.length > 1 && tx(o[0]) > tx(o[1])) p(`Em proporção, os pais que mais responderam foram os dos alunos do ${o[0].c}.`);
    p('O registo é anónimo e conta uma vez por telemóvel: não se sabe quem respondeu, nem de que turma. A proporção só é fiável se o e-mail tiver sido enviado a todas as turmas.');
  } else p('Não há registos de interesse neste ano letivo.');
  h('4. Resultados');
  const S = [];
  if (x.anc.length) { const m = x.anc.filter(q => q.dif > 0).length; S.push(['1.º ciclo', 'Sinal de alerta na mesma situação', pc(m1(x.anc.map(q => q.a1))), pc(m1(x.anc.map(q => q.a2))), pts(m1(x.anc.map(q => q.dif))) + ' p.p.']); }
  if (x.m1.p !== null && x.m2.p !== null) S.push(['2.º ciclo', 'Sensibilidade', pc(x.m1.p), pc(x.m2.p), pts(x.m2.p - x.m1.p) + ' p.p.']);
  if (x.m1.r !== null && x.m2.r !== null) S.push(['2.º ciclo', 'Especificidade', pc(x.m1.r), pc(x.m2.r), pts(x.m2.r - x.m1.r) + ' p.p.']);
  if (x.cha.n) S.push(['3.º ciclo e secundário', 'Manobras nomeadas, em média', num(x.cha.pre), num(x.cha.pos), pts(x.cha.dif)]);
  if (x.chaEE.n) S.push(['Encarregados de educação', 'Manobras nomeadas, em média', num(x.chaEE.pre), num(x.chaEE.pos), pts(x.chaEE.dif)]);
  if (S.length) { B.push({ h2: 'Ganhos entre os dois momentos' }); t(['Grupo', 'O que se mede', '1.º momento', '2.º momento', 'Diferença'], S); if (S.some(l => /p\.p\./.test(l[4]))) p('p.p. = pontos percentuais.'); }
  testeEstatistico(x, B, p, t);
  const SE = [['1.º ciclo, «A Raposa e o Corvo»', x.s1], ['1.º ciclo, «O Nome Secreto»', x.s2], ['2.º ciclo, Módulo 1', { n: x.m1.n, s: x.m1.p, e: x.m1.r }], ['2.º ciclo, Módulo 2', { n: x.m2.n, s: x.m2.p, e: x.m2.r }], ['3.º ciclo e sec., Quiz individual', x.QI], ['3.º ciclo e sec., Quiz coletivo', x.QC], ['Encarregados de educação, Quiz', x.QE]].filter(([, q]) => q.n && (q.s !== null || q.e !== null));
  if (SE.length) { B.push({ h2: 'Sensibilidade e especificidade' }); p('Sensibilidade é a capacidade de reconhecer a pressão quando ela existe. Especificidade é a capacidade de não ver pressão onde não há. Leem-se sempre em conjunto: quem responde sempre «há pressão» tem sensibilidade máxima e especificidade nula, porque não distingue nada.');
    t(['Grupo e ferramenta', 'Registos', 'Sensibilidade', 'Especificidade', 'Leitura'], SE.map(([n, q]) => [n, q.n, pc(q.s), pc(q.e), q.s === null || q.e === null ? 'Dados insuficientes' : q.s >= 50 && q.e >= 50 ? 'Distingue a pressão' : q.s >= 50 ? 'Vê pressão a mais' : q.e >= 50 ? 'Pressão que escapa' : 'Ainda não distingue']));
    p('A leitura usa os 50% como referência: metade ou mais das situações reconhecidas. Na Cena do Chá não há estes dois indicadores no registo do filme, porque a pergunta é aberta; medem-se no Quiz Radar.'); }
  let algum = false; const r = (n, f) => { if (n) { algum = true; f(); } };
  r(x.s1.n + x.s2.n, () => { B.push({ h2: '1.º ciclo: «Contos, Capas e Carapaças»' });
    t(['Sessão', 'Registos', 'Sensibilidade', 'Especificidade'], [['A Raposa e o Corvo', x.s1.n, pc(x.s1.s), pc(x.s1.e)], ['O Nome Secreto', x.s2.n, pc(x.s2.s), pc(x.s2.e)]]);
    p(x.anc.length ? `Na situação igual nas duas sessões, em ${plural(x.anc.length, 'turma', 'turmas')} com as duas, a percentagem média de alunos que deram sinal de alerta passou de ${pc(m1(x.anc.map(q => q.a1)))} para ${pc(m1(x.anc.map(q => q.a2)))} (${pts(m1(x.anc.map(q => q.dif)))} pontos percentuais).` : 'Ainda não há turmas com as duas sessões, pelo que não é possível comparar os dois momentos.');
    if (x.anc.length) { const c = f => x.anc.filter(f).length; p(`Nessa situação, ${plural(c(q => q.dif > 0), 'turma melhorou', 'turmas melhoraram')}, ${plural(c(q => q.dif === 0), 'ficou igual', 'ficaram iguais')} e ${plural(c(q => q.dif < 0), 'desceu', 'desceram')}.`); }
    t(['Sessão', 'Situação da ficha', 'Resposta esperada', 'Reconhecida por'], x.situacoes.map(q => [q.sessao, q.t, q.alvo ? 'alerta' : 'segura', pc(q.p) + ' dos alunos'])); });
  r(x.m1.n + x.m2.n, () => { B.push({ h2: '2.º ciclo: «O Fazedor e a Ampulheta»' });
    t(['Indicador', 'Módulo 1 (primeiro momento)', 'Módulo 2 (segundo momento)'], [['Sessões com respostas', x.m1.n, x.m2.n], ['Sensibilidade (pressão reconhecida)', pc(x.m1.p), pc(x.m2.p)], ['Especificidade (respeitadoras reconhecidas)', pc(x.m1.r), pc(x.m2.r)], ['Duvidosas reconhecidas', pc(x.duv), 'não se aplica'], ['Escolha da resposta assertiva', 'não se aplica', pc(x.m2.a)]]);
    if (x.fazFam.length) { t(['Família de manobras', 'Módulo 1', 'Módulo 2', 'Diferença'], x.fazFam.map(q => [q.f, pc(q.a), pc(q.d), q.a === null || q.d === null ? '—' : pts(q.d - q.a) + ' p.p.'])); const b = x.fazFam.filter(q => q.d !== null), a = b.filter(q => q.d >= 50), f = b.filter(q => q.d < 50); if (a.length) p(`Reconhecidas como pressão, no segundo momento, em pelo menos metade das respostas: ${lista(a.map(q => q.f))}.`); if (f.length) p(`Reconhecidas em menos de metade, a reforçar: ${lista(f.map(q => q.f))}.`); }
    p('Os dois módulos usam frases diferentes das mesmas famílias de manobras. Contam só as frases do bloco de monitorização.'); });
  r(x.D.cha.some(q => !ehEE(q)) || x.qc.n || x.qi.n, () => { B.push({ h2: '3.º ciclo e secundário: «A Cena do Chá»' });
    p(x.cha.n ? `Em ${plural(x.cha.n, 'sessão', 'sessões')} com registo antes e depois, as turmas nomearam em média ${man(x.cha.pre)} na primeira visualização do filme e ${num(x.cha.pos)} na segunda. Em média, ${man(x.cha.novas)} ${x.cha.novas === 1 ? 'foi nomeada' : 'foram nomeadas'} só na segunda.` : 'Ainda não há sessões com registo antes e depois do filme.');
    if (x.cha.n) ganhosManobras(x.man, B, 'turma', 'turmas');
    if (x.qc.n || x.qi.n) t(['Quiz Radar', 'Registos', 'Sensibilidade', 'Especificidade'], [['Coletivo (por turma)', x.qc.n, pc(x.qc.s), pc(x.qc.e)], ['Individual', x.qi.n, pc(x.qi.s), pc(x.qi.e)]]);
    if (x.qc.n || x.qi.n) p('O Quiz Radar faz-se uma só vez, depois da dramatização. Por isso, mostra o que foi reconhecido, e não um ganho. No modo coletivo, a turma responde depois de discutir; por isso, os dois modos não se somam.'); });
  r(x.pais.sessoes, () => { B.push({ h2: 'Encarregados de educação: «A Cena do Chá»' }); p(x.chaEE.n ? `Em ${plural(x.chaEE.n, 'sessão', 'sessões')} com registo antes e depois, os participantes nomearam em média ${man(x.chaEE.pre)} na primeira visualização e ${num(x.chaEE.pos)} na segunda.` : 'Ainda não há sessões com registo antes e depois do filme.');
    if (x.chaEE.n) ganhosManobras(x.manEE, B, 'sessão', 'sessões');
if (x.QE.n) p(`No Quiz Radar, os encarregados de educação tiveram uma sensibilidade de ${pc(x.QE.s)} e uma especificidade de ${pc(x.QE.e)} (${plural(x.QE.n, 'registo', 'registos')}).`); });
  if (!algum) p('Ainda não há resultados registados neste ano letivo.');
  else { intervencoesAnteriores(x, B, p, t); analiseConjunta(x, B, p, t); }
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
  if ($e('re-anexo').checked && algum) anexoAnalise(x, B, h, p, t);
  h('Nota sobre os dados'); p('Os dados são recolhidos pelas ferramentas do projeto, sem elementos que identifiquem os alunos ou os encarregados de educação. Cada turma conta uma só vez, com o maior número de alunos registado. As repetições do Quiz Radar feitas fora da sessão não entram nas contagens.');
  p(`Relatório criado a partir do portal ON-RE@L a ${dataPt(hoje())}.`);
  return $e('re-exp').checked ? comNotas(B) : B;
}
const LOGO_RAZAO = 0.279, TIT = 'ON-RE@L: Relatório do ano letivo', ASSINA = 'Equipa de Saúde Escolar · UCC Loures · ULS Loures-Odivelas, E.P.E.';
const pronto = () => projetoErro || (Object.keys(dados).some(k => !Array.isArray(todos[k])) ? 'Os dados não carregaram todos. Atualiza a página antes de criares o relatório.' : '');
function renderRelatorio() {
  const erro = pronto(); $e('re-word').disabled = !!erro; if (erro) { $e('re-ver').innerHTML = `<div class="sem-dados">${esc(erro)}</div>`; return; }
  const c = (v, i, tag = 'td') => `<${tag}${i ? ' class="n"' : ''}>${esc(v)}</${tag}>`;
  $e('re-ver').innerHTML = `<h2>${TIT}</h2>` + blocosDoRelatorio($e('re-ano').value, $e('re-intro').value, $e('re-cons').value).map(b => b.sub ? `<p class="sub">${esc(b.sub)}<br>${ASSINA}</p>` : b.h ? `<h3>${esc(b.h)}</h3>` : b.h2 ? `<h4>${esc(b.h2)}</h4>` : b.p ? `<p>${esc(b.p)}</p>` : b.nota ? `<p class="nota"><b>Como ler:</b> ${esc(b.nota)}</p>` : b.falta ? `<p class="falta">⚠️ ${b.falta} Escreve o texto na caixa «Considerações», em cima.</p>`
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
    else if (b.nota) corpo.push(new X.Paragraph({ keepLines: true, shading: { type: X.ShadingType.CLEAR, fill: 'FFF6E0', color: 'auto' }, border: { left: { style: X.BorderStyle.SINGLE, size: 24, color: 'CF622D', space: 8 } }, indent: { left: 200 }, spacing: { before: 60, after: 200 }, children: [R('Como ler: ', { bold: true, color: 'A34316', size: 21 }), R(b.nota, { size: 21 })] }));
    else if (b.p || b.falta) corpo.push(new X.Paragraph({ keepNext: /:$/.test(b.p || ''), children: [R(b.p || '[' + b.falta + ']', b.falta ? { highlight: 'yellow' } : {})] }));
    else {
      const P = b.cab.map((c, i) => Math.max(8, ...[c, ...b.L.map(l => l[i])].map(v => Math.min(34, Math.max(...String(v).split(' ').map(q => q.length + 2), String(v).length * 0.6))))), s = P.reduce((a, c) => a + c, 0), w = P.map(v => Math.floor(v / s * larg)); w[0] += larg - w.reduce((a, c) => a + c, 0);
      const linha = (l, o = {}, cab) => new X.TableRow({ tableHeader: !!cab, cantSplit: true, children: l.map((v, i) => cel(v, w[i], i, o)) }), bd = { style: X.BorderStyle.SINGLE, size: 4, color: 'BFA6DF' };
      corpo.push(new X.Table({ width: { size: larg, type: X.WidthType.DXA }, columnWidths: w, borders: { top: bd, bottom: bd, left: bd, right: bd, insideHorizontal: bd, insideVertical: bd }, rows: [linha(b.cab, { bold: true, cor: 'FFFFFF', fundo: '4A148C', junto: true }, true), ...b.L.map((l, i) => linha(l, { junto: b.L.length < 15 && (b.tot || i < b.L.length - 1) })), ...(b.tot ? [linha(b.tot, { bold: true, fundo: 'F1EDF7' })] : [])] }), new X.Paragraph({ spacing: { before: 0, after: 80 }, children: [] }));
    }
  }
  const tit = (size, before, after, color = '4A148C') => ({ run: { font: 'Calibri', size, bold: true, color }, paragraph: { spacing: { before, after }, keepNext: true } });
  const doc = new X.Document({ creator: 'Projeto ON-RE@L · UCC Loures', title: TIT + ' ' + ano, language: { value: 'pt-PT' }, styles: { default: { document: { run: { font: 'Calibri', size: 23 }, paragraph: { spacing: { after: 140, line: 276, lineRule: X.LineRuleType.AUTO } } }, title: tit(40, 0, 80), heading1: tit(28, 320, 120), heading2: tit(24, 220, 100, '2D3A84') } },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1276, bottom: 1276, left: 1276, right: 1276 } } }, footers: { default: new X.Footer({ children: [new X.Paragraph({ alignment: X.AlignmentType.CENTER, children: [new X.TextRun({ size: 18, color: '666666', children: ['Projeto ON-RE@L · Saúde Escolar · ', X.PageNumber.CURRENT, ' de ', X.PageNumber.TOTAL_PAGES] })] })] }) }, children: corpo }] });
  const a = document.createElement('a'); a.href = URL.createObjectURL(await X.Packer.toBlob(doc)); a.download = 'ON-REAL_Relatorio_' + ano.replace('/', '-') + ($e('re-exp').checked ? '_explicado' : '') + '.docx'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
$e('re-word').onclick = async ev => { const b = ev.currentTarget; b.disabled = true; try { await criaWord(); } catch (x) { console.error(x); alert('Não foi possível criar o Word. ' + (x.message || '')); } b.disabled = false; };
