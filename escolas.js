/* ON-RE@L: mostra os agrupamentos e as escolas da equipa que está a usar a ferramenta.
   A equipa vem no endereço (?e=…), posto pelo portal, e fica guardada neste aparelho. Sem nada, é Loures.
   Uso: <script src="/escolas.js" data-campos="id-agrupamento:id-escola,…"></script>, antes do código da ferramenta. */
(function () {
  const API = 'https://on-real-esopo.vercel.app/api/equipa?e=';
  const pares = (document.currentScript.dataset.campos || '').split(',').filter(Boolean).map((p) => p.split(':'));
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

  const fixos = [];
  const vigia = (el, depois) => { // as ferramentas mudam .value diretamente: assim a lista acompanha
    const d = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value');
    Object.defineProperty(el, 'value', { configurable: true, get() { return d.get.call(el); }, set(v) { d.set.call(el, v); depois(v); } });
  };
  pares.forEach(([idA, idE]) => {
    const sel = document.getElementById(idA), inp = idE && document.getElementById(idE);
    if (!sel) return;
    const vazio = sel.options[0].textContent;
    let lista = null, quero = '', lst = null;
    const mostraEscolas = () => {
      if (!inp) return;
      const a = (lista || []).find((x) => x.agrupamento === sel.value), es = (a && a.escolas) || [];
      if (!es.length) { lst.style.display = 'none'; inp.style.display = ''; return; }
      lst.replaceChildren(new Option('Selecionar escola...', ''), ...es.map((e) => new Option(e, e)));
      const v = inp.value.trim().toUpperCase();
      lst.value = es.includes(v) ? v : '';
      if (v && !lst.value) Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, ''); // escola que já não está na lista
      lst.style.display = ''; inp.style.display = 'none';
    };
    if (inp) {
      lst = document.createElement('select');
      lst.style.cssText = sel.style.cssText; lst.className = inp.className; lst.id = idE + '-lista';
      lst.setAttribute('aria-label', 'Escola'); lst.style.display = 'none';
      inp.before(lst);
      lst.onchange = () => { inp.value = lst.value; };
      vigia(inp, () => { if (document.activeElement !== inp) mostraEscolas(); });
    }
    sel.addEventListener('change', () => { quero = ''; if (inp) inp.value = ''; mostraEscolas(); });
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
