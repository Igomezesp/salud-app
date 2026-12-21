// Generador del plan semanal. Sin red y sin azar: los mismos parámetros dan siempre la misma semana.
(function (g) {
  const ZONAS = ["pecho", "espalda", "pierna", "brazo", "abdominales"];
  const OBJ = {
    peso: { n: "Bajar de peso", c: 0.45, r: [10, 15], d: 45, circ: 1 },
    definicion: { n: "Definición", c: 0.3, r: [10, 15], d: 60 },
    musculo: { n: "Ganar músculo", c: 0.08, r: [8, 12], d: 75 },
    fuerza: { n: "Ganar fuerza", c: 0.05, r: [5, 8], d: 105 },
    resistencia: { n: "Mejorar resistencia", c: 0.5, r: [12, 20], d: 45, circ: 1 },
    salud: { n: "Salud general", c: 0.3, r: [8, 12], d: 60 }
  };
  const TIPOS = { D: "Descanso", S: "Suave", M: "Media", I: "Intensa" };
  const PATRON = { 1: "DDIDDDD", 2: "IDDMDDD", 3: "IDMDIDD", 4: "IMDIDMD", 5: "IMDIMSD", 6: "ISMISMD" };
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const deIso = (s) => { const [a, m, d] = s.split("-").map(Number); return new Date(a, m - 1, d, 12); };
  const suma = (s, n) => { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d); };
  const lunes = (s) => suma(s, -((deIso(s).getDay() + 6) % 7));
  const imc = (E) => E.peso / Math.pow(E.altura / 100, 2);
  const objetivos = (E) => {
    let a = E.obj1, b = E.obj2; const bajo = imc(E) < 18.5;
    if (bajo) { if (a === "peso") a = "salud"; if (b === "peso") b = ""; }
    return { a, b: b === a ? "" : b, bajo };
  };
  function mezcla(E) {
    const { a, b } = objetivos(E), A = OBJ[a], B = OBJ[b];
    return { r: A.r, circ: !!A.circ, c: B ? A.c * 0.65 + B.c * 0.35 : A.c, d: Math.round((B ? A.d * 0.65 + B.d * 0.35 : A.d) / 15) * 15, vol: a === "musculo" || a === "fuerza" };
  }

  // --- Progresión ---
  const pasoIni = (E, f) => Math.max(0, f[E.sexo === "M" ? "m" : "h"][E.nivel] - (f.imc && imc(E) >= 30 ? 1 : 0));
  const hay = (p, mat) => (p.q || []).every((q) => mat[q]);
  function pasoUtil(E, f, mat) {
    const s = E.prog[f.id]?.s ?? pasoIni(E, f);
    for (let i = s; i >= 0; i--) if (hay(f.p[i], mat)) return i;
    for (let i = s + 1; i < f.p.length; i++) if (hay(f.p[i], mat)) return i;
    return -1;
  }
  const rango = (E, p) => p.r || mezcla(E).r;
  const saltoDe = (p) => p.s ? 5 : (rangoTotal(p) ? 2 : 1);
  const rangoTotal = (p) => !!g.EJ[p.e].tot;
  function dosis(E, id, i) {
    const p = g.FAM[id].p[i], [mn, mx] = rango(E, p), g0 = E.prog[id];
    return { r: Math.min(mx, Math.max(mn, g0?.r?.[i] ?? mn)), lento: !!g0?.l?.[i], mn, mx, p };
  }
  // v: 1 fácil, 0 bien, -1 difícil
  function valorar(E, id, i, v, mat) {
    const f = g.FAM[id], { r, mn, mx, p } = dosis(E, id, i), k = saltoDe(p);
    const o = E.prog[id] = { s: E.prog[id]?.s ?? pasoIni(E, f), r: { ...E.prog[id]?.r }, l: { ...E.prog[id]?.l } };
    const n = r + (v > 0 ? 2 * k : v < 0 ? -2 * k : k);
    if (n > mx) {
      let j = i + 1; while (j < f.p.length && !hay(f.p[j], mat)) j++;
      if (j < f.p.length && i >= o.s) { o.s = j; o.r[i] = mx; delete o.r[j]; }
      else if (i >= f.p.length - 1 && !p.s && !o.l[i]) { o.l[i] = true; o.r[i] = mn; }
      else o.r[i] = mx;
    } else if (n < mn) {
      if (o.l[i]) { delete o.l[i]; o.r[i] = mx - 2 * k; }
      else { let j = i - 1; while (j >= 0 && !hay(f.p[j], mat)) j--; if (j >= 0) { o.s = j; o.r[j] = rango(E, f.p[j])[1] - k; } o.r[i] = mn; }
    } else o.r[i] = n;
  }

  // --- Duraciones (segundos) ---
  const trabajo = (it) => { const e = g.EJ[it.e]; const u = it.seg ? it.r : it.r * (it.lento ? 5.5 : e.tot ? 1.6 : 3.3); return u * (e.uni ? 2 : 1); };
  const CAMBIO = 20;
  const durSerie = (it) => it.series * trabajo(it) + (it.series - 1) * it.desc + CAMBIO + it.desc * 0.5;
  function durFuerza(l, circ, desc) {
    if (!l.length) return 0;
    if (!circ) return l.reduce((s, it) => s + durSerie(it), 0);
    const v = l[0].series; return v * l.reduce((s, it) => s + trabajo(it) + 12, 0) + (v - 1) * desc;
  }

  const CAL = ["marcha", "circulos", "gato", "alcance", "puente"];
  const EST = { pecho: ["est_pecho"], espalda: ["est_nino"], pierna: ["est_isquio", "est_cuad", "est_flexor"], brazo: ["est_pecho"], abdominales: ["est_nino"] };
  const movil = (ids, seg) => ids.map((e) => ({ e, seg: 1, r: seg, series: 1, desc: 0 }));

  function cardio(E, tipo, min, mat, alta) {
    const imp = imc(E) >= 30 || E.nivel === 0 && tipo !== "I";
    if (mat.eliptica) {
      if (tipo === "I" && min >= 6) { const n = Math.floor(min / 3); return { e: "eliptica", min, n, on: 60, off: 120, met: 6.3, t: `${n} × (1 min fuerte + 2 min suave)` + (min - n * 3 ? ` y ${min - n * 3} min suaves` : "") }; }
      return tipo === "S" ? { e: "eliptica", min, met: 3, t: "Ritmo cómodo: puedes hablar con frases completas" } : { e: "eliptica", min, met: 5, t: "Ritmo medio: puedes hablar, pero te cuesta" };
    }
    if (tipo === "S") return { e: "marcha", min, met: 3, t: "Ritmo cómodo, sin parar" };
    const l = imp ? ["jacks_paso", "marcha", "burpee"] : ["jacks", "escalador", "rodillas"];
    const off = tipo === "I" ? 20 : 30;
    return { e: l[0], es: l, min, on: 30, off, n: Math.floor(min * 60 / (30 + off)), met: tipo === "I" ? 7 : 5, t: `30 s de trabajo + ${off} s de descanso, rotando los ejercicios` };
  }

  function sesion(E, X, tipo, T, mat, cuenta, ayer, giro, cambios) {
    const mz = mezcla(E), Tseg = T * 60, corto = T <= 20, circ = tipo !== "S" && (corto || mz.circ);
    const suave = tipo === "S";
    const cal = T <= 10 ? 1 : T <= 20 ? 2 : T <= 40 ? 4 : 6;
    let vuelta = T <= 10 ? 0.5 : T <= 20 ? 1 : T <= 40 ? 3 : 5;
    if (suave) vuelta = Math.max(1, Math.round(T * 0.2));
    const nCal = Math.min(CAL.length - 1, Math.max(2, cal)), S = { tipo, T, circ, cal: movil(CAL.slice(0, nCal), Math.round(cal * 60 / nCal / 5) * 5) };
    const medio = Tseg - cal * 60 - vuelta * 60;
    let cs = medio * (suave ? 0.55 : mz.c), estacion = null;
    if (!suave && cs < 270) { if (mz.c >= 0.25 && circ) estacion = 1; cs = 0; }
    let minC = suave ? Math.max(3, Math.round(cs / 60)) : Math.round(cs / 60);
    let hueco = medio - minC * 60;
    const seriesBase = suave ? 2 : corto ? (T <= 10 ? 2 : 3) : 3, desc = suave ? 45 : circ ? Math.min(60, mz.d + 15) : mz.d;
    const lista = [], pesoZ = (z) => (E.zona === z ? 1.6 : z === "abdominales" ? 0.8 : 1);
    const usadas = new Set(); let ult = null;
    const crea = (id, z) => {
      const f = g.FAM[id], i = pasoUtil(E, f, mat); if (i < 0) return null;
      const d = dosis(E, id, i), it = { fam: id, z, i, e: d.p.e, k: d.p.k || "", seg: d.p.s ? 1 : 0, r: d.r, lento: d.lento || !!d.p.lento, series: seriesBase, desc };
      if (suave) { it.r = Math.max(d.p.s ? 15 : 5, Math.round(d.mn * (d.p.s ? 1 : 0.8))); it.lento = false; }
      return it;
    };
    if (estacion) {
      const e = imc(E) >= 30 || E.nivel === 0 ? "jacks_paso" : giro % 2 ? "escalador" : "jacks";
      lista.push({ fam: "", z: "cardio", e, k: "", seg: 1, r: 40, series: seriesBase, desc });
    }
    const maxN = T <= 10 ? 4 : T <= 20 ? 5 : T <= 40 ? 7 : 9;
    for (let vuel = 0; vuel < 14 && lista.length < maxN; vuel++) {
      const orden = (suave ? ["abdominales", "pierna", "espalda"] : ZONAS).filter((z) => z !== "x").map((z) => {
        let v = cuenta.z[z] / pesoZ(z) + (z === ult ? 1.5 : 0) + (ayer.has(z) && z !== E.zona && z !== "abdominales" ? 3 : 0) + (ayer.has(z) && z === E.zona ? 1 : 0);
        if (E.zona === z && !lista.some((x) => x.z === z)) v -= 50;                 // la zona principal, en todas las sesiones
        else if (E.zona === z && cuenta.z[z] >= [14, 18, 22][E.nivel]) v += 100;                   // tope semanal
        if (z === "abdominales" && !suave && !lista.filter((x) => x.fam).length) v += 40; // nunca de primero
        return { z, v };
      }).sort((a, b) => a.v - b.v || ZONAS.indexOf(a.z) - ZONAS.indexOf(b.z));
      let puesto = false;
      for (const { z } of orden) {
        const primero = !lista.some((x) => x.z === z);
        const cand = Object.values(g.FAM).filter((f) => f.z === z && !usadas.has(f.id) && !(f.min && f.min[E.sexo === "M" ? "m" : "h"] > E.nivel) && pasoUtil(E, f, mat) >= 0)
          .filter((f) => !suave || !f.c || z === "abdominales");
        if (!cand.length) continue;
        const ids = Object.keys(g.FAM), rot = (f) => (ids.indexOf(f.id) + giro) % 5;
        cand.sort((a, b) => (cuenta.f[a.id] || 0) - (primero && a.c ? 1.5 : 0) - ((cuenta.f[b.id] || 0) - (primero && b.c ? 1.5 : 0)) || rot(a) - rot(b));
        let it = null, c0 = null;
        for (const c of cand) {
          const cb = cambios?.[c.id], x = crea(cb && !usadas.has(cb) ? cb : c.id, z);
          if (!x) continue;
          if (durFuerza([...lista, x], circ, desc) > hueco) {
            if (lista.length || circ || durFuerza([{ ...x, series: 2 }], 0, desc) > hueco) continue;
            x.series = 2;
          }
          it = x; c0 = c; break;
        }
        if (!it) continue;
        it.origen = c0.id; lista.push(it); usadas.add(c0.id); usadas.add(it.fam); ult = z; puesto = true;
        if (!suave) { cuenta.z[z] += it.series; cuenta.f[c0.id] = (cuenta.f[c0.id] || 0) + 1; }
        break;
      }
      if (!puesto) break;
    }
    // Ajuste al tiempo: series extra, luego cardio y al final estiramiento
    const sobra = () => hueco - durFuerza(lista, circ, desc);
    const tope = suave ? 2 : mz.vol && tipo === "I" ? 5 : 4;
    if (circ) { while (lista.length && lista[0].series < tope && sobra() > durFuerza(lista.map((x) => ({ ...x, series: x.series + 1 })), 1, desc) - durFuerza(lista, 1, desc)) lista.forEach((x) => { x.series++; if (x.fam) cuenta.z[x.z]++; }); }
    else {
      const pr = [...lista].sort((a, b) => (b.z === E.zona) - (a.z === E.zona) || (g.FAM[b.fam].c || 0) - (g.FAM[a.fam].c || 0));
      for (let v = 0; v < 2; v++) for (const x of pr) if (x.series < tope && sobra() > trabajo(x) + x.desc) { x.series++; if (!suave) cuenta.z[x.z]++; }
    }
    let r = sobra();
    if (r > 60 && (minC > 0 || r >= 300 && mz.c >= 0.05)) { const m = Math.floor(r / 60); minC += m; r -= m * 60; }
    if (minC) S.cardio = cardio(E, tipo, minC, mat);
    const rk = (x) => (x.z === "cardio" ? 3 : x.z === "abdominales" ? 2 : g.FAM[x.fam].c ? 0 : 1);
    S.lista = lista.map((x, i) => [x, i]).sort((a, b) => rk(a[0]) - rk(b[0]) || a[1] - b[1]).map((x) => x[0]);
    if (!circ) for (let i = 1; i < S.lista.length - 1; i++) if (S.lista[i].z === S.lista[i - 1].z && rk(S.lista[i]) < 2) { const j = S.lista.findIndex((x, n) => n > i && x.z !== S.lista[i].z && rk(x) < 2); if (j > 0) S.lista.splice(i, 0, S.lista.splice(j, 1)[0]); }
    let est = [...new Set([...S.lista.flatMap((x) => EST[x.z] || []), "est_flexor", "est_isquio", "est_nino", "est_pecho"])];
    const vs = vuelta * 60 + Math.min(Math.max(0, r), 120), porEst = 25;
    const elegidos = []; let q = vs; for (const e of est) { const c = porEst * (g.EJ[e].uni ? 2 : 1); if (q >= c - 5) { elegidos.push(e); q -= c; } }
    if (suave && q > 60) elegidos.push("gato", "circulos");
    const reparto = elegidos.reduce((s, e) => s + (g.EJ[e].uni ? 2 : 1), 0);
    S.est = movil(elegidos, reparto ? Math.min(suave ? 45 : 40, Math.floor(vs / reparto / 5) * 5) : 0);
    S.desc = desc;
    const tf = durFuerza(S.lista, circ, desc) / 60, te = S.est.reduce((s, x) => s + trabajo(x), 0) / 60;
    S.min = Math.min(T, Math.round(cal + tf + (S.cardio ? S.cardio.min : 0) + te));
    const kc = (m, t) => m * 3.5 * E.peso / 200 * t;
    S.kcal = Math.round((kc(2.8, cal) + kc(suave ? 2.8 : circ ? 5 : 3.5, tf) + (S.cardio ? kc(S.cardio.met, S.cardio.min) : 0) + kc(2.3, te)) / 10) * 10;
    S.zonas = [...new Set(S.lista.filter((x) => x.fam).map((x) => x.z))];
    return S;
  }

  function semana(E, lun) {
    const cuenta = { z: Object.fromEntries(ZONAS.map((z) => [z, 0])), f: {} };
    const giro = Math.max(0, Math.floor(Math.round((deIso(lun) - deIso(lunes(E.inicio))) / 864e5) / 28));   // cambia de ejercicios cada 4 semanas
    let ayer = new Set(); const dias = [];
    for (let i = 0; i < 7; i++) {
      const f = suma(lun, i), a = E.hoy[f] || {}, tipo = a.tipo || E.dias[i], T = a.T || E.tiempos[i] || E.tiempo;
      const mat = a.sinMat ? {} : E.mat;
      if (tipo === "D") { dias.push({ f, tipo, T, sinMat: !!a.sinMat }); ayer = new Set(); continue; }
      const S = sesion(E, null, tipo, T, mat, cuenta, ayer, giro, E.cambios[f]);
      dias.push({ f, sinMat: !!a.sinMat, mat, ...S });
      ayer = tipo === "S" ? new Set() : new Set(S.zonas);
    }
    return { lun, dias, cuenta };
  }
  function alternativas(E, it, mat, enUso) {
    return Object.values(g.FAM).filter((f) => f.z === it.z && f.id !== it.fam && !enUso.includes(f.id) && !(f.min && f.min[E.sexo === "M" ? "m" : "h"] > E.nivel) && pasoUtil(E, f, mat) >= 0)
      .map((f) => ({ id: f.id, p: f.p[pasoUtil(E, f, mat)] }));
  }
  g.Motor = { ZONAS, OBJ, TIPOS, PATRON, iso, deIso, suma, lunes, imc, objetivos, mezcla, semana, valorar, dosis, trabajo, alternativas, durFuerza };
})(typeof window !== "undefined" ? window : globalThis);
