// Figuras esquemáticas: cada postura se define con cadera, tronco, manos y pies; codos y rodillas se calculan.
// Unidades: centímetros aproximados. Suelo en y = 0. Vista lateral mirando a la derecha.
(function (g) {
  const LUM = 22, TOR = 28, CAB = 19, BR = 27, AN = 26, MU = 42, PI = 42, PIE = 13;
  const rad = (a) => a * Math.PI / 180;
  const mas = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
  const dirT = (a) => [Math.sin(rad(a)), Math.cos(rad(a))];      // tronco: 0 = arriba, 90 = adelante
  const dirM = (a) => [Math.sin(rad(a)), -Math.cos(rad(a))];     // miembros: 0 = abajo, 90 = adelante, 180 = arriba
  const mez = (a, b, k) => a + (b - a) * k;

  function dosHuesos(o, f, l1, l2, signo) {
    let dx = f[0] - o[0], dy = f[1] - o[1], d = Math.hypot(dx, dy) || 0.01;
    const u = [dx / d, dy / d];
    d = Math.min(Math.max(d, Math.abs(l1 - l2) + 0.5), l1 + l2 - 0.05);
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), q = d / (l1 + l2);
    const h = Math.sqrt(Math.max(0, l1 * l1 - a * a)) * Math.min(1, Math.max(0, (0.965 - q) / 0.07));   // casi estirado = recto
    return { m: [o[0] + u[0] * a - u[1] * h * signo, o[1] + u[1] * a + u[0] * h * signo], f: mas(o, u, d) };
  }
  const punto = (o, s) => Array.isArray(s) ? [s[0], s[1]] : mas(o, dirM(s.a), s.l);
  function mezPunto(oa, ob, o, a, b, k) {
    if (!Array.isArray(a) && !Array.isArray(b)) return mas(o, dirM(mez(a.a, b.a, k)), mez(a.l, b.l, k));
    const p = punto(oa, a), q = punto(ob, b);
    return [mez(p[0], q[0], k), mez(p[1], q[1], k)];
  }

  function lateral(A, B, k) {
    const tr = (P) => { const t = P.t || 0, u = P.u ?? t; return { t, u, n: P.n || 0 }; };
    const a = tr(A), b = tr(B);
    const t = mez(a.t, b.t, k), u = mez(a.u, b.u, k), n = mez(a.n, b.n, k);
    const p = [mez(A.p[0], B.p[0], k), mez(A.p[1], B.p[1], k)];
    const hom = (P, q) => mas(mas(P.p, dirT(q.t), LUM), dirT(q.u), TOR);
    const m = mas(p, dirT(t), LUM), s = mas(m, dirT(u), TOR), c = mas(s, dirT(u + n), CAB);
    const sa = hom(A, a), sb = hom(B, b);
    const brazo = (x, y, off) => {
      const o = mas(s, off), f = mas(mezPunto(sa, sb, s, x, y, k), off);
      return A.recto ? { o, m: [(o[0] + f[0]) / 2, (o[1] + f[1]) / 2], f } : { o, ...dosHuesos(o, f, BR, AN, -1) };
    };
    const pierna = (x, y, off) => {
      const o = mas(p, off), f = mas(mezPunto(A.p, B.p, p, x, y, k), off), r = { o, ...dosHuesos(o, f, MU, PI, 1) };
      const ang = (S, R) => {
        const e = Array.isArray(S) ? S[2] : S.f; if (e !== undefined) return e;
        const d = [R.f[0] - R.m[0], R.f[1] - R.m[1]];
        if (R.f[1] < 9 && d[1] < -Math.abs(d[0]) * 0.35) return 0;
        return Math.atan2(-d[0], d[1]) * 180 / Math.PI * -1 + 0;   // perpendicular a la espinilla
      };
      const libre = (S) => (Array.isArray(S) ? S[2] : S.f) !== undefined;
      let v;
      if (libre(x) || libre(y)) { v = mez(ang(x, r), ang(y, r), k); v = [Math.cos(rad(v)), Math.sin(rad(v))]; }
      else {
        const d = [(r.f[0] - r.m[0]) / PI, (r.f[1] - r.m[1]) / PI];
        v = (r.f[1] < 9 && d[1] < -0.35) ? [1, 0] : [-d[1], d[0]];
      }
      r.pie = mas(r.f, v, PIE); return r;
    };
    const lj = [4, 1.5], o0 = [0, 0];
    return { p, m, s, c,
      bc: brazo(A.H, B.H, o0), bl: brazo(A.J || A.H, B.J || B.H, A.J || B.J ? o0 : lj),
      pc: pierna(A.F, B.F, o0), pl: pierna(A.G || A.F, B.G || B.F, A.G || B.G ? o0 : lj) };
  }

  function frontal(A, B, k) {
    const t = mez(A.t || 0, B.t || 0, k), p = [mez(A.p[0], B.p[0], k), mez(A.p[1], B.p[1], k)];
    const d = dirT(t), q = [d[1], -d[0]], s = mas(p, d, LUM + TOR), c = mas(s, d, CAB);
    const lado = (sg, x, y, base, w, l1, l2, si) => {
      const o = mas(base, q, w * sg), f = [mez(x[0], y[0], k), mez(x[1], y[1], k)];
      const r1 = dosHuesos(o, f, l1, l2, 1), r2 = dosHuesos(o, f, l1, l2, -1);
      const r = si ? (si > 0 ? r1 : r2) : (r1.m[0] * sg > r2.m[0] * sg ? r1 : r2);
      return { o, ...r };
    };
    const S = A.sg || {};
    const r = { p, m: mas(p, d, LUM), s, c, fr: true,
      bc: lado(1, A.R, B.R, s, 16, BR, AN, S.R), bl: lado(-1, A.L, B.L, s, 16, BR, AN, S.L),
      pc: lado(1, A.D, B.D, p, 8, MU, PI, S.D), pl: lado(-1, A.I, B.I, p, 8, MU, PI, S.I) };
    r.pc.pie = mas(r.pc.f, [5, -2]); r.pl.pie = mas(r.pl.f, [-5, -2]);
    return r;
  }

  const N = (v) => Math.round(v * 10) / 10;
  const L = (cl, ...ps) => `<polyline class="${cl}" points="${ps.map((p) => N(p[0]) + "," + N(-p[1])).join(" ")}"/>`;
  const C = (cl, p, r) => `<circle class="${cl}" cx="${N(p[0])}" cy="${N(-p[1])}" r="${r}"/>`;
  const caja = (x0, x1, y) => `<rect class="f-mueble" x="${x0}" y="${-y}" width="${x1 - x0}" height="${y}" rx="3"/>`;

  function fondo(e) {
    const o = e.o || {}; let h = "";
    if (o.caja) h += caja(...o.caja);
    if (o.pared !== undefined) { const i = o.pared < 0 ? -1 : 1; h += `<rect class="f-mueble" x="${i > 0 ? o.pared : o.pared - 8}" y="-178" width="8" height="178"/>`; }
    if (o.elip) h += L("f-maq", [-62, 3], [84, 3]) + C("f-maq", [62, 32], 23) + L("f-maq", [56, 3], [42, 146]) + L("f-maq", [42, 146], [52, 150]);
    return h;
  }
  function pesas(e, q) {
    const o = e.o || {}, m = q.bc.f; let h = "";
    if (o.barra) { const c = o.barra === "espalda" ? mas(q.s, [-10, 3]) : m; h += C("f-disco", c, 13) + C("f-eje", c, 3); }
    const man = (c, v) => {
      const d = v ? [0, 1] : [1, 0], a = mas(c, d, -8), b = mas(c, d, 8), w = v ? [1, 0] : [0, 1];
      return L("f-pesa1", a, b) + L("f-pesa", mas(a, w, -5), mas(a, w, 5)) + L("f-pesa", mas(b, w, -5), mas(b, w, 5));
    };
    if (o.manc) { if (q.fr || o.manc === "dos") h += man(q.bl.f, o.vert); h += man(m, o.vert); }
    return h;
  }
  function delante(e, q) {
    const o = e.o || {};
    if (o.dom === "f") return L("f-barra", [-62, 212], [62, 212]) + L("f-maq", [-62, 212], [-62, 226]) + L("f-maq", [62, 212], [62, 226]);
    if (o.dom) return L("f-maq", [o.dom, 212], [o.dom, 228]) + C("f-eje2", [o.dom, 212], 4);
    if (o.elip) return L("f-maq", mas(q.pc.f, [-12, -7]), mas(q.pc.f, [18, -7]), [62, 32]) + L("f-maq", mas(q.pl.f, [-12, -7]), mas(q.pl.f, [18, -7]), [62, 32]) + L("f-maq", q.bc.f, [48, 80]) + L("f-maq", q.bl.f, [48, 80]);
    return "";
  }
  function cuerpo(e, q) {
    const miembro = (cl, r) => L(cl, r.o, r.m, r.f) + (r.pie ? L(cl + " f-pie", r.f, r.pie) : "");
    const tronco = `<path class="f-tronco" d="M${N(q.p[0])} ${N(-q.p[1])}Q${N(2 * q.m[0] - (q.p[0] + q.s[0]) / 2)} ${N(-(2 * q.m[1] - (q.p[1] + q.s[1]) / 2))} ${N(q.s[0])} ${N(-q.s[1])}"/>`;
    const hombros = q.fr ? L("f-cerca", q.bl.o, q.bc.o) + L("f-cerca", q.pl.o, q.pc.o) : "";
    const cl = q.fr ? "f-cerca" : "f-lejos";
    return miembro(cl, q.pl) + miembro(cl, q.bl) + (q.fr ? "" : "") + tronco + hombros + C("f-cabeza", q.c, 9.5) + miembro("f-cerca", q.pc) + miembro("f-cerca", q.bc);
  }
  const resolver = (e, A, B, k) => (e.v === "f" ? frontal : lateral)(A, B, k);

  function limites(e) {
    let x0 = 1e9, x1 = -1e9, y1 = -1e9; const ve = (p, r) => { x0 = Math.min(x0, p[0] - r); x1 = Math.max(x1, p[0] + r); y1 = Math.max(y1, p[1] + r); };
    e.f.forEach((P, i) => [0, 0.5].forEach((k) => {
      const q = resolver(e, P, e.f[(i + 1) % e.f.length], k); ve(q.c, 12);
      [q.bc, q.bl, q.pc, q.pl].forEach((r) => { ve(r.m, 6); ve(r.f, e.o && (e.o.barra || e.o.manc) ? 14 : 6); if (r.pie) ve(r.pie, 4); });
    }));
    const o = e.o || {};
    if (o.caja) { ve([o.caja[0], o.caja[2]], 1); ve([o.caja[1], o.caja[2]], 1); }
    if (o.pared !== undefined) ve([o.pared + (o.pared < 0 ? -8 : 8), 100], 1);
    if (o.elip) { ve([-62, 0], 2); ve([86, 150], 2); }
    if (o.dom) y1 = Math.max(y1, 230);
    let w = x1 - x0 + 12, h = y1 + 16; const cx = (x0 + x1) / 2;
    const lado = Math.max(w, h / 1, 120);                        // marco cuadrado, misma escala en todas las posiciones
    const alto = Math.max(h, lado * 0.52); return { x: cx - lado / 2, y: -(alto - 8), l: lado, h: alto };
  }
  const svg = (e, q, tit) => {
    const b = e._b || (e._b = limites(e));
    return `<svg viewBox="${N(b.x)} ${N(b.y)} ${N(b.l)} ${N(b.h)}" preserveAspectRatio="xMidYMax meet" role="img" aria-label="${tit}">${dentro(e, q, b)}</svg>`;
  };
  const dentro = (e, q, b) => L("f-suelo", [b.x + 4, 0], [b.x + b.l - 4, 0]) + fondo(e) + cuerpo(e, q) + pesas(e, q) + delante(e, q);

  g.Figuras = {
    cuadros(e) { return e.f.map((P, i) => svg(e, resolver(e, P, P, 0), `${e.n}: posición ${i + 1} de ${e.f.length}`)); },
    animar(el, e) {
      const quieto = e.f.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.innerHTML = svg(e, resolver(e, e.f[0], e.f[0], 0), e.n);
      if (quieto) { if (e.f.length > 1) el.innerHTML = this.cuadros(e).join(""); return () => {}; }
      const s = el.firstChild, b = e._b, Q = e.medio ? [e.f[0], e.medio, e.f[1], e.medio] : e.f, n = Q.length, orden = n === 2 ? [0, 1] : n === 3 ? [0, 1, 2, 1] : [0, 1, 2, 3];
      let vivo = true, t0 = null; const paso = e.medio ? 260 : e.rap ? 450 : 1300, pausa = e.medio ? 20 : e.rap ? 60 : 350;
      const cuadro = (t) => {
        if (!vivo || !el.isConnected) return; t0 ??= t;
        const T = (t - t0) / (paso + pausa), i = Math.floor(T) % orden.length;
        let k = Math.min(1, (T % 1) * (paso + pausa) / paso); k = k * k * (3 - 2 * k);
        s.innerHTML = dentro(e, resolver(e, Q[orden[i]], Q[orden[(i + 1) % orden.length]], k), b);
        requestAnimationFrame(cuadro);
      };
      requestAnimationFrame(cuadro);
      return () => { vivo = false; };
    }
  };
})(typeof window !== "undefined" ? window : globalThis);
