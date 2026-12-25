// Testes para amostras emparelhadas (a mesma turma, antes e depois). Conferidos com o SciPy.
(function (g) {
  const lnG = z => { const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]; let x = z, y = z, t = x + 5.5; t -= (x + 0.5) * Math.log(t); let s = 1.000000000190015; for (const q of c) s += q / ++y; return -t + Math.log(2.5066282746310005 * s / x); };
  function fc(x, a, b) { let m, c = 1, d = 1 - (a + b) * x / (a + 1); d = 1 / (Math.abs(d) < 1e-300 ? 1e-300 : d); let h = d;
    for (m = 1; m <= 500; m++) { const k = 2 * m; let aa = m * (b - m) * x / ((a - 1 + k) * (a + k)); d = 1 + aa * d; c = 1 + aa / c; d = 1 / (Math.abs(d) < 1e-300 ? 1e-300 : d); if (Math.abs(c) < 1e-300) c = 1e-300; h *= d * c; aa = -(a + m) * (a + b + m) * x / ((a + k) * (a + 1 + k)); d = 1 + aa * d; c = 1 + aa / c; d = 1 / (Math.abs(d) < 1e-300 ? 1e-300 : d); if (Math.abs(c) < 1e-300) c = 1e-300; const e = d * c; h *= e; if (Math.abs(e - 1) < 1e-13) break; } return h; }
  const beta = (x, a, b) => { if (x <= 0) return 0; if (x >= 1) return 1; const f = Math.exp(lnG(a + b) - lnG(a) - lnG(b) + a * Math.log(x) + b * Math.log(1 - x)); return x < (a + 1) / (a + b + 2) ? f * fc(x, a, b) / a : 1 - f * fc(1 - x, b, a) / b; };
  const pT = (t, gl) => beta(gl / (gl + t * t), gl / 2, 0.5); // bilateral
  const tCrit = gl => { let a = 0, b = 1000; for (let i = 0; i < 200; i++) { const m = (a + b) / 2; pT(m, gl) > 0.05 ? a = m : b = m; } return (a + b) / 2; };
  // Wilcoxon exato, com empates (postos médios) e sem as diferenças nulas.
  function wilcoxon(dif) {
    const d = dif.filter(x => Math.abs(x) > 1e-9), n = d.length; if (!n) return { n, p: 1 };
    const o = d.map(x => ({ a: Math.abs(x), s: x > 0 })).sort((x, y) => x.a - y.a);
    for (let i = 0; i < n;) { let j = i; while (j < n && Math.abs(o[j].a - o[i].a) < 1e-9) j++; for (let k = i; k < j; k++) o[k].r = i + j + 1; i = j; } // postos a dobrar, para serem inteiros
    const tot = o.reduce((a, q) => a + q.r, 0), mais = o.reduce((a, q) => a + (q.s ? q.r : 0), 0), W = Math.min(mais, tot - mais);
    let P = new Float64Array(tot + 1); P[0] = 1; for (const { r } of o) { const N = new Float64Array(tot + 1); for (let i = 0; i <= tot; i++) { if (!P[i]) continue; N[i] += P[i] / 2; N[i + r] += P[i] / 2; } P = N; }
    let p = 0; for (let i = 0; i <= W; i++) p += P[i]; return { n, p: Math.min(1, 2 * p) };
  }
  // pares = [[antes, depois], …]
  g.testePares = pares => {
    const d = pares.map(([a, b]) => b - a), n = d.length; if (!n) return { n: 0 };
    const m = d.reduce((a, b) => a + b, 0) / n, dp = n > 1 ? Math.sqrt(d.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1)) : 0, ep = dp / Math.sqrt(n), gl = n - 1, tem = n > 1 && dp > 1e-9, c = tem ? tCrit(gl) * ep : null;
    return { n, m, dp, gl, t: tem ? m / ep : null, p: tem ? pT(m / ep, gl) : null, ic: tem ? [m - c, m + c] : null, dz: tem ? m / dp : null, w: wilcoxon(d) };
  };
  // Dois grupos diferentes (turmas e sessões com pais). Mann-Whitney: exato, com empates, em grupos pequenos; aproximação normal nos grandes.
  const erfc = x => { const z = Math.abs(x), s = z * z; let r; if (z < 2.5) { let q = z, k = z, n = 0; while (Math.abs(q) > 1e-17 * Math.abs(k) && n < 300) { n++; q *= -s / n; k += q / (2 * n + 1); } r = 1 - 2 / Math.sqrt(Math.PI) * k; } else { let f = 0; for (let n = 120; n > 0; n--) f = n / 2 / (z + f); r = Math.exp(-s) / Math.sqrt(Math.PI) / (z + f); } return x >= 0 ? r : 2 - r; };
  function mannWhitney(a, b) {
    const o = [...a.map(v => ({ v, g: 0 })), ...b.map(v => ({ v, g: 1 }))].sort((x, y) => x.v - y.v), N = o.length, na = a.length, nb = b.length; let emp = 0;
    for (let i = 0; i < N;) { let j = i; while (j < N && Math.abs(o[j].v - o[i].v) < 1e-9) j++; for (let k = i; k < j; k++) o[k].r = i + j + 1; emp += (j - i) ** 3 - (j - i); i = j; }
    const R = o.reduce((s, q) => s + (q.g ? 0 : q.r), 0), meio = na * (N + 1); // postos a dobrar
    if (na * nb <= 900) { const tot = o.reduce((s, q) => s + q.r, 0), D = Array.from({ length: na + 1 }, () => new Float64Array(tot + 1)); D[0][0] = 1; let k = 0; for (const { r } of o) { k++; for (let c = Math.min(k, na); c > 0; c--) for (let s = tot; s >= r; s--) if (D[c - 1][s - r]) D[c][s] += D[c - 1][s - r]; }
      let T = 0, p = 0; const d = Math.abs(R - meio); for (let s = 0; s <= tot; s++) { T += D[na][s]; if (Math.abs(s - meio) >= d - 1e-9) p += D[na][s]; } return Math.min(1, p / T); }
    const v = na * nb / 12 * (N + 1 - emp / (N * (N - 1))); return v > 0 ? Math.min(1, erfc(Math.max(0, Math.abs(R - meio) / 2 - 0.5) / Math.sqrt(v) / Math.SQRT2)) : 1;
  }
  g.testeGrupos = (a, b) => {
    const M = l => l.reduce((x, y) => x + y, 0) / l.length, V = (l, m) => l.reduce((x, y) => x + (y - m) ** 2, 0) / (l.length - 1), na = a.length, nb = b.length; if (!na || !nb) return { na, nb };
    const ma = M(a), mb = M(b), r = { na, nb, ma, mb, m: mb - ma, mw: mannWhitney(a, b), t: null, p: null, ic: null }; if (na < 2 || nb < 2) return r;
    const qa = V(a, ma) / na, qb = V(b, mb) / nb, ep = Math.sqrt(qa + qb); if (ep < 1e-9) return r;
    r.gl = (qa + qb) ** 2 / (qa * qa / (na - 1) + qb * qb / (nb - 1)); r.t = r.m / ep; r.p = pT(r.t, r.gl); const c = tCrit(r.gl) * ep; r.ic = [r.m - c, r.m + c]; return r;
  };
  // Fisher exato: a de na, b de nb.
  g.fisher = (a, na, b, nb) => { const K = a + b, N = na + nb, lf = n => lnG(n + 1), lc = (n, k) => lf(n) - lf(k) - lf(n - k), P = x => Math.exp(lc(na, x) + lc(nb, K - x) - lc(N, K)), p0 = P(a); let p = 0; for (let x = Math.max(0, K - nb); x <= Math.min(na, K); x++) { const q = P(x); if (q <= p0 * (1 + 1e-7)) p += q; } return Math.min(1, p); };
  // McNemar exato: b = só antes, c = só depois.
  g.mcnemar = (b, c) => { const n = b + c; if (!n) return 1; let p = 0, q = Math.pow(0.5, n); for (let i = 0; i <= Math.min(b, c); i++) { p += q; q = q * (n - i) / (i + 1); } return Math.min(1, 2 * p); };
  // Correção de Holm, por se fazerem vários testes ao mesmo tempo.
  g.holm = ps => { const o = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), r = []; let ant = 0; o.forEach(([p, i], k) => { ant = Math.max(ant, Math.min(1, p * (ps.length - k))); r[i] = ant; }); return r; };
})(typeof window === 'undefined' ? globalThis : window);
