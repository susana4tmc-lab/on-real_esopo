// Configuração guiada das escolas e turmas de um agrupamento: nada se escreve «a olho».
// As turmas escolhem-se por ano e letra. Guarda-se no formato de sempre: «ESCOLA: 7A, 7B».
// (O mesmo ficheiro existe no Portal e no Dashboard.)
(function () {
  const css = `.tg-escola{border:1px solid #bfa6df;border-radius:10px;padding:10px 12px;margin:10px 0}
.tg label{display:block;font-weight:700;font-size:.85rem;margin:8px 0 4px}
.tg input,.tg select{font:inherit;font-size:1rem;padding:9px;border-radius:8px;border:1.5px solid #bfa6df;background:#fff;color:#1a1a2e;width:100%;box-sizing:border-box}
.tg-linha{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.tg-linha select,.tg-linha input{width:auto;max-width:100%}
.tg button{font:inherit;font-weight:700;border-radius:8px;cursor:pointer;border:1.5px solid #4A148C;background:#fff;color:#4A148C;padding:7px 11px}
.tg-letra{min-width:40px}.tg-letras{margin-top:8px}.tg-letras[hidden]{display:none}
.tg button[aria-pressed="true"],.tg button.tg-chip{background:#4A148C;color:#fff}
.tg button.tg-fora{border:0;background:none;color:#b3261e;padding:8px 0 0}
.tg button.tg-mais{margin-top:6px}
.tg-nada{font-size:.85rem;opacity:.75;margin:4px 0}`;
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css }));
  const el = (tag, cls, txt) => Object.assign(document.createElement(tag), cls ? { className: cls } : {}, txt ? { textContent: txt } : {});
  const limpa = (t) => String(t || '').toUpperCase().replace(/[\s.ºª°]/g, '').slice(0, 12);
  const ordem = (a, b) => (parseInt(a) || 99) - (parseInt(b) || 99) || a.localeCompare(b);
  let n = 0;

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
      const l2 = el('label', '', 'Escolham o ano e toquem nas letras'); l2.htmlFor = id + 'a';
      ano = el('select', 'tg-ano'); ano.id = id + 'a';
      ano.add(new Option('Ano…', ''));
      for (let a = 1; a <= 12; a++) ano.add(new Option(a + '.º ano', a));
      letras = el('div', 'tg-linha tg-letras'); letras.hidden = true;
      for (const L of 'ABCDEFGHIJ') {
        const b = Object.assign(el('button', 'tg-letra', L), { type: 'button' });
        b.onclick = () => { const t = ano.value + L; sel.has(t) ? sel.delete(t) : sel.add(t); desenha(); };
        letras.append(b);
      }
      ano.onchange = () => { letras.hidden = !ano.value; desenha(); };
      const outra = el('div', 'tg-linha'), campo = Object.assign(el('input', 'tg-outra'), { placeholder: 'Outra turma (ex.: PIEF)', maxLength: 12 }), junta = Object.assign(el('button', '', 'Juntar'), { type: 'button' });
      campo.setAttribute('aria-label', 'Outra turma, sem ano e letra');
      junta.onclick = () => { const t = limpa(campo.value); if (t) { sel.add(t); campo.value = ''; desenha(); } };
      campo.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); junta.click(); } };
      outra.style.marginTop = '8px'; outra.append(campo, junta);
      const fora = Object.assign(el('button', 'tg-fora', 'Tirar esta escola'), { type: 'button' });
      fora.onclick = () => caixa.remove();
      caixa.append(l2, ano, letras, outra, fora);
    }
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
    onde.append(tg);
  };
  // Devolve as linhas «ESCOLA: turmas». Uma escola sem nome mas com turmas dá erro no servidor, para não se perder calada.
  window.leEscolas = (onde) => [...onde.querySelectorAll('.tg-escola')].map((c) => {
    const nome = c.querySelector('.tg-nome').value.replace(/[:\t]/g, ' ').trim(), t = c.dataset.turmas;
    return t ? nome + ': ' + t : nome;
  }).filter(Boolean);
})();
