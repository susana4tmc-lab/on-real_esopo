// Configuração guiada das escolas e turmas de um agrupamento: nada se escreve «a olho».
// Cada escola chama às turmas o que quiser (7.º A, 7.º T1, 3.º G-INF, Sala 1). Não se uniformiza o nome: cola-se a lista
// e, nas sessões, escolhe-se. Guarda-se no formato de sempre: «ESCOLA: 7A, 7B».
// (O mesmo ficheiro existe no Portal e no Dashboard.)
(function () {
  const css = `.tg-escola{border:1px solid #bfa6df;border-radius:10px;padding:10px 12px;margin:10px 0}
.tg label{display:block;font-weight:700;font-size:.85rem;margin:8px 0 4px}
.tg input,.tg select,.tg textarea{font:inherit;font-size:1rem;padding:9px;border-radius:8px;border:1.5px solid #bfa6df;background:#fff;color:#1a1a2e;width:100%;box-sizing:border-box}
.tg-linha{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.tg button{font:inherit;font-weight:700;border-radius:8px;cursor:pointer;border:1.5px solid #4A148C;background:#fff;color:#4A148C;padding:7px 11px}
.tg-letra{min-width:40px}.tg-letras{margin-top:8px}.tg-letras[hidden],.tg-outralinha[hidden]{display:none}.tg-outralinha{margin-top:8px}.tg-outralinha input{flex:1;min-width:180px}.tg-fich{border:1.5px dashed #7B3FB5;border-radius:10px;padding:4px 12px 12px;margin:12px 0}.tg-quebra{flex-basis:100%;height:0}
.tg-arruma{border-top:1px solid #bfa6df;margin-top:10px}.tg .tg-arruma select{flex:1;min-width:180px;width:auto}
.tg button[aria-pressed="true"],.tg button.tg-chip{background:#4A148C;color:#fff}
.tg button.tg-fora{border:0;background:none;color:#b3261e;padding:8px 0 0}
.tg button.tg-mais{margin-top:6px}
.tg button.tg-junta{margin-top:6px}.tg-atalho{margin-top:10px}.tg-atalho summary{cursor:pointer;font-size:.9rem;color:#4A148C;text-decoration:underline}
.tg-nada{font-size:.85rem;opacity:.75;margin:4px 0}`;
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css }));
  const el = (tag, cls, txt) => Object.assign(document.createElement(tag), cls ? { className: cls } : {}, txt ? { textContent: txt } : {});
  const limpa = (t) => String(t || '').toUpperCase().replace(/[\s.ºª°]/g, '').slice(0, 24);
  const ordem = (a, b) => (parseInt(a) || 99) - (parseInt(b) || 99) || a.localeCompare(b, 'pt', { numeric: true });
  let n = 0;
  // «7.º A, B, C e D», «7.º: T1, T2» ou «7.º A B C»: o ano escrito uma só vez vale para as turmas seguintes da mesma linha.
  const comAno = (linha) => {
    let l = linha, ano = '';
    if (/^\s*\d{1,2}\s*[.ºª°]/.test(l) || /^\s*\d{1,2}\s*[:,A-Za-z]/.test(l)) l = l.replace(/\s+e\s+/g, ',').replace(/^(\s*\d{1,2}\s*[.ºª°]*\s*(?:ano)?)\s*:/i, '$1,').replace(/^(\s*\d{1,2}\s*[.ºª°]*\s*(?:ano\s+)?)((?:[A-Za-z]\d{0,2}\s+)+[A-Za-z]\d{0,2})\s*$/, (_, y, r) => y + ',' + r.trim().split(/\s+/).join(','));
    return l.split(/[,;]/).map((x) => {
      const y = x.match(/^\s*(\d{1,2})(?!\d)/);
      if (y) { ano = y[1]; return /^\s*\d{1,2}\s*[.ºª°]*\s*(ano)?\s*$/i.test(x) ? '' : x; }
      return ano && /^\s*([A-Za-z]|[A-Za-z]{1,3}\s?\d{1,2})\s*$/.test(x) ? ano + x.trim() : x;
    });
  };
  // Lê uma lista escrita ou colada: do Excel (colunas), de um PDF («5.º A  5.º ano  20») ou à mão («7A, 7B»).
  window.leLista = (texto) => String(texto || '').split('\n').flatMap(comAno).flatMap((l) => {
    let x = l.replace(/\u00a0/g, ' ').trim().split(/\t|\s{2,}/)[0]; // só a primeira coluna
    x = x.replace(/\s+(\d{1,2}\s*[.ºª°]*\s*ano|pr[ée][- ]?escolar)\b.*$/i, '').replace(/^turma\s+(?=\S)/i, '').trim();
    if (!x || /^(turmas?|total|n[ií]vel|p[áa]gina|n\.?[ºo°])\b/i.test(x) || /^\d+\s*[.ºª°]*\s*(ano)?$/i.test(x) || /\(\d+ turmas?\)/i.test(x)) return [];
    const m = x.match(/\d{1,2}\s*[.ºª°]*\s*[A-Za-z]\d{0,2}(?=\s|$)/g); // «5A 5B 5C» na mesma linha
    return (m && m.length > 1 ? m : [x]).map(limpa);
  }).filter(Boolean);

  // Ficheiro com a lista de turmas (Excel, CSV ou PDF). É lido aqui, no computador da pessoa: não é enviado para lado nenhum,
  // e só se aproveitam os nomes das escolas e das turmas (se tiver nomes de alunos, são ignorados).
  const traz = (src) => new Promise((ok, no) => { const x = el('script'); x.src = src; x.onload = ok; x.onerror = () => no(Error('Sem ligação para ler o ficheiro. Tentem outra vez.')); document.head.append(x); });
  async function linhasDe(f) {
    if (f.size > 15e6) throw Error('O ficheiro é grande demais. Copiem a coluna das turmas e colem-na.');
    if (/\.pdf$/i.test(f.name)) {
      if (!window.pdfjsLib) await traz('/ler/pdf.min.js');
      pdfjsLib.GlobalWorkerOptions.workerSrc = '/ler/pdf.worker.min.js';
      const pdf = await pdfjsLib.getDocument({ data: await f.arrayBuffer(), isEvalSupported: false }).promise, fora = [];
      for (let p = 1; p <= Math.min(pdf.numPages, 60); p++) {
        const linhas = [];
        for (const i of (await (await pdf.getPage(p)).getTextContent()).items) {
          if (!i.str.trim()) continue;
          const y = i.transform[5]; let l = linhas.find((q) => Math.abs(q.y - y) < 3);
          if (!l) linhas.push(l = { y, i: [] }); l.i.push({ x: i.transform[4], w: i.width, h: i.height || 10, s: i.str });
        }
        linhas.sort((a, b) => b.y - a.y).forEach((l) => { // espaço grande entre dois textos = outra coluna
          const c = []; let fim = null;
          l.i.sort((a, b) => a.x - b.x).forEach((q) => { const d = fim === null ? 99 : q.x - fim; if (d > q.h * 0.9) c.push(q.s); else c[c.length - 1] += (d > q.h * 0.15 ? ' ' : '') + q.s; fim = q.x + q.w; });
          fora.push(c.map((v) => v.trim()));
        });
      }
      if (!fora.length) throw Error('Este PDF é uma imagem e não se consegue ler. Escrevam as turmas à mão.');
      return [{ nome: '', linhas: fora }];
    }
    if (!/\.(xlsx|xlsm|xls|ods|csv|txt)$/i.test(f.name)) throw Error('Só dá para ler Excel, CSV ou PDF. Se for Word, copiem as turmas e colem-nas em baixo.');
    if (!window.XLSX) await traz('/ler/xlsx.full.min.js');
    const wb = /\.(csv|txt)$/i.test(f.name) ? XLSX.read(await f.text(), { type: 'string', raw: true }) : XLSX.read(await f.arrayBuffer());
    return wb.SheetNames.map((n) => ({ nome: wb.SheetNames.length > 1 ? n : '', linhas: XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '' }).map((l) => l.map((v) => String(v).replace(/\s+/g, ' ').trim())) }));
  }
  const EH_ESCOLA = /^(EB|EBI|JI|ES|EBS|EPE|Escola|Jardim|Col[ée]gio)\b/i;
  const EH_TURMA = /^(\d{1,2}\s*[.ºª°]*\s*(ano\s*)?[-–/ ]?\s*[A-Z][\w-]{0,8}(\s?[-–]\s?[\w]+| [A-Z]{2,5})?|(Sala|Turma)\s.{1,20}|PIEF.*|CEF.*)$/i;
  const EH_ANO = /^\d{1,2}\s*[.ºª°]*\s*ano$/i;
  // Devolve [{nome, turmas}] por escola, pela ordem do ficheiro.
  window.escolasDoFicheiro = function (folhas) {
    const m = new Map(), poe = (e, x) => { e = e.replace(/\s+/g, ' ').trim(); if (!m.has(e)) m.set(e, new Set()); m.get(e).add(x); };
    for (const { nome, linhas } of folhas) {
      let atual = nome, cT = -1, cE = -1, cA = -1;
      for (const l of linhas) {
        const cheias = l.filter(Boolean); if (!cheias.length) continue;
        const h = cheias.join(' ').match(/^(.{3,70}?)\s*\(\s*\d+\s+turmas?\s*\)$/i);
        if (h) { atual = h[1]; continue; }
        const iT = l.findIndex((v) => /^(turmas?|sala|designa[çc][ãa]o da turma)$/i.test(v));
        if (iT >= 0 && cheias.length > 1) { cT = iT; cE = l.findIndex((v) => /^(escola|estabelecimento( de ensino)?|nome da escola)$/i.test(v)); cA = l.findIndex((v) => /^ano( de escolaridade)?$/i.test(v)); continue; }
        if (cheias.length === 1 && EH_ESCOLA.test(cheias[0]) && !EH_TURMA.test(cheias[0])) { atual = cheias[0]; continue; }
        if (/^total\b/i.test(cheias[0])) continue;
        if (cT >= 0) {
          let v = (l[cT] || '').trim(); const a = cA >= 0 && (l[cA] || '').match(/^(\d{1,2})/);
          if (v && a && /^[A-Z]/i.test(v) && !/^(sala|turma)\b/i.test(v) && !EH_TURMA.test(v)) v = a[1] + v; // ano numa coluna, letra noutra
          else if (v && a && /^turma\s/i.test(v)) v = a[1] + v.replace(/^turma\s+/i, '');
          if (v && (EH_TURMA.test(v) || a) && !EH_ANO.test(v)) poe(cE >= 0 && l[cE] ? l[cE] : atual, limpa(v));
        } else cheias.filter((v) => EH_TURMA.test(v) && !EH_ANO.test(v)).forEach((v) => poe(atual, limpa(v)));
      }
    }
    return [...m].map(([nome, x]) => ({ nome, turmas: [...x] }));
  };

  // «EB do Infantado», «Escola Básica do Infantado» e «EB Infantado» são a mesma; «EB Manjoeira» e «JI Manjoeira» não.
  const chaveEsc = (v) => {
    const x = v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ');
    const tipo = /\b(JI|JARDIM)\b/.test(x) && !/\bEB|BASICA/.test(x) ? 'JI' : /\b(ES|SECUNDARIA)\b/.test(x) && !/\bEB|BASICA/.test(x) ? 'ES' : /\bEB|BASICA/.test(x) ? 'EB' : '';
    return { tipo, nome: x.replace(/\b(EB[SI123]*|JI|ES|EPE|ESCOLA|BASICA|SECUNDARIA|JARDIM|INFANCIA|DE|DO|DA|DOS|DAS|E|COM|N|NO|SEDE)\b/g, ' ').replace(/\s+/g, ' ').trim() };
  };
  const mesmaEsc = (a, b) => { const x = chaveEsc(a), y = chaveEsc(b); return !!x.nome && x.nome === y.nome && (!x.tipo || !y.tipo || x.tipo === y.tipo); };
  // Turmas que vieram sem escola: tocam-se e escolhe-se para onde vão.
  function arruma(cx, lista, turmas) {
    cx.querySelector('.tg-arruma')?.remove();
    const d = el('div', 'tg-arruma'), chips = el('div', 'tg-linha'), l = el('div', 'tg-linha'), sel = el('select'), b = Object.assign(el('button', 'tg-poe', 'Pôr nesta escola'), { type: 'button' }), por = new Set(turmas), marc = new Set();
    const nomes = () => [...lista.querySelectorAll('.tg-escola')].filter((c) => c.querySelector('.tg-nome').value.trim());
    const enche = () => { const v = sel.value; sel.replaceChildren(new Option('Escolher a escola…', ''), ...nomes().map((c, i) => new Option(c.querySelector('.tg-nome').value, i))); sel.value = v; if (sel.selectedIndex < 0) sel.value = ''; };
    const desenha = () => { chips.replaceChildren(...[...por].sort(ordem).map((x) => { const q = Object.assign(el('button', 'tg-solta', x), { type: 'button' }); q.setAttribute('aria-pressed', marc.has(x)); q.onclick = () => { marc.has(x) ? marc.delete(x) : marc.add(x); desenha(); }; return q; })); if (!por.size) d.remove(); };
    sel.setAttribute('aria-label', 'Escola destas turmas'); sel.onfocus = sel.onpointerdown = enche;
    b.onclick = () => { const c = nomes()[sel.value]; if (sel.value === '' || !c || !marc.size) return; c.mete([...marc]); marc.forEach((x) => por.delete(x)); marc.clear(); desenha(); };
    d.append(el('label', '', 'Turmas por arrumar: toquem nas de uma escola e escolham a escola'), chips, l); l.style.marginTop = '8px'; l.append(sel, b); cx.append(d); enche(); desenha();
  }

  function escola(lista, nome, turmas, ver) {
    const caixa = el('div', 'tg-escola'), id = 'tg' + ++n, sel = new Set(turmas);
    const l1 = el('label', '', '2. Nome da escola'); l1.htmlFor = id;
    const inp = Object.assign(el('input', 'tg-nome'), { id, value: nome, maxLength: 80, placeholder: 'ex.: EB das Fontainhas', readOnly: ver });
    const titulo = el('label', '', '3. Turmas desta escola'), chips = el('div', 'tg-linha tg-turmas');
    caixa.append(l1, inp, titulo, chips);
    let ano, letras;
    const desenha = () => {
      chips.replaceChildren(...[...sel].sort(ordem).map((t) => {
        const b = Object.assign(el('button', 'tg-chip', ver ? t : t + ' ✕'), { type: 'button', disabled: ver, title: 'Tirar a turma ' + t });
        b.onclick = () => { sel.delete(t); desenha(); };
        return b;
      }));
      if (!sel.size) chips.append(el('span', 'tg-nada', 'Ainda sem turmas.'));
      caixa.dataset.turmas = [...sel].sort(ordem).join(', ');
      if (letras) letras.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', sel.has(ano.value + b.textContent)));
    };
    if (!ver) {
      const l2 = el('label', '', 'Escrevam ou colem as turmas, com o nome que a escola lhes dá'); l2.htmlFor = id + 'c';
      const campo = Object.assign(el('textarea', 'tg-cola'), { id: id + 'c', rows: 3, placeholder: 'Uma por linha, ou separadas por vírgulas.\nPodem copiar a coluna das turmas do Excel ou de um PDF.' });
      const diz = el('p', 'tg-nada'); diz.setAttribute('role', 'status'); diz.hidden = true;
      const junta = Object.assign(el('button', 'tg-junta', 'Juntar estas turmas'), { type: 'button' });
      caixa.junta = () => {
        const L = leLista(campo.value), novas = new Set(L.filter((x) => !sel.has(x)));
        if (!campo.value.trim()) return;
        novas.forEach((x) => sel.add(x)); diz.hidden = false;
        diz.textContent = !L.length ? 'Não encontrei turmas neste texto.' : novas.size + (novas.size === 1 ? ' turma nova' : ' turmas novas') + '. Confirmem a lista em cima; para tirar uma, toquem nela.';
        if (L.length) campo.value = '';
        desenha();
      };
      junta.onclick = caixa.junta;
      const atalho = Object.assign(el('details', 'tg-atalho'), { open: true }), l3 = el('label', '', 'Escolham o ano e toquem nas turmas'); l3.htmlFor = id + 'a';
      atalho.append(el('summary', '', 'Ou escolher por ano: A, B, C, T1, CT1…'), l3);
      ano = el('select', 'tg-ano'); ano.id = id + 'a';
      ano.add(new Option('Ano…', ''));
      for (let a = 1; a <= 12; a++) ano.add(new Option(a + '.º ano', a));
      letras = el('div', 'tg-linha tg-letras'); letras.hidden = true;
      for (const L of [...'ABCDEFGHIJKL', '', ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => 'T' + i)]) {
        if (!L) { letras.append(el('span', 'tg-quebra')); continue; } // as turmas T1, T2… ficam na linha de baixo
        const b = Object.assign(el('button', 'tg-letra', L), { type: 'button' });
        b.onclick = () => { const x = ano.value + L; sel.has(x) ? sel.delete(x) : sel.add(x); desenha(); };
        letras.append(b);
      }
      const outra = el('div', 'tg-linha tg-outralinha'), des = Object.assign(el('input', 'tg-outra'), { placeholder: 'Outra designação (ex.: CT1, PT4)', maxLength: 16 }), mete = Object.assign(el('button', 'tg-mete', 'Juntar'), { type: 'button' });
      des.setAttribute('aria-label', 'Outra designação da turma deste ano'); outra.hidden = true;
      mete.onclick = () => { des.value.split(/[,;]/).map(limpa).filter(Boolean).forEach((x) => sel.add(/^\d/.test(x) ? x : ano.value + x)); des.value = ''; desenha(); des.focus(); };
      des.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); mete.click(); } };
      outra.append(des, mete);
      caixa.outra = () => { if (ano.value && des.value.trim()) mete.click(); };
      ano.onchange = () => { letras.hidden = outra.hidden = !ano.value; desenha(); };
      atalho.append(ano, letras, outra);
      const fora = Object.assign(el('button', 'tg-fora', 'Tirar esta escola'), { type: 'button' });
      fora.onclick = () => caixa.remove();
      caixa.append(l2, campo, junta, diz, atalho, fora);
    }
    caixa.mete = (L) => { L.forEach((x) => sel.add(x)); desenha(); };
    desenha(); lista.append(caixa); return caixa;
  }

  // Põe num elemento as escolas de um agrupamento. a = {escolas:[nomes], turmas:{nome:[...]}}
  window.poeEscolas = function (onde, a, ver) {
    const tg = el('div', 'tg'), lista = el('div');
    tg.append(lista);
    (a.escolas.length ? a.escolas : ver ? [] : ['']).forEach((e) => escola(lista, e, (a.turmas || {})[e] || [], ver));
    if (!ver) {
      const mais = Object.assign(el('button', 'tg-mais', '+ Acrescentar escola'), { type: 'button' });
      mais.onclick = () => escola(lista, '', [], false).querySelector('input').focus();
      tg.append(mais);
    }
    if (!ver) {
      const cx = el('div', 'tg-fich'), id = 'tg' + ++n, l = el('label', '', 'Têm a lista das turmas num ficheiro? Anexem-no (Excel ou PDF)'), f = Object.assign(el('input', 'tg-ficheiro'), { type: 'file', id, accept: '.xlsx,.xlsm,.xls,.ods,.csv,.txt,.pdf' }), diz = el('p', 'tg-nada');
      l.htmlFor = id; diz.setAttribute('role', 'status'); diz.textContent = 'O ficheiro é lido só neste computador. Aproveitam-se apenas os nomes das escolas e das turmas. Se já escreveram as escolas, cada turma é encaixada na sua. Quem não tiver ficheiro preenche à mão, em baixo.';
      f.onclick = () => { f.value = ''; };
      f.onchange = async () => {
        if (!f.files[0]) return; diz.textContent = 'A ler o ficheiro…';
        try {
          const L = escolasDoFicheiro(await linhasDe(f.files[0])), tot = L.reduce((s, e) => s + e.turmas.length, 0);
          if (!tot) throw Error('Não encontrei turmas neste ficheiro. Copiem a coluna das turmas e colem-na em baixo.');
          const nome = (c) => c.querySelector('.tg-nome').value.trim(), cxs = () => [...lista.querySelectorAll('.tg-escola')], ja = cxs().filter(nome);
          let soltas = false, novas = 0;
          for (const e of L) {
            if (!e.nome && ja.length > 1) { arruma(cx, lista, e.turmas); soltas = true; continue; }
            let c = !e.nome && ja.length === 1 ? ja[0] : cxs().find((q) => nome(q) && (nome(q).toUpperCase() === e.nome.toUpperCase() || mesmaEsc(nome(q), e.nome)));
            if (!c) { c = cxs().find((q) => !nome(q) && !q.dataset.turmas) || escola(lista, '', [], false); c.querySelector('.tg-nome').value = e.nome; if (e.nome) novas++; }
            c.mete(e.turmas);
          }
          diz.textContent = '✓ Encontrei ' + tot + (tot === 1 ? ' turma' : ' turmas') + (L.length > 1 || L[0].nome ? ' em ' + L.length + (L.length === 1 ? ' escola' : ' escolas') : '') + '. '
            + (ja.length && novas ? novas + (novas === 1 ? ' escola não estava na vossa lista e foi acrescentada: vejam se não está repetida. ' : ' escolas não estavam na vossa lista e foram acrescentadas: vejam se não estão repetidas. ') : '')
            + (soltas ? 'O ficheiro não diz a escola: arrumem-nas aqui em baixo. ' : cxs().some((c) => !nome(c) && c.dataset.turmas) ? 'Falta escrever o nome da escola. ' : '') + 'Confirmem e carreguem em «Guardar».';
        } catch (x) { diz.textContent = '⚠️ ' + (/[Pp]assword/.test(x.name + x.message) ? 'O ficheiro tem palavra-passe. Tirem-na ou preencham à mão.' : /^(Só|O |Este|Não|Sem)/.test(x.message) ? x.message : 'Não foi possível ler o ficheiro. Preencham à mão, em baixo.'); }
      };
      cx.append(l, f, diz); tg.prepend(cx);
    }
    onde.append(tg);
  };
  // Devolve as linhas «ESCOLA: turmas». Uma escola sem nome mas com turmas dá erro no servidor, para não se perder calada.
  window.leEscolas = (onde) => [...onde.querySelectorAll('.tg-escola')].map((c) => {
    if (c.junta) { c.junta(); c.outra(); } // turmas escritas e ainda não juntas não se perdem
    const nome = c.querySelector('.tg-nome').value.replace(/[:\t]/g, ' ').trim(), t = c.dataset.turmas;
    return t ? nome + ': ' + t : nome;
  }).filter(Boolean);
})();
