/* ON-RE@L: mostra os agrupamentos e as escolas da equipa que está a usar a ferramenta.
   A equipa vem no endereço (?e=…), posto pelo portal, e fica guardada neste aparelho. Sem nada, é Loures.
   Se a escola tiver turmas na lista, a turma também se escolhe, em vez de se escrever. data-anos="7-12" mostra só as desse ciclo.
   Uso: <script src="/escolas.js" data-campos="id-agrupamento:id-escola:id-turma,…" data-anos="1-4"></script>, antes do código da ferramenta. */
(function () {
  const API = 'https://on-real-esopo.vercel.app/api/equipa?e=';
  const pares = (document.currentScript.dataset.campos || '').split(',').filter(Boolean).map((p) => p.split(':'));
  const [anoMin, anoMax] = (document.currentScript.dataset.anos || '1-12').split('-').map(Number);
  const normT = (t) => String(t || '').toUpperCase().replace(/[\s.ºª°]/g, '');
  const guarda = { le(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, poe(k, v) { try { localStorage.setItem(k, v); } catch (e) { } } };
  const valida = (x) => (/^[a-z0-9-]{3,30}$/.test(x || '') ? x : null);
  const equipa = valida(new URLSearchParams(location.search).get('e')) || valida(guarda.le('onreal_equipa')) || 'loures';
  guarda.poe('onreal_equipa', equipa);
  window.ONREAL_EQUIPA = equipa;

  // Registo sem agrupamento noutra equipa: leva a equipa escrita, para não ir parar a Loures. Nada se perde.
  if (equipa !== 'loures') {
    const envia = window.fetch;
    window.fetch = function (u, o) {
      if (o && o.method === 'POST' && typeof o.body === 'string' && String(u).includes('/rest/v1/')) try {
        const c = JSON.parse(o.body);
        if ('agrupamento' in c && !String(c.agrupamento || '').replace('—', '').trim()) o = Object.assign({}, o, { body: JSON.stringify(Object.assign(c, { agrupamento: 'SEM AGRUPAMENTO (' + equipa + ')' })) });
      } catch (e) { }
      return envia.call(this, u, o);
    };
  }

  // Cópia de segurança, só para quando o envio falha. Em cima, para ler no Excel; em baixo, o código que o Portal lê.
  window.ONREAL_copia = (tabela, corpo, nome) => {
    corpo = JSON.parse(JSON.stringify(corpo));
    if (equipa !== 'loures' && !String(corpo.agrupamento || '').replace('—', '').trim()) corpo.agrupamento = 'SEM AGRUPAMENTO (' + equipa + ')';
    const L = [['Cópia ON-RE@L: ' + nome], ['Para enviar: Portal, «A minha equipa», ponto 3. Não alterar este ficheiro.'], []];
    const listas = [];
    for (const [k, v] of Object.entries(corpo)) if (v && typeof v === 'object') listas.push([k, v]); else L.push([k, v === true ? 'Sim' : v === false ? 'Não' : v == null ? '' : v]);
    listas.forEach(([k, v]) => {
      const it = Object.entries(v); L.push([], [k]);
      if (it.length && it.every(([, x]) => x && typeof x === 'object' && !Array.isArray(x))) {
        const c = [...new Set(it.flatMap(([, x]) => Object.keys(x)))];
        L.push(['', ...c]); it.forEach(([n, x]) => L.push([Array.isArray(v) ? +n + 1 : n, ...c.map((y) => x[y] == null ? '' : typeof x[y] === 'object' ? [].concat(x[y]).join(' | ') : x[y] === true ? 'Sim' : x[y] === false ? 'Não' : x[y])]));
      } else it.forEach(([n, x]) => L.push(Array.isArray(v) ? ['', x] : [n, x]));
    });
    const bin = new TextEncoder().encode(JSON.stringify({ tabela, corpo, em: new Date().toISOString() }));
    let b = ''; bin.forEach((x) => { b += String.fromCharCode(x); }); b = btoa(b);
    const p = b.match(/.{1,1000}/g); L.push([], ['Código para o Portal']); p.forEach((x, i) => L.push(['ONREAL1', i + 1, p.length, x + '~']));
    const csv = '\uFEFF' + L.map((l) => l.map((x) => '"' + String(x).replace(/"/g, '""') + '"').join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = ('onreal_' + nome + '_' + (corpo.turma || '') + '_' + (corpo.data_sessao || new Date().toISOString().slice(0, 10))).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-') + '.csv';
    a.click();
  };

  // «Existem intervenções anteriores desta turma?» Só Sim, Não ou Não sei; se sim, quais. A lista é igual em todas as ferramentas.
  // Intervenção nova: acrescenta-se aqui e em INTERV_NOME, no dashboard.html (o código não se muda depois de usado).
  // valor(): 'nao', 'nao_sei', 'contos,fazedor', null se falta responder, undefined se não se aplica (encarregados de educação).
  const INTERV = [['contos', 'Contos, Capas e Carapaças'], ['fazedor', 'O Fazedor e a Ampulheta'], ['cha', 'A Cena do Chá'], ['pais', 'A Cena do Chá com encarregados de educação']];
  window.ONREAL_anterior = (o) => {
    const el = (id) => document.getElementById(id), ops = INTERV;
    const chaveT = () => o.campos.map((id) => normT((el(id) || {}).value)).join('|'), semT = () => !normT((el(o.campos[2]) || {}).value);
    let resp = '', quais = new Set(), dona = '';
    if (!el('onr-ant-css')) { const s = document.createElement('style'); s.id = 'onr-ant-css'; s.textContent = '.onr-ant{text-align:left;margin:14px 0 18px;grid-column:1/-1;flex-basis:100%;font-family:inherit}.onr-ant[hidden],.onr-ant [hidden]{display:none!important}.onr-ant p{margin:0 0 8px;font-size:15px;font-weight:700;line-height:1.35;color:inherit}.onr-ant .l{display:flex;flex-wrap:wrap;gap:8px}.onr-ant .q{margin-top:12px}.onr-ant button{all:unset;box-sizing:border-box;cursor:pointer;min-height:44px;padding:10px 16px;border:2px solid rgba(128,128,150,.55);border-radius:12px;font-family:inherit;font-size:15px;font-weight:700;line-height:1.2;display:inline-flex;align-items:center}.onr-ant button:focus-visible{outline:3px solid #ff7a1f;outline-offset:2px}.onr-ant button[aria-checked=true]{background:#4a148c;border-color:#4a148c;color:#fff}.onr-ant.esc button[aria-checked=true]{background:#ffb06b;border-color:#ffb06b;color:#1a1a2e}.onr-ant .e{margin:8px 0 0;font-size:14px;color:#c62828}.onr-ant.esc .e{color:#ffb4b4}'; document.head.append(s); }
    const cx = document.createElement('div'); cx.className = 'onr-ant' + (o.escuro ? ' esc' : '');
    const linha = (t, papel, itens, clica) => {
      const p = document.createElement('p'), l = document.createElement('div'); p.textContent = t; l.className = 'l'; l.setAttribute('role', papel === 'radio' ? 'radiogroup' : 'group'); l.setAttribute('aria-label', t);
      itens.forEach(([v, n]) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = v; b.textContent = n; b.setAttribute('role', papel); b.onclick = () => { clica(v); dona = chaveT(); erro.hidden = true; ver(); }; l.append(b); });
      return [p, l];
    };
    const erro = document.createElement('p'); erro.className = 'e'; erro.setAttribute('role', 'alert'); erro.hidden = true;
    const q = document.createElement('div'); q.className = 'q';
    cx.append(...linha('Existem intervenções anteriores desta turma no projeto ON-RE@L?', 'radio', [['sim', 'Sim'], ['nao', 'Não'], ['nao_sei', 'Não sei']], (v) => { resp = v; if (v !== 'sim') quais.clear(); }));
    q.append(...linha('Quais?', 'checkbox', ops, (v) => { if (!quais.delete(v)) quais.add(v); }));
    cx.append(q, erro);
    const limpa = () => { resp = ''; quais.clear(); dona = ''; erro.hidden = true; ver(); };
    const ver = () => {
      cx.hidden = normT((el(o.campos[2]) || {}).value) === 'EE'; q.hidden = resp !== 'sim';
      cx.querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', b.getAttribute('role') === 'radio' ? b.dataset.v === resp : quais.has(b.dataset.v)));
    };
    // Mudou a turma: a resposta era da outra, volta a perguntar-se.
    const confere = () => { const k = chaveT(); if (resp && dona !== k) { if (dona.split('|')[2]) return limpa(); dona = k; } ver(); };
    document.addEventListener('change', () => setTimeout(confere)); document.addEventListener('click', () => setTimeout(confere));
    o.depois.after(cx); ver();
    return {
      limpa, semTurma: semT,
      valor() { confere(); return cx.hidden ? undefined : resp === 'sim' ? (quais.size ? ops.map((x) => x[0]).filter((x) => quais.has(x)).join() : null) : resp || null; },
      repoe(v) { limpa(); if (!v) return; if (v === 'nao' || v === 'nao_sei') resp = v; else { resp = 'sim'; v.split(',').forEach((x) => quais.add(x)); } dona = chaveT(); ver(); },
      falta() { erro.textContent = resp === 'sim' ? 'Escolha quais.' : 'Falta responder: Sim, Não ou Não sei.'; erro.hidden = false; cx.scrollIntoView({ block: 'center' }); },
    };
  };

  const fixos = [];
  const vigia = (el, depois) => { // as ferramentas mudam .value diretamente: assim a lista acompanha
    const d = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value');
    Object.defineProperty(el, 'value', { configurable: true, get() { return d.get.call(el); }, set(v) { d.set.call(el, v); depois(v); } });
  };
  const cru = (el, v) => Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v);
  const mostradores = [];
  window.mostraTurmas = () => mostradores.forEach((f) => f());
  pares.forEach(([idA, idE, idT]) => {
    const sel = document.getElementById(idA), inp = idE && document.getElementById(idE), tur = idT && document.getElementById(idT);
    if (!sel) return;
    const vazio = sel.options[0].textContent;
    let lista = null, quero = '', lst = null, lstT = null, outra = false;
    const turmas = () => {
      const a = (lista || []).find((x) => x.agrupamento === sel.value), m = (a && a.turmas) || {};
      const t = inp ? m[inp.value.trim().toUpperCase()] || [] : Object.values(m).flat();
      return [...new Set(t)].filter((x) => { const n = parseInt(x, 10); return !n || (n >= anoMin && n <= anoMax); })
        .sort((x, y) => x.localeCompare(y, 'pt', { numeric: true }));
    };
    const verTurmas = () => {
      if (!tur) return;
      const L = turmas(), v = normT(tur.value);
      if (v === 'EE') { lstT.style.display = 'none'; return; } // encarregados de educação: quem manda é a ferramenta
      if (!L.length) { lstT.style.display = 'none'; tur.style.display = ''; outra = false; return; }
      if (v && !L.includes(v)) outra = true; else if (v) { outra = false; cru(tur, v); }
      lstT.replaceChildren(new Option('Selecionar turma...', ''), ...L.map((x) => new Option(x, x)), new Option('Outra turma (escrever)', '*'));
      lstT.value = outra ? '*' : v; lstT.style.display = ''; tur.style.display = outra ? '' : 'none';
    };
    const limpaTurma = () => { if (tur && normT(tur.value) !== 'EE') { outra = false; cru(tur, ''); } };
    const mostraEscolas = () => {
      if (!inp) return verTurmas();
      const a = (lista || []).find((x) => x.agrupamento === sel.value), es = (a && a.escolas) || [];
      if (!es.length) { lst.style.display = 'none'; inp.style.display = ''; return verTurmas(); }
      lst.replaceChildren(new Option('Selecionar escola...', ''), ...es.map((e) => new Option(e, e)));
      const v = inp.value.trim().toUpperCase();
      lst.value = es.includes(v) ? v : '';
      if (v && !lst.value) cru(inp, ''); // escola que já não está na lista
      lst.style.display = ''; inp.style.display = 'none'; verTurmas();
    };
    if (tur) {
      lstT = document.createElement('select');
      lstT.style.cssText = sel.style.cssText; lstT.className = tur.className; lstT.id = idT + '-lista';
      lstT.setAttribute('aria-label', 'Turma'); lstT.style.display = 'none';
      tur.before(lstT);
      lstT.onchange = () => { outra = lstT.value === '*'; cru(tur, outra ? '' : lstT.value); verTurmas(); if (outra) tur.focus(); };
      vigia(tur, () => { if (document.activeElement !== tur) { if (!tur.value) outra = false; verTurmas(); } });
      mostradores.push(verTurmas);
    }
    if (inp) {
      lst = document.createElement('select');
      lst.style.cssText = sel.style.cssText; lst.className = inp.className; lst.id = idE + '-lista';
      lst.setAttribute('aria-label', 'Escola'); lst.style.display = 'none';
      inp.before(lst);
      lst.onchange = () => { limpaTurma(); inp.value = lst.value; };
      inp.addEventListener('change', verTurmas);
      vigia(inp, () => { if (document.activeElement !== inp) mostraEscolas(); });
    }
    sel.addEventListener('change', () => { quero = ''; limpaTurma(); if (inp) inp.value = ''; mostraEscolas(); });
    vigia(sel, (v) => { quero = sel.value === v ? '' : v; mostraEscolas(); });
    fixos.push((nova, aviso) => {
      const antes = quero || sel.value;
      if (nova) {
        lista = nova;
        sel.replaceChildren(new Option(vazio, ''), ...nova.map((x) => new Option(x.agrupamento, x.agrupamento)));
        if (equipa === 'loures') sel.add(new Option('Outro', 'Outro'));
        if (!nova.length) sel.options[0].textContent = 'Faltam os agrupamentos: portal, «A minha equipa»';
      } else sel.replaceChildren(new Option(aviso, ''));
      sel.value = antes; if (sel.selectedIndex < 0) sel.value = '';
      mostraEscolas();
    });
  });
  const aplica = (nova, aviso) => fixos.forEach((f) => f(nova, aviso));
  const chave = 'onreal_escolas_' + equipa;
  let guardada = null;
  try { guardada = JSON.parse(guarda.le(chave) || 'null'); } catch (e) { }
  if (guardada) aplica(guardada); else if (equipa !== 'loures') aplica(null, 'A carregar as escolas...');
  if (pares.length) fetch(API + equipa).then((r) => { if (!r.ok) throw 0; return r.json(); })
    .then((d) => { guarda.poe(chave, JSON.stringify(d.escolas)); if (JSON.stringify(d.escolas) !== JSON.stringify(guardada)) aplica(d.escolas); })
    .catch(() => { if (!guardada && equipa !== 'loures') aplica(null, 'Sem ligação: atualiza a página'); });
})();
