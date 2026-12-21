// Interfaz de Salud. Todo se guarda en este dispositivo (localStorage). Sin red, sin avisos, sin tareas en segundo plano.
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const M = Motor, CLAVE = "salud-v1", DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
  const ZN = { todo: "Todo el cuerpo", pecho: "Pecho", espalda: "Espalda", pierna: "Pierna", brazo: "Brazo y hombro", abdominales: "Abdominales" };
  const NIV = ["Principiante", "Intermedio", "Avanzado"];
  const MAT = { dominadas: "Barra de dominadas", mancuernas: "Dos pesas de 5 kg", barra: "Barra de 8, 18 y 28 kg", eliptica: "Elíptica" };
  const hoyIso = () => M.iso(new Date());
  const VACIO = () => ({ listo: false, sexo: "", peso: "", altura: "", nivel: 0, obj1: "salud", obj2: "", zona: "todo", tiempo: 30, dias: [...M.PATRON[4]], tiempos: Array(7).fill(0), mat: { dominadas: true, mancuernas: true, barra: true, eliptica: true }, sonido: true, prog: {}, hist: [], hoy: {}, cambios: {}, inicio: hoyIso() });

  // --- Datos: se validan siempre, también al importar una copia ---
  function limpiar(x) {
    const E = VACIO(); if (!x || typeof x !== "object") return E;
    const n = (v, a, b, d) => { v = Number(v); return Number.isFinite(v) && v >= a && v <= b ? v : d; };
    const de = (v, l, d) => (l.includes(v) ? v : d), fe = (s) => /^\d{4}-\d\d-\d\d$/.test(s), T4 = ["D", "S", "M", "I"];
    E.sexo = de(x.sexo, ["H", "M"], ""); E.peso = n(x.peso, 30, 300, ""); E.altura = n(x.altura, 120, 230, "");
    E.nivel = Math.round(n(x.nivel, 0, 2, 0)); E.obj1 = de(x.obj1, Object.keys(M.OBJ), "salud"); E.obj2 = de(x.obj2, Object.keys(M.OBJ), "");
    E.zona = de(x.zona, Object.keys(ZN), "todo"); E.tiempo = n(x.tiempo, 10, 60, 30);
    if (Array.isArray(x.dias) && x.dias.length === 7) E.dias = x.dias.map((d) => de(d, T4, "D"));
    if (Array.isArray(x.tiempos) && x.tiempos.length === 7) E.tiempos = x.tiempos.map((t) => n(t, 10, 60, 0));
    for (const k in MAT) E.mat[k] = x.mat ? !!x.mat[k] : true;
    E.sonido = x.sonido !== false; if (fe(x.inicio)) E.inicio = x.inicio;
    for (const id in FAM) {
      const p = x.prog?.[id]; if (!p) continue; const l = FAM[id].p.length, o = { s: Math.round(n(p.s, 0, l - 1, 0)), r: {}, l: {} };
      for (let i = 0; i < l; i++) { const v = n(p.r?.[i], 1, 200, 0); if (v) o.r[i] = Math.round(v); if (p.l?.[i]) o.l[i] = true; }
      E.prog[id] = o;
    }
    for (const f in x.hoy || {}) if (fe(f)) { const a = x.hoy[f] || {}; E.hoy[f] = { T: n(a.T, 10, 60, 0), sinMat: !!a.sinMat, tipo: de(a.tipo, T4, "") }; }
    for (const f in x.cambios || {}) if (fe(f)) { const c = {}; for (const a in x.cambios[f]) if (FAM[a] && FAM[x.cambios[f][a]]) c[a] = x.cambios[f][a]; E.cambios[f] = c; }
    if (Array.isArray(x.hist)) E.hist = x.hist.filter((h) => h && fe(h.f)).slice(-1000).map((h) => ({
      f: h.f, tipo: de(h.tipo, T4, "M"), min: n(h.min, 0, 600, 0), kcal: n(h.kcal, 0, 5000, 0), T: n(h.T, 10, 60, 30), cm: n(h.cm, 0, 60, 0), ct: String(h.ct || "").slice(0, 120), ce: EJ[h.ce] ? h.ce : "eliptica",
      l: (Array.isArray(h.l) ? h.l : []).filter((i) => i && EJ[i.e]).slice(0, 15).map((i) => ({ fam: FAM[i.fam] ? i.fam : "", z: de(i.z, [...M.ZONAS, "cardio"], "cardio"), e: i.e, k: String(i.k || "").slice(0, 20), seg: i.seg ? 1 : 0, r: n(i.r, 1, 200, 10), series: n(i.series, 1, 9, 3), desc: n(i.desc, 0, 300, 60), lento: !!i.lento, v: de(i.v, [-1, 0, 1], 0) })),
      prev: null
    }));
    E.listo = !!(x.listo && E.sexo && E.peso && E.altura);
    return E;
  }
  let E, puede = true;
  try { E = limpiar(JSON.parse(localStorage.getItem(CLAVE) || "null")); } catch { E = limpiar(null); }
  const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(E)); puede = true; } catch { puede = false; aviso("No se han podido guardar los datos en este dispositivo"); } };
  const deshacer = new Map();                                   // progresión previa de lo marcado en esta sesión de uso

  let vista = "hoy", sel = hoyIso(), lun = M.lunes(sel), filtro = "todo", parar = () => {};
  const aviso = (t) => { const a = $("#aviso"); a.textContent = t; a.classList.add("ver"); clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove("ver"), 2800); };
  const hecho = (f) => E.hist.find((h) => h.f === f);
  const fechaL = (f) => { const t = M.deIso(f).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }); return t[0].toUpperCase() + t.slice(1); };
  const desdeHist = (h) => ({ f: h.f, tipo: h.tipo, T: h.T, min: h.min, kcal: h.kcal, cal: [], est: [], lista: h.l, cardio: h.cm ? { e: h.ce, min: h.cm, t: h.ct } : null, hecho: true, circ: false });
  function diaDe(f) { const h = hecho(f); return h ? desdeHist(h) : M.semana(E, M.lunes(f)).dias.find((d) => d.f === f); }

  // --- Piezas ---
  const figs = (e) => { const c = Figuras.cuadros(e); return `<div class="figs">${c.map((s, i) => `<div>${s}${c.length > 1 ? `<b>${i + 1}</b>` : ""}</div>`).join('<span aria-hidden="true">›</span>')}</div>`; };
  const cuanto = (it) => { const e = EJ[it.e]; return it.r + (it.seg ? " s" : "") ; };
  const matiz = (it) => { const e = EJ[it.e]; return (it.seg ? (e.f.length < 2 ? "manteniendo" : "seguidos") : "repeticiones") + (e.uni ? " por lado" : e.tot ? " en total" : ""); };
  const chips = (nom, ops, val, tipo = "radio") => `<div class="chips">${ops.map(([v, t]) => `<label><input type="${tipo}" name="${nom}" value="${v}" ${(tipo === "radio" ? String(val) === String(v) : val[v]) ? "checked" : ""}><span>${t}</span></label>`).join("")}</div>`;
  const perfil = (dias) => `<div class="perfil" role="group" aria-label="Días de la semana">${dias.map((d, i) => `<button data-dia="${d.f}" class="${d.tipo} ${d.f === sel ? "sel" : ""} ${hecho(d.f) ? "hecho" : ""} ${d.f === hoyIso() ? "hoy" : ""}" aria-label="${DIAS[i]}, ${M.TIPOS[d.tipo]}${hecho(d.f) ? ", hecho" : ""}" ${d.f === sel ? 'aria-current="date"' : ""}><i></i><span>${DIAS[i].slice(0, 3)}</span></button>`).join("")}</div>`;

  function vHoy() {
    const s = M.semana(E, M.lunes(sel)); s.dias = s.dias.map((d) => (hecho(d.f) ? { ...d, tipo: hecho(d.f).tipo } : d));
    const d = diaDe(sel), esHoy = sel === hoyIso();
    let h = `<p class="tenue">${esHoy ? "Hoy" : sel < hoyIso() ? "Día pasado" : "Próximo día"}</p><h1>${fechaL(sel)}</h1>${perfil(s.dias)}`;
    if (d.tipo === "D") {
      h += `<h2>Descanso</h2><p class="tenue" style="margin:8px 0 18px">El músculo se recupera y mejora los días libres. Si te apetece moverte, un paseo o una sesión suave no estorban.</p>
        <button class="b" data-ac="suave">Hacer una sesión suave</button>`;
      return h;
    }
    h += `<div class="fila entre"><h2>Sesión ${M.TIPOS[d.tipo].toLowerCase()}</h2>${d.hecho ? `<span style="color:var(--bien);font-weight:600">✓ Hecha</span>` : `<button class="b txt" data-ac="ajustar">Ajustar este día</button>`}</div>
      <div class="datos"><div><b>${d.min} min</b>duración</div><div><b>${d.lista.length + (d.cardio ? 1 : 0)}</b>ejercicios</div><div><b>≈ ${d.kcal} kcal</b>estimación</div>${d.circ ? `<div><b>${d.lista[0]?.series || 0} vueltas</b>en circuito</div>` : ""}</div>`;
    if (d.sinMat) h += `<p class="nota">Versión sin material: solo peso corporal.</p>`;
    if (!d.hecho) {
      h += `<div class="fila"><button class="b p" data-ac="empezar">Empezar sesión guiada</button><button class="b" data-ac="hecha">Ya la he hecho</button></div>`;
      h += `<div class="bloque"><header><h2>Calentamiento</h2></header><div class="lista">${d.cal.map(mini).join("")}</div></div>`;
    }
    const margen = { I: "Termina cada serie notando que podrías hacer 1 o 2 repeticiones más.", M: "Termina cada serie con 2 o 3 repeticiones de margen.", S: "Hazlo cómodo, sin llegar a cansarte." }[d.tipo];
    h += `<div class="bloque"><header><h2>Tabla de ejercicios</h2></header>
      <p class="tenue peq" style="margin-bottom:12px">${d.circ ? `Haz los ejercicios seguidos y descansa ${d.desc} s al acabar cada vuelta. ` : ""}${margen}</p>
      <ol class="tabla">${d.lista.map((it, i) => `<li><button class="ej" data-ej="${i}">${figs(EJ[it.e])}
        <span><h3>${EJ[it.e].n}</h3><span class="peq"><span class="tenue">${ZN[it.z] || "Cardio"}${d.circ ? "" : ` · descanso ${it.desc} s`}</span>${it.k ? `<br><span class="carga">${esc(it.k)}</span>` : ""}${it.lento ? "<br>Baja en 4 segundos" : ""}</span></span>
        <span class="dosis">${it.series} × ${cuanto(it)}<small>${matiz(it)}</small></span></button></li>`).join("")}
      ${d.cardio ? `<li><button class="ej" data-cardio>${figs(EJ[d.cardio.e])}<span><h3>${d.cardio.es ? "Cardio por intervalos" : EJ[d.cardio.e].n}</h3><span class="peq tenue">${esc(d.cardio.t)}${d.cardio.es ? `: ${d.cardio.es.map((e) => EJ[e].n.toLowerCase()).join(", ")}` : ""}</span></span><span class="dosis">${d.cardio.min} min<small>cardio</small></span></button></li>` : ""}</ol></div>`;
    if (!d.hecho) h += `<div class="bloque"><header><h2>Vuelta a la calma</h2></header><div class="lista">${d.est.map(mini).join("")}</div></div>`;
    else if (E.hist[E.hist.length - 1] === hecho(sel) && deshacer.has(sel)) h += `<button class="b txt" data-ac="deshacer">Marcar como no hecha</button>`;
    return h;
  }
  const mini = (it) => `<button class="mini" data-ver="${it.e}">${Figuras.cuadros(EJ[it.e])[EJ[it.e].f.length > 1 ? 1 : 0]}${EJ[it.e].n}<span>${it.r} s${EJ[it.e].uni ? " por lado" : ""}</span></button>`;

  function vSemana() {
    const s = M.semana(E, lun), fin = M.suma(lun, 6), c = (f) => M.deIso(f).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
    const cta = Object.fromEntries(M.ZONAS.map((z) => [z, 0]));
    s.dias.forEach((d) => { const h = hecho(d.f), l = h ? h.l : d.lista || []; if ((h || d).tipo !== "S") l.forEach((i) => { if (i.fam) cta[i.z] += i.series; }); });
    const mx = Math.max(10, ...Object.values(cta)), act = s.dias.filter((d) => d.tipo !== "D"), seg = E.dias.join("");
    const min = s.dias.reduce((t, d) => t + (hecho(d.f)?.min ?? d.min ?? 0), 0);
    let av = "";
    if (!seg.includes("D")) av = "No tienes ningún día de descanso. Deja al menos uno.";
    else if (/II/.test(seg + seg[0])) av = "Hay dos días intensos seguidos. Es mejor separarlos con uno suave, medio o de descanso.";
    let h = `<div class="fila entre"><button class="b" data-sem="-7" aria-label="Semana anterior">‹</button><h1 style="font-size:32px;text-align:center">${c(lun)} – ${c(fin)}</h1><button class="b" data-sem="7" aria-label="Semana siguiente">›</button></div>
      <div class="datos" style="justify-content:center"><div><b>${act.length}</b>días activos</div><div><b>${min} min</b>en total</div><div><b>${s.dias.filter((d) => hecho(d.f)).length}</b>hechas</div></div>
      <ul class="semana">${s.dias.map((d, i) => { const h = hecho(d.f), t = h ? h.tipo : d.tipo, z = h ? [...new Set(h.l.map((x) => x.z))].filter((x) => ZN[x]) : d.zonas || []; return `<li><button data-dia="${d.f}"><b>${DIAS[i]}</b><span class="peq">${M.TIPOS[t]}${t !== "D" ? `<br><span class="tenue">${z.map((x) => ZN[x].toLowerCase()).join(", ")}</span>` : ""}</span><span class="peq">${h ? '<b style="color:var(--bien)">✓</b>' : t !== "D" ? `${d.min} min` : ""}</span></button></li>`; }).join("")}</ul>
      <div class="bloque"><header><h2>Series por zona</h2></header><div class="barras">${M.ZONAS.map((z) => `<div><span>${ZN[z]}</span><i style="width:${cta[z] / mx * 100}%"></i><b>${cta[z]}</b></div>`).join("")}</div>
      <p class="tenue peq" style="margin-top:9px">Para ganar músculo se recomiendan unas 10 series semanales por zona. Con menos también se progresa.</p></div>
      <div class="bloque"><header><h2>Planificar la semana</h2></header>
      ${av ? `<p class="nota">${av}</p>` : ""}<span class="et" style="font-size:18px">Reparto automático</span>
      ${chips("pat", [2, 3, 4, 5, 6].map((n) => [n, `${n} días`]), Object.keys(M.PATRON).find((k) => M.PATRON[k] === seg) || "")}
      <p class="et" style="font-size:18px;margin-top:18px">O día a día</p>
      <div class="dias">${DIAS.map((n, i) => `<div><span>${n}</span><select data-tipo="${i}" aria-label="Intensidad del ${n.toLowerCase()}">${Object.entries(M.TIPOS).map(([k, t]) => `<option value="${k}" ${E.dias[i] === k ? "selected" : ""}>${t}</option>`).join("")}</select><select data-tiempo="${i}" aria-label="Tiempo del ${n.toLowerCase()}" ${E.dias[i] === "D" ? "disabled" : ""}><option value="0">${E.tiempo} min</option>${TS.filter((t) => t !== E.tiempo).map((t) => `<option value="${t}" ${E.tiempos[i] === t ? "selected" : ""}>${t} min</option>`).join("")}</select></div>`).join("")}</div></div>`;
    if (E.hist.length) h += `<div class="bloque"><header><h2>Últimas sesiones</h2></header><ul class="semana">${[...E.hist].sort((a, b) => (a.f < b.f ? 1 : -1)).slice(0, 8).map((x) => `<li><button data-dia="${x.f}"><b>${c(x.f)}</b><span class="peq">${M.TIPOS[x.tipo]}</span><span class="peq">${x.min} min</span></button></li>`).join("")}</ul></div>`;
    return h;
  }
  const TS = [10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60];

  function vEjercicios() {
    const z = {}; Object.values(FAM).forEach((f) => f.p.forEach((p) => { (z[f.z] ??= new Set()).add(p.e); }));
    z.cardio = new Set(["eliptica", "jacks", "jacks_paso", "escalador", "rodillas", "marcha", "burpee"]);
    z.movilidad = new Set(["circulos", "gato", "alcance", "est_isquio", "est_cuad", "est_flexor", "est_nino", "est_pecho"]);
    const n = { ...ZN, todo: "Todos", cardio: "Cardio", movilidad: "Movilidad" };
    const ids = filtro === "todo" ? Object.keys(EJ) : [...z[filtro]];
    return `<h1>Ejercicios</h1><p class="tenue" style="margin:8px 0 16px">Toca uno para ver el movimiento y cómo se hace.</p>${chips("filtro", Object.entries(n), filtro)}
      <div class="lista" style="margin-top:18px">${ids.map((id) => `<button class="mini" data-ver="${id}">${Figuras.cuadros(EJ[id])[EJ[id].f.length > 1 ? 1 : 0]}${EJ[id].n}</button>`).join("")}</div>`;
  }

  function vAjustes() {
    const n = !E.listo, ob = Object.entries(M.OBJ).map(([k, o]) => [k, o.n]), o = E.peso && E.altura ? M.objetivos(E) : {};
    return `<h1>${n ? "Prepara tu plan" : "Ajustes"}</h1><p class="tenue" style="margin:8px 0 22px">${n ? "Con estos datos se crea tu semana. Podrás cambiarlos cuando quieras." : "Al cambiar algo, se rehacen los días que aún no has hecho."}</p>
      <form id="fa" novalidate>
      <fieldset><legend>Sexo</legend>${chips("sexo", [["H", "Hombre"], ["M", "Mujer"]], E.sexo)}</fieldset>
      <div class="num" style="margin-bottom:24px"><label><span class="et">Peso actual (kg)</span><input name="peso" type="number" inputmode="decimal" min="30" max="300" step="0.1" value="${E.peso}"></label>
      <label><span class="et">Altura (cm)</span><input name="altura" type="number" inputmode="numeric" min="120" max="230" value="${E.altura}"></label></div>
      <fieldset><legend>Nivel</legend>${chips("nivel", NIV.map((t, i) => [i, t]), E.nivel)}<p class="tenue peq" style="margin-top:8px">Decide por qué ejercicios empiezas. Después manda lo que marques al terminar.</p></fieldset>
      <fieldset><legend>Objetivo principal</legend>${chips("obj1", ob, E.obj1)}${o.bajo && (E.obj1 === "peso" || E.obj2 === "peso") ? `<p class="nota">Con tu peso y altura, el índice de masa corporal queda por debajo de 18,5. Bajar más de peso no es recomendable, así que el plan se orienta a salud general. Coméntalo con tu médico.</p>` : ""}</fieldset>
      <fieldset><legend>Objetivo secundario</legend>${chips("obj2", [["", "Ninguno"], ...ob.filter(([k]) => k !== E.obj1)], E.obj2)}</fieldset>
      <fieldset><legend>Zona principal</legend>${chips("zona", Object.entries(ZN), E.zona)}</fieldset>
      <fieldset><legend>Tiempo disponible: <output id="ot">${E.tiempo} min</output></legend><input type="range" name="tiempo" min="10" max="60" step="5" value="${E.tiempo}" aria-label="Tiempo disponible en minutos"></fieldset>
      ${n ? `<fieldset><legend>Días por semana</legend>${chips("pat", [2, 3, 4, 5, 6].map((k) => [k, `${k} días`]), Object.keys(M.PATRON).find((k) => M.PATRON[k] === E.dias.join("")) || "")}</fieldset>` : ""}
      <fieldset><legend>Material</legend>${chips("mat", Object.entries(MAT), E.mat, "checkbox")}<p class="tenue peq" style="margin-top:8px">Sin ninguno marcado, todo es con peso corporal. Algunos ejercicios usan una silla o la pared.</p></fieldset>
      ${n ? `<button class="b p ancho" type="submit">Crear mi plan</button>` : `<fieldset><legend>Sesión guiada</legend>${chips("sonido", [["on", "Pitido al acabar los descansos"]], { on: E.sonido }, "checkbox")}</fieldset>`}
      </form>
      ${n ? `<p style="margin-top:14px"><button class="b txt" data-ac="importar">Recuperar una copia</button></p>` : `<div class="bloque"><header><h2>Tus datos</h2></header><p class="tenue" style="margin-bottom:12px">Se guardan solo en este dispositivo. Para pasarlos a otro, exporta la copia y ábrela allí.</p>
      <div class="fila"><button class="b" data-ac="exportar">Exportar copia</button><button class="b" data-ac="importar">Importar copia</button><button class="b txt" data-ac="borrar">Borrar todo</button></div></div>
      <div class="bloque"><header><h2>En qué se basa</h2></header><p class="tenue peq">Frecuencia y cardio: guías de la OMS (2020). Volumen y cargas: posición del Colegio Americano de Medicina del Deporte (2026). Progresión por escalones: rutina recomendada de r/bodyweightfitness. Calorías: Compendio de Actividades Físicas (2024); son una estimación bruta.</p>
      <p class="tenue peq" style="margin-top:9px">Esta app no sustituye a un profesional. Si tienes una enfermedad, una lesión o llevas mucho tiempo parado, consulta antes. Para si notas dolor en el pecho, mareo o un dolor agudo.</p></div>`}
      <input type="file" id="fi" accept=".json,application/json" hidden>`;
  }

  const ICO = { hoy: '<path d="M4 12h3m10 0h3M7 7v10M17 7v10M7 12h10"/>', semana: '<path d="M5 20v-6M12 20V5M19 20v-10"/>', ejercicios: '<circle cx="12" cy="5" r="2"/><path d="M5 10h14M12 10v5l-4 5M12 15l4 5"/>', ajustes: '<path d="M4 7h9m4 0h3M4 17h3m4 0h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>' };
  function pinta(arriba) {
    const v = E.listo ? vista : "ajustes";
    $("#vista").innerHTML = { hoy: vHoy, semana: vSemana, ejercicios: vEjercicios, ajustes: vAjustes }[v]();
    $("#nav").hidden = !E.listo; $("#nav").style.display = E.listo ? "" : "none";
    $("#nav").innerHTML = [["hoy", "Hoy"], ["semana", "Semana"], ["ejercicios", "Ejercicios"], ["ajustes", "Ajustes"]].map(([k, t]) => `<button data-v="${k}" ${k === v ? 'aria-current="page"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg>${t}</button>`).join("");
    if (arriba) scrollTo(0, 0);
  }

  // --- Hojas ---
  let volver = null;
  function hoja(html) {
    cerrar(); volver = document.activeElement;
    $("#capa").innerHTML = `<div class="hoja"><div role="dialog" aria-modal="true" tabindex="-1">${html}</div></div>`;
    document.body.style.overflow = "hidden"; $("#capa .hoja>div").focus();
  }
  function cerrar() { parar(); parar = () => {}; $("#capa").innerHTML = ""; document.body.style.overflow = ""; if (volver?.isConnected) volver.focus(); volver = null; }
  function verEj(id, it, d) {
    const e = EJ[id], alt = it && !d.hecho && it.fam ? M.alternativas(E, it, d.mat, d.lista.map((x) => x.fam)) : [];
    hoja(`<div class="fila entre"><h2>${e.n}</h2><button class="b" data-ac="cerrar">Cerrar</button></div>
      ${it ? `<p style="margin-top:6px"><b>${it.series} × ${cuanto(it)}</b> ${matiz(it)}${it.k ? ` · <span style="color:var(--nar);font-weight:600">${esc(it.k)}</span>` : ""}</p>` : ""}
      <div class="anim"></div><ol class="pasos">${e.s.map((s) => `<li>${s}</li>`).join("")}</ol><p><b>Evita:</b> ${e.x[0].toLowerCase() + e.x.slice(1)}</p>
      ${alt.length ? `<p class="et" style="margin-top:20px">Cambiar solo este día por</p><div class="chips">${alt.map((a) => `<button class="b" data-cambio="${a.id}">${EJ[a.p.e].n}${a.p.k ? ` (${a.p.k})` : ""}</button>`).join("")}</div>` : ""}`);
    parar = Figuras.animar($("#capa .anim"), e);
    $$("#capa [data-cambio]").forEach((b) => b.onclick = () => { (E.cambios[d.f] ??= {})[it.origen] = b.dataset.cambio; guardar(); cerrar(); pinta(); aviso("Ejercicio cambiado"); });
  }
  function ajustar(d) {
    hoja(`<div class="fila entre"><h2>Ajustar este día</h2><button class="b" data-ac="cerrar">Cerrar</button></div><p class="tenue" style="margin:6px 0 18px">Solo cambia el ${fechaL(d.f).toLowerCase()}.</p>
      <form id="fd"><fieldset><legend>Tiempo</legend>${chips("T", TS.map((t) => [t, `${t} min`]), d.T)}</fieldset><fieldset><legend>Intensidad</legend>${chips("tipo", Object.entries(M.TIPOS), d.tipo)}</fieldset>
      <fieldset><legend>Material</legend>${chips("sm", [["0", "El habitual"], ["1", "Sin material"]], d.sinMat ? 1 : 0)}</fieldset><button class="b p ancho">Aplicar</button></form>`);
    $("#fd").onsubmit = (ev) => { ev.preventDefault(); const f = new FormData(ev.target); E.hoy[d.f] = { T: +f.get("T"), tipo: f.get("tipo"), sinMat: f.get("sm") === "1" }; guardar(); cerrar(); pinta(); };
  }
  function terminar(d) {
    const v = d.lista.map((it, i) => ({ it, i })).filter((x) => x.it.fam && d.tipo !== "S");
    const ops = [["1", "Fácil"], ["0", "Bien"], ["-1", "Difícil"]];
    if (!v.length) return registrar(d, {});
    hoja(`<h2>¿Cómo ha ido?</h2><p class="tenue" style="margin-top:6px">Con esto se ajustan las repeticiones, la carga o el ejercicio de la próxima vez.</p>
      <form id="fv"><div class="val">${v.map(({ it, i }) => `<div><b>${EJ[it.e].n}</b> <span class="tenue">${it.series} × ${cuanto(it)}${it.k ? ` · ${esc(it.k)}` : ""}</span><div class="chips seg">${ops.map(([k, t]) => `<label><input type="radio" name="v${i}" value="${k}" ${k === "0" ? "checked" : ""}><span>${t}</span></label>`).join("")}</div></div>`).join("")}</div>
      <div class="fila"><button class="b p" style="flex:1">Guardar sesión</button><button class="b" type="button" data-ac="cerrar">Cancelar</button></div></form>`);
    $("#fv").onsubmit = (ev) => { ev.preventDefault(); const f = new FormData(ev.target), o = {}; v.forEach(({ i }) => o[i] = +f.get("v" + i)); registrar(d, o); };
  }
  function registrar(d, o) {
    if (hecho(d.f)) return;
    deshacer.set(d.f, JSON.stringify(E.prog));
    d.lista.forEach((it, i) => { if (it.fam && o[i] !== undefined) M.valorar(E, it.fam, it.i, o[i], d.mat); });
    E.hist.push({ f: d.f, tipo: d.tipo, min: d.min, kcal: d.kcal, T: d.T, cm: d.cardio?.min || 0, ct: d.cardio?.t || "", ce: d.cardio?.e || "eliptica", l: d.lista.map((it, i) => ({ fam: it.fam, z: it.z, e: it.e, k: it.k, seg: it.seg, r: it.r, series: it.series, desc: it.desc, lento: it.lento, v: o[i] || 0 })) });
    guardar(); cerrar(); vista = "hoy"; pinta(true); if (puede) aviso("Sesión guardada");
  }

  // --- Sesión guiada ---
  let audio;
  const pitar = () => { try { navigator.vibrate?.(200); if (!E.sonido || !audio) return; const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.25, audio.currentTime); g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.35); o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.35); } catch {} };
  function guia(d) {
    const P = [], lados = (e, r, x) => EJ[e].uni ? [1, 2].map((n) => ({ e, seg: r, ...x, sub: `${x.sub ? x.sub + " · " : ""}lado ${n} de 2` })) : [{ e, seg: r, ...x }];
    const serie = (it, n) => (it.seg ? lados(it.e, it.r, { bl: "Ejercicio", sub: `Serie ${n} de ${it.series}`, it }) : [{ e: it.e, it, bl: "Ejercicio", sub: `Serie ${n} de ${it.series}` }]);
    d.cal.forEach((it) => P.push(...lados(it.e, it.r, { bl: "Calentamiento" })));
    if (d.circ) for (let v = 1; v <= (d.lista[0]?.series || 0); v++) d.lista.forEach((it, i) => { P.push(...serie(it, v)); const u = i === d.lista.length - 1; if (!u || v < it.series) P.push({ pausa: u ? d.desc : 12 }); });
    else d.lista.forEach((it) => { for (let n = 1; n <= it.series; n++) { P.push(...serie(it, n)); P.push({ pausa: n < it.series ? it.desc : Math.round(it.desc * 0.5) + 20 }); } });
    const c = d.cardio;
    if (c) {
      if (c.es) for (let i = 0; i < c.n; i++) P.push({ e: c.es[i % c.es.length], seg: c.on, bl: "Cardio", sub: `Intervalo ${i + 1} de ${c.n}` }, { pausa: c.off });
      else if (c.n) { for (let i = 0; i < c.n; i++) P.push({ e: c.e, seg: c.on, bl: "Cardio", sub: `Fuerte ${i + 1} de ${c.n}` }, { e: c.e, seg: c.off, bl: "Cardio", sub: "Suave" }); if (c.min > c.n * 3) P.push({ e: c.e, seg: (c.min - c.n * 3) * 60, bl: "Cardio", sub: "Suave" }); }
      else P.push({ e: c.e, seg: c.min * 60, bl: "Cardio", sub: c.t });
    }
    while (P.length && P[P.length - 1].pausa) P.pop();
    d.est.forEach((it) => P.push(...lados(it.e, it.r, { bl: "Vuelta a la calma" })));

    let i = 0, reloj, fin = 0, resto = 0, corre = false, candado, vivo = true;
    try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.(); } catch {}
    const despierto = async () => { try { if (vivo && document.visibilityState === "visible") candado = await navigator.wakeLock?.request("screen"); } catch {} };
    despierto(); document.addEventListener("visibilitychange", despierto);
    const mmss = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : String(s));
    const salir = () => { vivo = false; clearInterval(reloj); document.removeEventListener("visibilitychange", despierto); candado?.release?.(); cerrar(); };
    const tic = () => { resto = Math.max(0, Math.ceil((fin - Date.now()) / 1000)); const el = $("#seg"); if (el) el.textContent = mmss(resto); if (!resto) { clearInterval(reloj); corre = false; pitar(); mover(1); } };
    const arranca = () => { corre = true; fin = Date.now() + resto * 1000; clearInterval(reloj); reloj = setInterval(tic, 200); };
    function mover(n) { i += n; if (i < 0) i = 0; if (i >= P.length) { salir(); return terminar(d); } dibuja(); }
    function dibuja() {
      clearInterval(reloj); corre = false; parar();
      const p = P[i], prox = p.pausa ? P[i + 1] : p, e = EJ[prox.e]; resto = p.pausa || p.seg || 0;
      $("#capa").innerHTML = `<div class="guia" role="dialog" aria-modal="true" aria-label="Sesión guiada" tabindex="-1"><div class="fila entre"><span class="tenue">${p.pausa ? "Descanso" : p.bl}</span><button class="b txt" id="gs">Salir</button></div><div class="prog"><i style="width:${i / P.length * 100}%"></i></div>
        <div class="centro">${p.pausa ? `<div class="cifra" id="seg">${mmss(resto)}</div><p class="tenue">A continuación</p>` : ""}<div class="anim"></div><h2>${e.n}</h2><p class="tenue">${esc(prox.sub || "")}</p>
        ${prox.it?.k ? `<p style="color:var(--nar);font-weight:600">${esc(prox.it.k)}</p>` : ""}${p.pausa ? "" : p.seg ? `<div class="cifra" id="seg">${mmss(resto)}</div>` : `<div class="cifra">${p.it.r}</div><p>${matiz(p.it)}${p.it.lento ? ", bajando en 4 segundos" : ""}</p>`}</div>
        <div class="pie"><button class="b" id="ga" ${i ? "" : "disabled"}>Atrás</button><button class="b p" id="gn">${p.pausa ? "Saltar descanso" : p.seg ? "Empezar" : "Hecho"}</button></div>${p.seg ? `<button class="b txt" id="gx">Saltar</button>` : ""}</div>`;
      document.body.style.overflow = "hidden"; $("#capa .guia").focus({ preventScroll: true });
      parar = Figuras.animar($("#capa .anim"), e);
      $("#gs").onclick = salir; $("#ga").onclick = () => { do i--; while (i > 0 && P[i].pausa); dibuja(); };
      if ($("#gx")) $("#gx").onclick = () => mover(1);
      $("#gn").onclick = () => {
        if (!p.seg) return mover(1);
        if (corre) { clearInterval(reloj); corre = false; resto = Math.max(1, Math.ceil((fin - Date.now()) / 1000)); } else arranca();
        $("#gn").textContent = corre ? "Pausar" : "Seguir";
      };
      if (p.pausa) arranca();
      else if (p.seg && i && !P[i - 1].pausa && P[i - 1].seg) { arranca(); $("#gn").textContent = "Pausar"; }   // encadena los bloques por tiempo
    }
    volver = document.activeElement; dibuja(); guia.salir = salir;
  }

  // --- Eventos ---
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (ev.target.classList.contains("hoja")) return cerrar(); if (!b) return;
    const s = b.dataset;
    if (s.v) { vista = s.v; if (s.v === "hoy") sel = hoyIso(); if (s.v === "semana") lun = M.lunes(hoyIso()); pinta(true); }
    else if (s.dia) { sel = s.dia; const a = vista !== "hoy"; vista = "hoy"; pinta(a); }
    else if (s.sem) { lun = M.suma(lun, +s.sem); pinta(); }
    else if (s.ver) verEj(s.ver);
    else if (s.ej !== undefined) { const d = diaDe(sel); verEj(d.lista[+s.ej].e, d.lista[+s.ej], d); }
    else if (s.cardio !== undefined) verEj(diaDe(sel).cardio.e);
    else if (s.ac) ({
      cerrar, ajustar: () => ajustar(diaDe(sel)), empezar: () => guia(diaDe(sel)), hecha: () => terminar(diaDe(sel)),
      suave: () => { E.hoy[sel] = { ...E.hoy[sel], tipo: "S" }; guardar(); pinta(); },
      deshacer: () => { E.prog = JSON.parse(deshacer.get(sel)); deshacer.delete(sel); E.hist = E.hist.filter((h) => h.f !== sel); guardar(); pinta(); },
      exportar: () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(E)], { type: "application/json" })); a.download = `salud-${hoyIso()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
      importar: () => $("#fi").click(),
      borrar: () => hoja(`<h2>¿Borrar todos tus datos?</h2><p style="margin:10px 0 18px">Se borran el perfil, el plan y el historial de este dispositivo. No se puede deshacer.</p><div class="fila"><button class="b p" data-ac="borrarSi">Borrar todo</button><button class="b" data-ac="cerrar">Cancelar</button></div>`),
      borrarSi: () => { E = VACIO(); try { localStorage.removeItem(CLAVE); } catch {} cerrar(); vista = "hoy"; pinta(true); }
    })[s.ac]?.();
  });
  document.addEventListener("change", async (ev) => {
    const t = ev.target;
    if (t.id === "fi") {
      const f = t.files[0]; if (!f) return;
      try { const x = limpiar(JSON.parse(await f.text())); if (!x.listo) throw 0; E = x; deshacer.clear(); guardar(); vista = "hoy"; sel = hoyIso(); pinta(true); aviso("Copia recuperada"); } catch { aviso("Ese archivo no es una copia válida de Salud"); }
      return;
    }
    if (t.name === "filtro") { filtro = t.value; return pinta(); }
    if (t.dataset.tipo) { E.dias[+t.dataset.tipo] = t.value; guardar(); return repinta(t); }
    if (t.dataset.tiempo) { E.tiempos[+t.dataset.tiempo] = +t.value; guardar(); return repinta(t); }
    if (t.name === "pat") { E.dias = [...M.PATRON[t.value]]; guardar(); return E.listo ? repinta(t) : 0; }
    if (!t.closest("#fa")) return;
    if (t.name === "mat") E.mat[t.value] = t.checked;
    else if (t.name === "sonido") E.sonido = t.checked;
    else if (t.name === "peso" || t.name === "altura") {
      const v = parseFloat(t.value), ok = v >= +t.min && v <= +t.max;
      if (!ok) { if (E.listo) { t.value = E[t.name]; aviso(`Escribe un valor entre ${t.min} y ${t.max}`); } else E[t.name] = ""; return; }
      E[t.name] = v;
    } else if (t.name === "nivel") { if (E.nivel !== +t.value) { E.nivel = +t.value; E.prog = {}; deshacer.clear(); } }
    else if (t.name === "tiempo") E.tiempo = +t.value;
    else if (t.name === "obj1") { E.obj1 = t.value; if (E.obj2 === E.obj1) E.obj2 = ""; }
    else E[t.name] = t.value;
    if (E.listo) guardar();
    if (["obj1", "obj2"].includes(t.name) || E.listo && ["peso", "altura"].includes(t.name)) repinta(t);
  });
  function repinta(t) { const y = scrollY, q = t.name ? `[name="${t.name}"]${t.type === "radio" ? `[value="${t.value}"]` : ""}` : t.dataset.tipo ? `[data-tipo="${t.dataset.tipo}"]` : `[data-tiempo="${t.dataset.tiempo}"]`; pinta(); scrollTo(0, y); $(q)?.focus({ preventScroll: true }); }
  document.addEventListener("input", (ev) => { if (ev.target.name === "tiempo") $("#ot").textContent = ev.target.value + " min"; });
  document.addEventListener("submit", (ev) => {
    if (ev.target.id !== "fa") return; ev.preventDefault();
    if (!E.sexo || !E.peso || !E.altura) { aviso(!E.sexo ? "Falta indicar el sexo" : !E.peso ? "Escribe tu peso, entre 30 y 300 kg" : "Escribe tu altura, entre 120 y 230 cm"); $(!E.sexo ? "[name=sexo]" : !E.peso ? "[name=peso]" : "[name=altura]").focus(); return; }
    E.listo = true; E.inicio = hoyIso(); guardar(); vista = "hoy"; sel = hoyIso(); pinta(true);
  });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && $("#capa").firstChild) ($(".guia") ? guia.salir() : cerrar()); });
  let ultimo = hoyIso();
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && hoyIso() !== ultimo && !$("#capa").firstChild) { ultimo = hoyIso(); sel = ultimo; lun = M.lunes(sel); pinta(true); } });

  pinta();
  navigator.storage?.persist?.().catch(() => {});
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
