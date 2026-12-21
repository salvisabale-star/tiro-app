(function () {
  var N = 5;
  var KINDS = ["2", "M", "3"];
  var KNAME = ["2", "2 en movimiento", "3"];
  var DEF_POS = ["Esquina izquierda", "Ala izquierda", "Frente", "Ala derecha", "Esquina derecha"];
  var LS = "tiro-posicion-v2";
  var LS_OLD = "tiro-posicion-v1";
  var CZ = ["Poste bajo izq.", "Poste bajo der."];
  var NC = CZ.length * 2;
  var CATS = ["2", "M", "3", "L", "C"];
  var CATN = { "2": "Tiro de 2", "M": "Tiro de 2 en movimiento", "3": "Tiro de 3", "L": "Tiro libre", "C": "Cerca del aro" };
  var RANKS = ["Bronce", "Plata", "Oro 1", "Oro 2", "Oro 3", "Platino 1", "Platino 2", "Platino 3", "Diamante 1", "Diamante 2", "Diamante 3", "Campeón"];
  var BASE = {
    "2": [0, 0.30, 0.40, 0.50, 0.58, 0.66, 0.75],
    "M": [0, 0.25, 0.35, 0.44, 0.52, 0.60, 0.68],
    "3": [0, 0.20, 0.28, 0.34, 0.40, 0.46, 0.54],
    "L": [0, 0.50, 0.60, 0.70, 0.78, 0.85, 0.92],
    "C": [0, 0.40, 0.50, 0.62, 0.72, 0.80, 0.88]
  };

  var GROUPS = ["Bronce", "Plata", "Oro", "Platino", "Diamante", "Campeón"];
  var RCOL = [1, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6];
  var NL = RANKS.length - 1;
  var TH = {};
  Object.keys(BASE).forEach(function (k) {
    var b = BASE[k], t = [0, b[2]];
    for (var g = 3; g <= 5; g++) { var a = b[g], z = b[g + 1]; t.push(a, a + (z - a) / 3, a + 2 * (z - a) / 3); }
    t.push(b[6]);
    TH[k] = t;
  });
  function pct(v) { return (Math.round(v * 1000) / 10).toLocaleString("es-AR") + "%"; }
  var MINA = 20;
  var lastSnap = null, toastT = null;
  var state = null, ready = false;
  var refs = { rows: {}, sum: null };

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function uid() { return "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function nulls() { return Array(N).fill(null); }
  function blank() { return { id: uid(), date: today(), m2: nulls(), a2: nulls(), m3: nulls(), a3: nulls(), mM: nulls(), aM: nulls(), mL: null, aL: null }; }
  function blankClose() { return { id: uid(), date: today(), cm: Array(NC).fill(null), ca: Array(NC).fill(null) }; }
  function seed() {
    return { positions: DEF_POS.slice(), rows: [{
      id: uid(), date: today(), ej: true,
      m2: [5, 4, 6, 3, 5], a2: [11, 9, 10, 8, 12],
      m3: [2, 3, 1, 2, 4], a3: [6, 8, 5, 7, 10],
      mM: [3, 4, 5, 2, 4], aM: [8, 9, 10, 6, 9],
      mL: 7, aL: 10
    }], close: [{
      id: uid(), date: today(), ej: true,
      cm: [5, 6, 3, 4],
      ca: [8, 8, 6, 6]
    }] };
  }
  function num(v) { return (typeof v === "number" && isFinite(v) && v >= 0) ? Math.floor(v) : null; }
  function normalize(s) {
    var out = { positions: DEF_POS.slice(), rows: [], close: [] };
    if (s && Array.isArray(s.positions)) {
      for (var i = 0; i < N; i++) {
        if (typeof s.positions[i] === "string" && s.positions[i].trim()) out.positions[i] = s.positions[i];
      }
    }
    if (s && Array.isArray(s.rows)) {
      s.rows.forEach(function (r) {
        if (!r) return;
        var legacy = !r.m2 && r.m;           // versión anterior: un solo tiro por posición
        var row = { id: typeof r.id === "string" ? r.id : uid(), date: typeof r.date === "string" ? r.date : today(), m2: [], a2: [], m3: [], a3: [], mM: [], aM: [] };
        for (var i = 0; i < N; i++) {
          row.m2.push(num(legacy ? r.m[i] : (r.m2 && r.m2[i])));
          row.a2.push(num(legacy ? r.a[i] : (r.a2 && r.a2[i])));
          row.m3.push(num(r.m3 && r.m3[i]));
          row.a3.push(num(r.a3 && r.a3[i]));
          row.mM.push(num(r.mM && r.mM[i]));
          row.aM.push(num(r.aM && r.aM[i]));
        }
        row.mL = num(r.mL);
        row.aL = num(r.aL);
        if (r.ej) row.ej = true;
        out.rows.push(row);
      });
    }
    if (s && Array.isArray(s.close)) {
      s.close.forEach(function (r) {
        if (!r) return;
        var row = { id: typeof r.id === "string" ? r.id : uid(), date: typeof r.date === "string" ? r.date : today(), cm: [], ca: [] };
        for (var x = 0; x < NC; x++) {
          row.cm.push(num(r.cm && r.cm[x]));
          row.ca.push(num(r.ca && r.ca[x]));
        }
        if (r.ej) row.ej = true;
        out.close.push(row);
      });
    } else {
      out.close = seed().close;
    }
    return out;
  }

  function valid(m, a) { return a != null && a > 0 && m != null && m <= a; }
  function ratio(m, a) { return valid(m, a) ? m / a : null; }
  function fmt(v) { return (v * 100).toLocaleString("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%"; }
  function level(v, k) {
    if (k === "C") return v >= 0.60 ? "good" : v >= 0.45 ? "mid" : "low";
    if (k === "L") return v >= 0.75 ? "good" : v >= 0.60 ? "mid" : "low";
    if (k === "M") return v >= 0.45 ? "good" : v >= 0.35 ? "mid" : "low";
    if (k === "2") return v >= 0.50 ? "good" : v >= 0.40 ? "mid" : "low";
    return v >= 0.37 ? "good" : v >= 0.30 ? "mid" : "low";
  }
  function setPill(node, v, k) {
    node.className = "pill " + (v == null ? "none" : level(v, k));
    node.textContent = v == null ? "—" : fmt(v);
  }

  function setStatus(t, err) {
    var s = $("status");
    s.textContent = t || "";
    s.className = err ? "err" : "";
  }

  /* ---------- guardado (en el celular) ---------- */
  var timer = null;
  function save() {
    clearTimeout(timer);
    timer = setTimeout(flush, 300);
  }
  function flush() {
    clearTimeout(timer);
    try {
      localStorage.setItem(LS, JSON.stringify(state));
      setStatus("Guardado en este celular");
    } catch (e) {
      setStatus("No se pudo guardar. Revisá el espacio libre del celular.", true);
    }
  }
  // Guarda enseguida si la app pasa a segundo plano o se cierra.
  document.addEventListener("visibilitychange", function () { if (document.hidden && ready) flush(); });
  window.addEventListener("pagehide", function () { if (ready) flush(); });
  // Pide al sistema que no borre los datos guardados.
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}

  /* ---------- tabla ---------- */
  function cellSlot(td) {
    var line = el("div", "totcell");
    var pill = el("span");
    td.appendChild(line);
    td.appendChild(el("br"));
    td.appendChild(pill);
    return { line: line, pill: pill };
  }

  function render() {
    var wrap = $("wrap");
    wrap.textContent = "";
    wrap.className = "tablewrap" + (ready ? "" : " loading");
    refs = { rows: {}, sum: null };

    var table = el("table");
    var thead = el("thead");
    var h1 = el("tr");
    var dth = el("th", "date", "Fecha");
    dth.rowSpan = 2;
    h1.appendChild(dth);
    for (var i = 0; i < N; i++) {
      (function (i) {
        var th = el("th", "grp");
        th.colSpan = 3;
        var inp = el("input", "posname");
        inp.type = "text";
        inp.id = "pos" + i;
        inp.value = state.positions[i];
        inp.maxLength = 28;
        inp.setAttribute("aria-label", "Nombre de la posición " + (i + 1));
        inp.addEventListener("input", function () {
          state.positions[i] = inp.value;
          refreshLabels();
          updateCalcs();
          save();
        });
        th.appendChild(inp);
        h1.appendChild(th);
      })(i);
    }
    var lth = el("th", "grp", "Tiros libres");
    lth.style.fontFamily = "var(--font-head)";
    lth.rowSpan = 2;
    lth.style.minWidth = "150px";
    h1.appendChild(lth);
    var tth = el("th", "grp", "Total del día (sin libres)");
    tth.colSpan = 3;
    h1.appendChild(tth);
    thead.appendChild(h1);
    var h2 = el("tr");
    for (var g = 0; g <= N; g++) {
      h2.appendChild(el("th", "kind grp", "Tiro de 2"));
      h2.appendChild(el("th", "kind", "2 picando"));
      h2.appendChild(el("th", "kind", "Tiro de 3"));
    }
    thead.appendChild(h2);
    table.appendChild(thead);

    var tbody = el("tbody");
    var sr = el("tr", "sum");
    var sd = el("td", "date");
    sd.appendChild(el("span", "sumlabel", "Acumulado"));
    sd.appendChild(el("span", "sumnote", "suma de todos tus días"));
    sr.appendChild(sd);
    refs.sum = { pos: [], tot: [] };
    for (var j = 0; j <= N; j++) {
      if (j === N) {
        var ltd = el("td", "grp");
        refs.sum.L = cellSlot(ltd);
        sr.appendChild(ltd);
      }
      for (var k = 0; k < 3; k++) {
        var td = el("td", k === 0 ? "grp" : null);
        var slot = cellSlot(td);
        sr.appendChild(td);
        if (j < N) { (refs.sum.pos[j] = refs.sum.pos[j] || [])[k] = slot; }
        else refs.sum.tot[k] = slot;
      }
    }
    tbody.appendChild(sr);

    state.rows.forEach(function (row) { tbody.appendChild(buildRow(row)); });
    table.appendChild(tbody);
    wrap.appendChild(table);
    if (!state.rows.length) wrap.appendChild(el("div", "empty", "Todavía no cargaste ningún día. Tocá «Agregar día de posiciones» para empezar."));
    refreshLabels();
    renderClose();
    updateCalcs();
  }

  function buildRow(row) {
    var tr = el("tr");
    var r = { pos: [], tot: [], chip: null, ins: [] };
    var dtd = el("td", "date");
    var dl = el("div", "dateline");
    var di = el("input", "datein");
    di.type = "date";
    di.id = "date-" + row.id;
    di.value = row.date;
    di.setAttribute("aria-label", "Fecha");
    di.addEventListener("change", function () { touch(row); row.date = di.value; updateCalcs(); save(); });
    dl.appendChild(di);
    var del = el("button", "del", "×");
    del.type = "button";
    del.setAttribute("aria-label", "Borrar este día");
    var armed = null;
    del.addEventListener("click", function () {
      if (!armed) {
        del.classList.add("armed"); del.textContent = "¿Borrar?";
        armed = setTimeout(function () { armed = null; del.classList.remove("armed"); del.textContent = "×"; }, 3000);
        return;
      }
      clearTimeout(armed);
      state.rows = state.rows.filter(function (x) { return x.id !== row.id; });
      render(); save();
    });
    dl.appendChild(del);
    dtd.appendChild(dl);
    if (row.ej) { r.chip = el("span", "chip", "Ejemplo: borralo o pisalo"); dtd.appendChild(r.chip); }
    tr.appendChild(dtd);

    for (var i = 0; i < N; i++) {
      r.pos[i] = []; r.ins[i] = [];
      for (var k = 0; k < 3; k++) {
        (function (i, k) {
          var kind = KINDS[k];
          var mk = "m" + kind, ak = "a" + kind;
          var td = el("td", k === 0 ? "grp" : null);
          var pair = el("div", "pair");
          var mIn = numInput("m" + kind + "-" + row.id + "-" + i, row[mk][i]);
          var aIn = numInput("a" + kind + "-" + row.id + "-" + i, row[ak][i]);
          pair.appendChild(mIn);
          pair.appendChild(el("span", null, "de"));
          pair.appendChild(aIn);
          var pill = el("span");
          td.appendChild(pair);
          td.appendChild(pill);
          tr.appendChild(td);
          function onIn() {
            touch(row);
            row[mk][i] = parseVal(mIn.value);
            row[ak][i] = parseVal(aIn.value);
            var bad = row[mk][i] != null && row[ak][i] != null && row[mk][i] > row[ak][i];
            mIn.classList.toggle("bad", bad);
            updateCalcs();
            save();
          }
          mIn.addEventListener("input", onIn);
          aIn.addEventListener("input", onIn);
          r.pos[i][k] = { pill: pill };
          r.ins[i][k] = [mIn, aIn];
        })(i, k);
      }
    }
    var ltd = el("td", "grp");
    var lpair = el("div", "pair");
    var lmIn = numInput("mL-" + row.id, row.mL);
    var laIn = numInput("aL-" + row.id, row.aL);
    lpair.appendChild(lmIn);
    lpair.appendChild(el("span", null, "de"));
    lpair.appendChild(laIn);
    var lpill = el("span");
    ltd.appendChild(lpair);
    ltd.appendChild(lpill);
    tr.appendChild(ltd);
    function onInL() {
      touch(row);
      row.mL = parseVal(lmIn.value);
      row.aL = parseVal(laIn.value);
      var bad = row.mL != null && row.aL != null && row.mL > row.aL;
      lmIn.classList.toggle("bad", bad);
      updateCalcs();
      save();
    }
    lmIn.addEventListener("input", onInL);
    laIn.addEventListener("input", onInL);
    r.L = { pill: lpill, ins: [lmIn, laIn] };
    for (var t = 0; t < 3; t++) {
      var ttd = el("td", t === 0 ? "grp" : null);
      r.tot[t] = cellSlot(ttd);
      tr.appendChild(ttd);
    }
    refs.rows[row.id] = r;
    return tr;
  }

  function numInput(id, v) {
    var i = el("input", "num");
    i.type = "number"; i.id = id; i.min = "0"; i.step = "1";
    i.setAttribute("inputmode", "numeric");
    if (v != null) i.value = String(v);
    return i;
  }
  function parseVal(s) {
    if (s === "") return null;
    var n = Math.floor(Number(s));
    return isFinite(n) && n >= 0 ? n : null;
  }
  function touch(row) {
    if (row.ej) {
      delete row.ej;
      var r = refs.rows[row.id];
      if (r && r.chip) { r.chip.remove(); r.chip = null; }
    }
  }
  function refreshLabels() {
    state.rows.forEach(function (row) {
      var r = refs.rows[row.id];
      if (!r) return;
      if (r.L) {
        r.L.ins[0].setAttribute("aria-label", "Tiros libres metidos");
        r.L.ins[1].setAttribute("aria-label", "Tiros libres intentados");
      }
      for (var i = 0; i < N; i++) for (var k = 0; k < 3; k++) {
        r.ins[i][k][0].setAttribute("aria-label", "Metidos de " + KNAME[k] + " en " + state.positions[i]);
        r.ins[i][k][1].setAttribute("aria-label", "Intentos de " + KNAME[k] + " en " + state.positions[i]);
      }
    });
  }

  function nf(n) { return n.toLocaleString("es-AR"); }
  function nf1(n) { return n.toLocaleString("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function rc(i) { return "var(--r" + RCOL[i] + ")"; }

  /* ---------- cerca del aro ---------- */
  var crefs = { rows: {}, sum: null };
  function renderClose() {
    var box = $("closeWrap");
    box.textContent = "";
    box.className = "tablewrap" + (ready ? "" : " loading");
    crefs = { rows: {}, sum: null };
    var table = el("table", "close");
    var thead = el("thead");
    var h1 = el("tr");
    var dth = el("th", "date", "Fecha");
    dth.rowSpan = 2;
    h1.appendChild(dth);
    CZ.forEach(function (n) {
      var th = el("th", "grp", n);
      th.colSpan = 2;
      th.style.fontFamily = "var(--font-head)";
      h1.appendChild(th);
    });
    var th1 = el("th", "grp", "Total por mano");
    th1.colSpan = 2;
    th1.style.fontFamily = "var(--font-head)";
    h1.appendChild(th1);
    var th2 = el("th", "grp", "Total del día");
    th2.rowSpan = 2;
    th2.style.fontFamily = "var(--font-head)";
    th2.style.minWidth = "110px";
    h1.appendChild(th2);
    thead.appendChild(h1);
    var h2 = el("tr");
    for (var z = 0; z <= CZ.length; z++) {
      h2.appendChild(el("th", "kind grp", "Mano izq."));
      h2.appendChild(el("th", "kind", "Mano der."));
    }
    thead.appendChild(h2);
    table.appendChild(thead);
    var tbody = el("tbody");
    var sr = el("tr", "sum");
    var sd = el("td", "date");
    sd.appendChild(el("span", "sumlabel", "Acumulado"));
    sd.appendChild(el("span", "sumnote", "suma de todos tus días"));
    sr.appendChild(sd);
    crefs.sum = { cells: [], hand: [], tot: null };
    for (var x = 0; x < NC; x++) {
      var td = el("td", x % 2 === 0 ? "grp" : null);
      crefs.sum.cells[x] = cellSlot(td);
      sr.appendChild(td);
    }
    for (var h = 0; h < 2; h++) {
      var htd = el("td", h === 0 ? "grp" : null);
      crefs.sum.hand[h] = cellSlot(htd);
      sr.appendChild(htd);
    }
    var ttd = el("td", "grp");
    crefs.sum.tot = cellSlot(ttd);
    sr.appendChild(ttd);
    tbody.appendChild(sr);
    state.close.forEach(function (row) { tbody.appendChild(buildCloseRow(row)); });
    table.appendChild(tbody);
    box.appendChild(table);
    if (!state.close.length) box.appendChild(el("div", "empty", "Todavía no cargaste ningún día de cerca del aro. Tocá «Agregar día cerca del aro» para empezar."));
  }

  function touchC(row) {
    if (row.ej) {
      delete row.ej;
      var r = crefs.rows[row.id];
      if (r && r.chip) { r.chip.remove(); r.chip = null; }
    }
  }

  function buildCloseRow(row) {
    var tr = el("tr");
    var r = { cells: [], ins: [], hand: [], tot: null, chip: null };
    var dtd = el("td", "date");
    var dl = el("div", "dateline");
    var di = el("input", "datein");
    di.type = "date";
    di.id = "cdate-" + row.id;
    di.value = row.date;
    di.setAttribute("aria-label", "Fecha");
    di.addEventListener("change", function () { touchC(row); row.date = di.value; updateCalcs(); save(); });
    dl.appendChild(di);
    var del = el("button", "del", "×");
    del.type = "button";
    del.setAttribute("aria-label", "Borrar este día");
    var armed = null;
    del.addEventListener("click", function () {
      if (!armed) {
        del.classList.add("armed"); del.textContent = "¿Borrar?";
        armed = setTimeout(function () { armed = null; del.classList.remove("armed"); del.textContent = "×"; }, 3000);
        return;
      }
      clearTimeout(armed);
      state.close = state.close.filter(function (x) { return x.id !== row.id; });
      renderClose(); updateCalcs(); save();
    });
    dl.appendChild(del);
    dtd.appendChild(dl);
    if (row.ej) { r.chip = el("span", "chip", "Ejemplo: borralo o pisalo"); dtd.appendChild(r.chip); }
    tr.appendChild(dtd);

    for (var x = 0; x < NC; x++) {
      (function (x) {
        var zi = Math.floor(x / 2), hand = x % 2;
        var td = el("td", hand === 0 ? "grp" : null);
        var pair = el("div", "pair");
        var mIn = numInput("cm-" + row.id + "-" + x, row.cm[x]);
        var aIn = numInput("ca-" + row.id + "-" + x, row.ca[x]);
        var who = CZ[zi] + ", mano " + (hand === 0 ? "izquierda" : "derecha");
        mIn.setAttribute("aria-label", "Metidos en " + who);
        aIn.setAttribute("aria-label", "Intentos en " + who);
        pair.appendChild(mIn);
        pair.appendChild(el("span", null, "de"));
        pair.appendChild(aIn);
        var pill = el("span");
        td.appendChild(pair);
        td.appendChild(pill);
        tr.appendChild(td);
        function onIn() {
          touchC(row);
          row.cm[x] = parseVal(mIn.value);
          row.ca[x] = parseVal(aIn.value);
          var bad = row.cm[x] != null && row.ca[x] != null && row.cm[x] > row.ca[x];
          mIn.classList.toggle("bad", bad);
          updateCalcs();
          save();
        }
        mIn.addEventListener("input", onIn);
        aIn.addEventListener("input", onIn);
        r.cells[x] = pill;
        r.ins[x] = [mIn, aIn];
      })(x);
    }
    for (var h = 0; h < 2; h++) {
      var htd = el("td", h === 0 ? "grp" : null);
      r.hand[h] = cellSlot(htd);
      tr.appendChild(htd);
    }
    var ttd = el("td", "grp");
    r.tot = cellSlot(ttd);
    tr.appendChild(ttd);
    crefs.rows[row.id] = r;
    return tr;
  }

  function updateClose() {
    var sm = Array(NC).fill(0), sa = Array(NC).fill(0), x, h;
    state.close.forEach(function (row) {
      var r = crefs.rows[row.id];
      var hm = [0, 0], ha = [0, 0];
      for (var x = 0; x < NC; x++) {
        var m = row.cm[x], a = row.ca[x];
        if (r) setPill(r.cells[x], ratio(m, a), "C");
        if (valid(m, a)) {
          hm[x % 2] += m; ha[x % 2] += a;
          if (!row.ej) { sm[x] += m; sa[x] += a; }
        }
      }
      if (r) {
        for (var h = 0; h < 2; h++) {
          r.hand[h].line.textContent = ha[h] > 0 ? hm[h] + " de " + ha[h] : "";
          setPill(r.hand[h].pill, ha[h] > 0 ? hm[h] / ha[h] : null, "C");
        }
        var tm = hm[0] + hm[1], ta = ha[0] + ha[1];
        r.tot.line.textContent = ta > 0 ? tm + " de " + ta : "";
        setPill(r.tot.pill, ta > 0 ? tm / ta : null, "C");
      }
    });
    var S = crefs.sum;
    if (S) {
      var hm2 = [0, 0], ha2 = [0, 0];
      for (x = 0; x < NC; x++) {
        S.cells[x].line.textContent = sa[x] > 0 ? sm[x] + " de " + sa[x] : "";
        setPill(S.cells[x].pill, sa[x] > 0 ? sm[x] / sa[x] : null, "C");
        hm2[x % 2] += sm[x]; ha2[x % 2] += sa[x];
      }
      for (h = 0; h < 2; h++) {
        S.hand[h].line.textContent = ha2[h] > 0 ? hm2[h] + " de " + ha2[h] : "";
        setPill(S.hand[h].pill, ha2[h] > 0 ? hm2[h] / ha2[h] : null, "C");
      }
      var T = ha2[0] + ha2[1];
      S.tot.line.textContent = T > 0 ? (hm2[0] + hm2[1]) + " de " + T : "";
      setPill(S.tot.pill, T > 0 ? (hm2[0] + hm2[1]) / T : null, "C");
    }
    return { sm: sm, sa: sa };
  }

  function closeInsight(ins, cs) {
    var any = false, cand = [], hm = [0, 0], ha = [0, 0], z, x;
    for (z = 0; z < CZ.length; z++) {
      var m = cs.sm[2 * z] + cs.sm[2 * z + 1], a = cs.sa[2 * z] + cs.sa[2 * z + 1];
      if (a >= 10) cand.push({ n: CZ[z], v: m / a });
    }
    if (cand.length >= 2) {
      cand.sort(function (p, q) { return q.v - p.v; });
      var best = cand[0], worst = cand[cand.length - 1];
      ins.appendChild(el("span", null, "Cerca del aro: mejor en " + best.n + " (" + fmt(best.v) + "), te falta mejorar en " + worst.n + " (" + fmt(worst.v) + ")."));
      any = true;
    }
    for (x = 0; x < NC; x++) { hm[x % 2] += cs.sm[x]; ha[x % 2] += cs.sa[x]; }
    if (ha[0] >= 10 && ha[1] >= 10) {
      ins.appendChild(el("span", null, "Cerca del aro por mano: derecha " + fmt(hm[1] / ha[1]) + ", izquierda " + fmt(hm[0] / ha[0]) + "."));
      any = true;
    }
    return any;
  }

  /* ---------- rangos, nivel, racha e insignias ---------- */
  function dayNum(d) { var p = String(d).split("-"); return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000); }

  function stats() {
    var C = {};
    CATS.forEach(function (k) { C[k] = { m: 0, a: 0, days: 0, best: null }; });
    var xp = 0, dates = {};
    var fl = { d3: false, d2: false, dL: false, zone: false, perfect: false };
    var H = [[0, 0], [0, 0]];
    function dayBest(k, m, a, min) {
      if (a > 0) C[k].days++;
      if (a >= min) { var v = m / a; if (C[k].best == null || v > C[k].best) C[k].best = v; }
    }
    state.rows.forEach(function (row) {
      if (row.ej) return;
      var any = false;
      for (var q = 0; q < 3; q++) {
        var key = KINDS[q], mk = "m" + key, ak = "a" + key, tm = 0, ta = 0;
        for (var i = 0; i < N; i++) {
          var m = row[mk][i], a = row[ak][i];
          if (valid(m, a)) {
            tm += m; ta += a; xp += m + a; any = true;
            if (m === a && a >= 5) fl.perfect = true;
          }
        }
        C[key].m += tm; C[key].a += ta;
        dayBest(key, tm, ta, 10);
        if (key === "3" && ta >= 10 && tm / ta >= 0.40) fl.d3 = true;
        if (key === "2" && ta >= 20 && tm / ta >= 0.55) fl.d2 = true;
      }
      if (valid(row.mL, row.aL)) {
        C.L.m += row.mL; C.L.a += row.aL; xp += row.mL + row.aL; any = true;
        dayBest("L", row.mL, row.aL, 5);
        if (row.aL >= 10 && row.mL / row.aL >= 0.80) fl.dL = true;
        if (row.mL === row.aL && row.aL >= 5) fl.perfect = true;
      }
      if (any) dates[row.date] = true;
    });
    state.close.forEach(function (row) {
      if (row.ej) return;
      var tm = 0, ta = 0, cells = 0;
      for (var x = 0; x < NC; x++) {
        var m = row.cm[x], a = row.ca[x];
        if (valid(m, a)) {
          tm += m; ta += a; cells++; xp += m + a;
          H[x % 2][0] += m; H[x % 2][1] += a;
          if (m === a && a >= 5) fl.perfect = true;
        }
      }
      C.C.m += tm; C.C.a += ta;
      dayBest("C", tm, ta, 10);
      if (cells === NC) fl.zone = true;
      if (ta > 0) dates[row.date] = true;
    });
    var total = 0;
    CATS.forEach(function (k) { total += C[k].a; });
    var ds = Object.keys(dates).filter(function (d) { return /^\d{4}-\d{2}-\d{2}$/.test(d); }).map(dayNum).sort(function (a, b) { return a - b; });
    var best = 0, run = 0, cur = 0;
    for (var j = 0; j < ds.length; j++) {
      run = (j > 0 && ds[j] - ds[j - 1] === 1) ? run + 1 : 1;
      if (run > best) best = run;
    }
    if (ds.length && dayNum(today()) - ds[ds.length - 1] <= 1) cur = run;
    return { C: C, xp: xp, fl: fl, hands: H, total: total, days: ds.length, streak: cur, best: best };
  }

  function tierF(v, k) {
    var t = TH[k], i = 0;
    while (i < NL && v >= t[i + 1]) i++;
    return i >= NL ? NL : i + (v - t[i]) / (t[i + 1] - t[i]);
  }

  function ranks(st) {
    var per = {}, sum = 0, n = 0;
    CATS.forEach(function (k) {
      var c = st.C[k];
      if (c.a >= MINA) {
        var v = c.m / c.a, f = tierF(v, k);
        per[k] = { v: v, f: f, idx: Math.min(NL, Math.floor(f)) };
        sum += f; n++;
      } else per[k] = null;
    });
    var overall = n ? sum / n : null;
    return { per: per, overall: overall, idx: overall == null ? null : Math.min(NL, Math.floor(overall)), n: n };
  }

  function badgeList(st, rk) {
    var H = st.hands, fl = st.fl, T = st.total;
    function hp(h) { return H[h][1] >= 20 ? H[h][0] / H[h][1] : null; }
    var amb = hp(0) != null && hp(1) != null && hp(0) >= 0.5 && hp(1) >= 0.5;
    return [
      { id: "first", n: "Primer día", d: "Cargá tu primer día de tiros.", ok: st.days >= 1 },
      { id: "t100", n: "100 tiros", d: "Llegá a 100 tiros intentados.", ok: T >= 100 },
      { id: "t500", n: "500 tiros", d: "Llegá a 500 tiros intentados.", ok: T >= 500 },
      { id: "t1000", n: "1.000 tiros", d: "Llegá a 1.000 tiros intentados.", ok: T >= 1000 },
      { id: "s3", n: "Racha de 3", d: "Entrená 3 días seguidos.", ok: st.best >= 3 },
      { id: "s7", n: "Semana completa", d: "Entrená 7 días seguidos.", ok: st.best >= 7 },
      { id: "f3", n: "Francotirador", d: "Un día con 40% o más en triples, con 10 intentos o más.", ok: fl.d3 },
      { id: "f2", n: "Imparable", d: "Un día con 55% o más en tiros de 2, con 20 intentos o más.", ok: fl.d2 },
      { id: "fl", n: "Libres de oro", d: "Un día con 80% o más en libres, con 10 intentos o más.", ok: fl.dL },
      { id: "amb", n: "Ambidiestro", d: "50% o más cerca del aro con las dos manos, con 20 intentos o más con cada una.", ok: amb },
      { id: "zone", n: "Zona completa", d: "Un día con tiros en las 4 casillas de cerca del aro.", ok: fl.zone },
      { id: "perf", n: "Racha perfecta", d: "Metelos todos en una casilla, con 5 intentos o más.", ok: fl.perfect },
      { id: "rk", n: "Rango Oro", d: "Llegá al rango Oro en tu rango general.", ok: rk.idx != null && rk.idx >= 2 },
      { id: "rk2", n: "Rango Diamante", d: "Llegá al rango Diamante en tu rango general.", ok: rk.idx != null && rk.idx >= 8 }
    ];
  }

  function stat(label, big, sub) {
    var d = el("div", "stat");
    d.appendChild(el("span", "eyebrow", label));
    d.appendChild(el("span", "statBig", big));
    if (sub) d.appendChild(el("span", "tileSub", sub));
    return d;
  }

  function renderHero(st, rk) {
    var box = $("rank");
    box.textContent = "";
    var idx = rk.idx;
    var left = el("div", "heroMain");
    left.appendChild(el("span", "eyebrow", "Tu rango general"));
    var nm = el("div", "rankName", idx == null ? "Sin rango todavía" : RANKS[idx]);
    nm.style.color = idx == null ? "var(--muted)" : rc(idx);
    left.appendChild(nm);
    left.appendChild(el("p", "rankNote", idx == null
      ? "Cargá al menos " + MINA + " tiros de un mismo tipo y tu rango aparece acá."
      : "Es el promedio de " + rk.n + (rk.n === 1 ? " tipo de tiro" : " tipos de tiro") + " con " + MINA + " tiros o más."));
    if (idx != null) {
      var frac = idx >= NL ? 1 : rk.overall - idx;
      var lab = el("div", "barLabel");
      lab.appendChild(el("span", null, idx >= NL ? "Rango máximo" : "Próximo rango: " + RANKS[idx + 1]));
      lab.appendChild(el("b", null, Math.round(frac * 100) + "%"));
      left.appendChild(lab);
      var bar = el("div", "bar");
      var fill = el("div", "fill");
      fill.style.setProperty("--c", rc(idx));
      fill.style.width = Math.round(frac * 100) + "%";
      bar.appendChild(fill);
      left.appendChild(bar);
    }
    var lad = el("div", "ladder"), names = el("div", "ladderNames");
    var cg = idx == null ? -1 : RCOL[idx] - 1;
    GROUPS.forEach(function (n, i) {
      var sp = el("span", "step" + (i <= cg ? " on" : "") + (i === cg ? " cur" : ""));
      sp.style.setProperty("--c", "var(--r" + (i + 1) + ")");
      lad.appendChild(sp);
      names.appendChild(el("span", null, n));
    });
    left.appendChild(lad);
    left.appendChild(names);
    if (rk.n >= 2) {
      var w = null;
      CATS.forEach(function (k) { var p = rk.per[k]; if (p && (!w || p.f < w.f)) w = { k: k, f: p.f, idx: p.idx }; });
      left.appendChild(el("p", "rankTip", "Para subir más rápido, enfocate en: " + CATN[w.k].toLowerCase() + " (" + RANKS[w.idx] + ")."));
    }
    box.appendChild(left);

    var side = el("div", "heroSide");
    var lvl = Math.floor(Math.sqrt(st.xp / 40)) + 1;
    var base = (lvl - 1) * (lvl - 1) * 40, nxt = lvl * lvl * 40;
    var lv = stat("Experiencia", "Nivel " + lvl, nf(st.xp) + " XP. Faltan " + nf(nxt - st.xp) + " para el nivel " + (lvl + 1) + ".");
    var xb = el("div", "bar");
    var xf = el("div", "fill");
    xf.style.width = Math.round(Math.min(1, (st.xp - base) / (nxt - base)) * 100) + "%";
    xb.appendChild(xf);
    lv.appendChild(xb);
    side.appendChild(lv);
    side.appendChild(stat("Racha", st.streak + (st.streak === 1 ? " día" : " días"),
      st.streak === 0 ? "Cargá un día de hoy o de ayer para arrancar una racha." : "Mejor racha: " + st.best + (st.best === 1 ? " día" : " días")));
    side.appendChild(stat("Tiros cargados", nf(st.total), "en " + st.days + (st.days === 1 ? " día" : " días") + ". Cada intento suma 1 XP y cada tiro metido suma 1 más."));
    box.appendChild(side);
  }

  function nextText(k, c, p) {
    if (c.a < MINA) return "Faltan " + (MINA - c.a) + " tiros para tener rango.";
    if (p.idx >= NL) return "Rango máximo en este tiro.";
    return "Con " + nf1((TH[k][p.idx + 1] - p.v) * 100) + "% más llegás a " + RANKS[p.idx + 1] + ".";
  }

  function renderTiles(st, rk) {
    var box = $("avg");
    box.textContent = "";
    box.appendChild(el("h2", null, "Tu rango en cada tiro"));
    var grid = el("div", "avgGrid");
    CATS.forEach(function (k) {
      var c = st.C[k], v = c.a > 0 ? c.m / c.a : null, p = rk.per[k];
      var tile = el("div", "tile");
      tile.appendChild(el("span", "tileLabel", CATN[k]));
      var bigp = el("span", "big none", v == null ? "—" : fmt(v));
      bigp.style.color = p ? rc(p.idx) : "var(--muted)";
      tile.appendChild(bigp);
      var rn = el("span", "tileRank", p ? RANKS[p.idx] : "Sin rango");
      rn.style.color = p ? rc(p.idx) : "var(--muted)";
      tile.appendChild(rn);
      tile.appendChild(el("span", "tileSub", c.a > 0 ? c.m + " de " + c.a + " en " + c.days + (c.days === 1 ? " día" : " días") : "Todavía sin datos"));
      tile.appendChild(el("span", "tileSub", nextText(k, c, p)));
      if (c.best != null) tile.appendChild(el("span", "tileSub", "Mejor día: " + fmt(c.best)));
      grid.appendChild(tile);
    });
    var H = st.hands, ht = el("div", "tile");
    ht.appendChild(el("span", "tileLabel", "Cerca del aro por mano"));
    var names = ["Izquierda", "Derecha"], vs = [null, null];
    for (var h = 0; h < 2; h++) {
      vs[h] = H[h][1] > 0 ? H[h][0] / H[h][1] : null;
      var row = el("div", "handRow");
      row.appendChild(el("span", null, names[h] + (H[h][1] > 0 ? " · " + H[h][0] + " de " + H[h][1] : "")));
      var pl = el("span");
      setPill(pl, vs[h], "C");
      row.appendChild(pl);
      ht.appendChild(row);
    }
    var both = H[0][1] >= 10 && H[1][1] >= 10;
    var diff = both ? Math.abs(vs[0] - vs[1]) * 100 : 0;
    ht.appendChild(el("span", "tileSub", both
      ? (diff < 0.05 ? "Vas igual con las dos manos." : "Diferencia de " + nf1(diff) + " puntos a favor de la " + (vs[0] > vs[1] ? "izquierda" : "derecha") + ".")
      : "Cargá 10 tiros con cada mano para comparar."));
    grid.appendChild(ht);
    box.appendChild(grid);
    box.appendChild(el("p", "avgNote", "Es el total de tiros metidos sobre el total de intentados, así que los días con más tiros pesan más. Los ejemplos no cuentan."));
  }

  function renderBadges(list) {
    var box = $("badges");
    box.textContent = "";
    var got = list.filter(function (b) { return b.ok; }).length;
    box.appendChild(el("h2", null, "Insignias"));
    box.appendChild(el("p", "courtNote", got + " de " + list.length + " desbloqueadas."));
    var grid = el("div", "badgeGrid");
    list.forEach(function (b) {
      var d = el("div", "badge " + (b.ok ? "on" : "off"));
      d.appendChild(el("span", "hex", b.ok ? "✓" : ""));
      var t = el("div");
      t.appendChild(el("div", "bname", b.n));
      t.appendChild(el("div", "bdesc", b.d));
      d.appendChild(t);
      grid.appendChild(d);
    });
    box.appendChild(grid);
  }

  function toast(t) {
    var n = $("toast");
    n.textContent = t;
    n.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(function () { n.classList.remove("show"); }, 3200);
  }

  function renderGame(st) {
    var rk = ranks(st);
    var list = badgeList(st, rk);
    renderHero(st, rk);
    renderTiles(st, rk);
    renderBadges(list);
    renderEvo();
    renderWeek();
    renderHands();
    renderRecords();
    renderLive();
    renderChallenge();
    var snap = { b: {}, o: rk.idx };
    list.forEach(function (b) { if (b.ok) snap.b[b.id] = true; });
    if (lastSnap && ready) {
      var msg = null;
      if (rk.idx != null && lastSnap.o == null) msg = "Conseguiste tu primer rango: " + RANKS[rk.idx];
      else if (rk.idx != null && rk.idx > lastSnap.o) msg = "Subiste de rango: " + RANKS[rk.idx];
      list.forEach(function (b) { if (!msg && b.ok && !lastSnap.b[b.id]) msg = "Insignia desbloqueada: " + b.n; });
      if (msg) toast(msg);
    }
    lastSnap = snap;
  }

  /* ---------- modo cancha ---------- */
  var live = { type: "2", pos: 0, hand: 0, hits: 0, best: 0, n: 0, log: [] };
  var LTYPES = [["2", "Tiro de 2"], ["M", "2 picando"], ["3", "Tiro de 3"], ["L", "Libres"], ["C", "Cerca del aro"]];
  function pick(label, on) {
    var b = el("button", "pick", label);
    b.type = "button";
    b.setAttribute("aria-pressed", on ? "true" : "false");
    return b;
  }
  function findToday(type) {
    var list = type === "C" ? state.close : state.rows;
    for (var i = 0; i < list.length; i++) if (list[i].date === today() && !list[i].ej) return list[i];
    return null;
  }
  function getCell(row, d) {
    if (!row) return [0, 0];
    if (d.type === "L") return [row.mL || 0, row.aL || 0];
    if (d.type === "C") { var x = d.pos * 2 + d.hand; return [row.cm[x] || 0, row.ca[x] || 0]; }
    return [row["m" + d.type][d.pos] || 0, row["a" + d.type][d.pos] || 0];
  }
  function setCell(row, d, m, a) {
    if (d.type === "L") { row.mL = m; row.aL = a; }
    else if (d.type === "C") { var x = d.pos * 2 + d.hand; row.cm[x] = m; row.ca[x] = a; }
    else { row["m" + d.type][d.pos] = m; row["a" + d.type][d.pos] = a; }
  }
  function syncCell(row, d) {
    var c = getCell(row, d), ins = null;
    if (d.type === "C") {
      var cr = crefs.rows[row.id];
      if (cr) ins = cr.ins[d.pos * 2 + d.hand];
    } else {
      var r = refs.rows[row.id];
      if (r) ins = d.type === "L" ? r.L.ins : r.ins[d.pos][KINDS.indexOf(d.type)];
    }
    if (ins) { ins[0].value = String(c[0]); ins[1].value = String(c[1]); ins[0].classList.remove("bad"); }
  }
  function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
  function liveAdd(made) {
    if (!ready) return;
    buzz(made ? 25 : [15, 40, 15]);
    var d = { type: live.type, pos: live.pos, hand: live.hand, made: made };
    var row = findToday(d.type), created = false;
    if (!row) {
      row = d.type === "C" ? blankClose() : blank();
      (d.type === "C" ? state.close : state.rows).unshift(row);
      created = true;
    }
    var c = getCell(row, d);
    setCell(row, d, c[0] + (made ? 1 : 0), c[1] + 1);
    live.log.push(d);
    live.n++;
    if (made) { live.hits++; if (live.hits > live.best) live.best = live.hits; } else live.hits = 0;
    if (created) render(); else { syncCell(row, d); updateCalcs(); }
    save();
  }
  function liveUndo() {
    var d = live.log.pop();
    if (!d) return;
    var row = findToday(d.type);
    if (row) {
      var c = getCell(row, d);
      setCell(row, d, Math.max(0, c[0] - (d.made ? 1 : 0)), Math.max(0, c[1] - 1));
      syncCell(row, d);
    }
    live.n = Math.max(0, live.n - 1);
    live.hits = 0;
    for (var i = live.log.length - 1; i >= 0 && live.log[i].made; i--) live.hits++;
    updateCalcs();
    save();
  }
  function renderLive() {
    var box = $("live");
    if (!box) return;
    box.textContent = "";
    var head = el("div");
    head.appendChild(el("h2", null, "Modo cancha"));
    head.appendChild(el("p", "courtNote", "Tocá Metido o Fallado después de cada tiro y se anota solo en el día de hoy. Después lo podés corregir en las tablas."));
    box.appendChild(head);

    var types = el("div", "chips");
    types.setAttribute("role", "group");
    types.setAttribute("aria-label", "Tipo de tiro");
    LTYPES.forEach(function (t) {
      var b = pick(t[1], live.type === t[0]);
      b.addEventListener("click", function () { live.type = t[0]; live.pos = 0; live.hand = 0; renderLive(); });
      types.appendChild(b);
    });
    box.appendChild(types);

    var zname = "tiros libres";
    if (live.type !== "L") {
      var zs = el("div", "chips");
      zs.setAttribute("role", "group");
      zs.setAttribute("aria-label", "Posición");
      var names = live.type === "C" ? CZ : state.positions.map(function (n, i) { return n || ("Posición " + (i + 1)); });
      names.forEach(function (n, i) {
        var b = pick(n, live.pos === i);
        b.addEventListener("click", function () { live.pos = i; renderLive(); });
        zs.appendChild(b);
      });
      box.appendChild(zs);
      zname = names[live.pos] || names[0];
    }
    if (live.type === "C") {
      var hs = el("div", "chips");
      hs.setAttribute("role", "group");
      hs.setAttribute("aria-label", "Mano");
      ["Mano izquierda", "Mano derecha"].forEach(function (n, i) {
        var b = pick(n, live.hand === i);
        b.addEventListener("click", function () { live.hand = i; renderLive(); });
        hs.appendChild(b);
      });
      box.appendChild(hs);
      zname += ", mano " + (live.hand === 0 ? "izquierda" : "derecha");
    }

    var c = getCell(findToday(live.type), { type: live.type, pos: live.pos, hand: live.hand });
    var now = el("div", "liveNow");
    now.appendChild(el("span", "liveNum", c[0] + " de " + c[1]));
    var pl = el("span");
    setPill(pl, c[1] > 0 ? c[0] / c[1] : null, live.type);
    now.appendChild(pl);
    now.appendChild(el("span", "tileSub", "hoy en " + zname));
    box.appendChild(now);

    var btns = el("div", "liveBtns");
    var hit = el("button", "liveBtn hit", "Metido");
    hit.type = "button";
    hit.addEventListener("click", function () { liveAdd(true); });
    var miss = el("button", "liveBtn miss", "Fallado");
    miss.type = "button";
    miss.addEventListener("click", function () { liveAdd(false); });
    btns.appendChild(hit);
    btns.appendChild(miss);
    box.appendChild(btns);

    var meta = el("div", "liveMeta");
    meta.appendChild(el("span", live.hits >= 3 ? "liveFire" : null, "Racha de aciertos: " + live.hits + (live.hits >= 3 ? ". Estás en racha." : "")));
    meta.appendChild(el("span", null, "Mejor racha de la sesión: " + live.best));
    meta.appendChild(el("span", null, "Tiros de la sesión: " + live.n));
    var undo = el("button", "pick", "Deshacer el último");
    undo.type = "button";
    undo.disabled = !live.log.length;
    undo.addEventListener("click", liveUndo);
    meta.appendChild(undo);
    box.appendChild(meta);
  }

  /* ---------- evolución ---------- */
  var evoK = "2";
  function dayPoints(k) {
    var map = {};
    function add(d, m, a) { if (!map[d]) map[d] = [0, 0]; map[d][0] += m; map[d][1] += a; }
    if (k === "C") {
      state.close.forEach(function (row) {
        if (row.ej) return;
        for (var x = 0; x < NC; x++) if (valid(row.cm[x], row.ca[x])) add(row.date, row.cm[x], row.ca[x]);
      });
    } else {
      state.rows.forEach(function (row) {
        if (row.ej) return;
        if (k === "L") { if (valid(row.mL, row.aL)) add(row.date, row.mL, row.aL); return; }
        for (var i = 0; i < N; i++) if (valid(row["m" + k][i], row["a" + k][i])) add(row.date, row["m" + k][i], row["a" + k][i]);
      });
    }
    return Object.keys(map).filter(function (d) { return /^\d{4}-\d{2}-\d{2}$/.test(d); }).sort().map(function (d) {
      return { d: d, m: map[d][0], a: map[d][1], v: map[d][0] / map[d][1] };
    }).filter(function (q) { return q.a >= 5; }).slice(-14);
  }
  function renderEvo() {
    var box = $("evo");
    if (!box) return;
    box.textContent = "";
    box.appendChild(el("h2", null, "Tu evolución"));
    var chips = el("div", "chips");
    CATS.forEach(function (k) {
      var b = pick(CATN[k], evoK === k);
      b.addEventListener("click", function () { evoK = k; renderEvo(); });
      chips.appendChild(b);
    });
    box.appendChild(chips);
    var pts = dayPoints(evoK);
    if (pts.length < 2) {
      box.appendChild(el("p", "courtNote", "Con 2 días cargados de " + CATN[evoK].toLowerCase() + ", con 5 tiros o más cada uno, se dibuja tu evolución acá."));
      return;
    }
    var W = 360, H = 300, L = 36, R = 76, T = 14, B = 32, pw = W - L - R, ph = H - T - B, n = pts.length;
    var vmin = 1, vmax = 0;
    pts.forEach(function (q) { if (q.v < vmin) vmin = q.v; if (q.v > vmax) vmax = q.v; });
    var tt = TH[evoK], iLo = 0, iHi = NL;
    for (var q0 = 0; q0 <= NL; q0++) if (tt[q0] <= vmin) iLo = q0;
    for (var q1 = NL; q1 >= 0; q1--) if (tt[q1] > vmax) iHi = q1;
    iHi = Math.min(NL, iHi + 1);
    var lo = Math.max(0, tt[iLo] - 0.025), hi = Math.min(1, tt[iHi] + 0.025);
    if (hi - lo < 0.12) { var mid = (hi + lo) / 2; lo = Math.max(0, mid - 0.06); hi = Math.min(1, mid + 0.06); }
    function X(i) { return L + (i / (n - 1)) * pw; }
    function Y(v) { return T + ph * (1 - (v - lo) / (hi - lo)); }
    var svg = s("svg", { viewBox: "0 0 " + W + " " + H, "class": "evoSvg", role: "img", "aria-label": "Evolución de " + CATN[evoK].toLowerCase() + ". Último día " + fmt(pts[n - 1].v) + "." });
    function txt(x, y, t, anchor, color) {
      var e = s("text", { x: x, y: y, "text-anchor": anchor, style: "fill:" + color + ";font-size:10px;paint-order:stroke;stroke:var(--surface);stroke-width:3px;stroke-linejoin:round" });
      e.textContent = t;
      svg.appendChild(e);
    }
    var stepP = (hi - lo) > 0.3 ? 10 : 5;
    for (var t = Math.ceil(lo * 100 / stepP - 1e-9); t <= Math.floor(hi * 100 / stepP + 1e-9); t++) {
      txt(L - 6, Y(t * stepP / 100) + 3.5, (t * stepP) + "%", "end", "var(--muted)");
    }
    var MAJ = { 1: 1, 2: 1, 5: 1, 8: 1, 11: 1 }, placed = [];
    function free(y) { return placed.every(function (q) { return Math.abs(q - y) >= 11; }); }
    function mark(i) {
      var th = TH[evoK][i];
      if (th < lo - 1e-9 || th > hi + 1e-9) return;
      var ty = Y(th), major = !!MAJ[i];
      svg.appendChild(s("line", { x1: L, x2: L + pw, y1: ty, y2: ty, style: "stroke:" + rc(i) + ";stroke-width:" + (major ? 1.5 : 1) + ";stroke-dasharray:" + (major ? "5 3" : "2 3") + ";opacity:" + (major ? 1 : .8) }));
      if (free(ty)) { txt(L + pw + 9, ty + 3.5, RANKS[i], "start", rc(i)); placed.push(ty); }
    }
    for (var i = 1; i < RANKS.length; i++) if (MAJ[i]) mark(i);
    for (var i2 = 1; i2 < RANKS.length; i2++) if (!MAJ[i2]) mark(i2);
    var d = "";
    pts.forEach(function (q, j) { d += (j ? "L" : "M") + X(j).toFixed(1) + " " + Y(q.v).toFixed(1) + " "; });
    svg.appendChild(s("path", { d: d, style: "fill:none;stroke:var(--accent);stroke-width:2.5;stroke-linejoin:round;stroke-linecap:round" }));
    pts.forEach(function (q, j) {
      svg.appendChild(s("circle", { cx: X(j), cy: Y(q.v), r: j === n - 1 ? 5.5 : 3.5, style: "fill:var(--accent);stroke:var(--surface);stroke-width:1.5" }));
    });
    txt(X(n - 1) - 12, Y(pts[n - 1].v) + 4, fmt(pts[n - 1].v), "end", "var(--ink)");
    var idxs = {};
    if (n <= 5) { for (var a = 0; a < n; a++) idxs[a] = true; }
    else { [0, Math.round(n / 4), Math.round(n / 2), Math.round(3 * n / 4), n - 1].forEach(function (a) { idxs[a] = true; }); }
    Object.keys(idxs).forEach(function (a) {
      var dd = pts[a].d;
      txt(X(+a), H - 10, dd.slice(8) + "/" + dd.slice(5, 7), "middle", "var(--muted)");
    });
    var wrap = el("div", "evoBox");
    wrap.appendChild(svg);
    box.appendChild(wrap);
    var diff = (pts[n - 1].v - pts[n - 2].v) * 100;
    box.appendChild(el("p", "courtNote", Math.abs(diff) < 0.05
      ? "Último día igual que el anterior: " + fmt(pts[n - 1].v) + "."
      : "Último día " + fmt(pts[n - 1].v) + ", " + (diff > 0 ? "subiste " : "bajaste ") + nf1(Math.abs(diff)) + " puntos respecto del día anterior. Las líneas punteadas son lo que pide cada rango."));
  }

  /* ---------- desafío del día ---------- */
  function cellStats() {
    var cells = {};
    function add(d, m, a) {
      var key = d.type + "|" + d.pos + "|" + d.hand;
      if (!cells[key]) cells[key] = { d: d, m: 0, a: 0 };
      cells[key].m += m; cells[key].a += a;
    }
    state.rows.forEach(function (row) {
      if (row.ej || row.date === today()) return;
      for (var q = 0; q < 3; q++) {
        for (var i = 0; i < N; i++) {
          var m = row["m" + KINDS[q]][i], a = row["a" + KINDS[q]][i];
          if (valid(m, a)) add({ type: KINDS[q], pos: i, hand: 0 }, m, a);
        }
      }
      if (valid(row.mL, row.aL)) add({ type: "L", pos: 0, hand: 0 }, row.mL, row.aL);
    });
    state.close.forEach(function (row) {
      if (row.ej || row.date === today()) return;
      for (var x = 0; x < NC; x++) {
        if (valid(row.cm[x], row.ca[x])) add({ type: "C", pos: Math.floor(x / 2), hand: x % 2 }, row.cm[x], row.ca[x]);
      }
    });
    return Object.keys(cells).map(function (k) { return cells[k]; });
  }
  function cellName(d) {
    if (d.type === "L") return "Tiros libres";
    if (d.type === "C") return "Cerca del aro, " + CZ[d.pos] + ", mano " + (d.hand === 0 ? "izquierda" : "derecha");
    return CATN[d.type] + " en " + (state.positions[d.pos] || ("Posición " + (d.pos + 1)));
  }
  function renderChallenge() {
    var box = $("challenge");
    if (!box) return;
    box.textContent = "";
    var best = null;
    cellStats().forEach(function (c) {
      if (c.a < 10) return;
      var v = c.m / c.a, f = tierF(v, c.d.type);
      if (!best || f < best.f) best = { d: c.d, v: v, f: f };
    });
    var d = best ? best.d : { type: "C", pos: 0, hand: 0 };
    var goal = best ? (best.f >= NL ? Math.min(1, best.v + 0.05) : TH[d.type][Math.floor(best.f) + 1]) : TH.C[1];
    var need = Math.ceil(goal * 10 - 1e-9);
    box.appendChild(el("span", "eyebrow", "Desafío de hoy"));
    box.appendChild(el("div", "chTitle", "Tirá 10 en: " + cellName(d)));
    box.appendChild(el("p", "chText", best
      ? "Es tu punto más flojo según tus días anteriores (" + fmt(best.v) + "). La meta es meter " + need + " de 10" +
        (best.f >= NL ? "." : ", que es lo que pide el rango " + RANKS[Math.floor(best.f) + 1] + " (" + Math.round(goal * 100) + "%).")
      : "Todavía no tenés una casilla con 10 tiros en días anteriores. Empezá por esta y desde mañana el desafío se arma con tus números."));
    var c = getCell(findToday(d.type), d);
    var done = c[1] >= 10 && c[0] / c[1] >= goal - 1e-9;
    var bar = el("div", "bar");
    var fill = el("div", "fill");
    fill.style.setProperty("--c", done ? "var(--good)" : "var(--accent)");
    fill.style.width = Math.round(Math.min(1, c[1] / 10) * 100) + "%";
    bar.appendChild(fill);
    box.appendChild(bar);
    var msg;
    if (c[1] < 10) msg = "Hoy llevás " + c[0] + " de " + c[1] + ". Te faltan " + (10 - c[1]) + " tiros de esta tanda.";
    else if (done) msg = "Desafío cumplido: " + c[0] + " de " + c[1] + " (" + fmt(c[0] / c[1]) + ").";
    else msg = "Hoy terminaste " + c[0] + " de " + c[1] + " (" + fmt(c[0] / c[1]) + "). No llegaste a la meta, probá otra tanda.";
    box.appendChild(el("p", "chText" + (done ? " chOk" : ""), msg));
    var go = el("button", "add", "Hacerlo en el modo cancha");
    go.type = "button";
    go.addEventListener("click", function () {
      live.type = d.type; live.pos = d.pos; live.hand = d.hand;
      renderLive();
      var lv = $("live");
      if (lv && lv.scrollIntoView) lv.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    box.appendChild(go);
  }

  /* ---------- semana contra semana ---------- */
  function weekAgg() {
    var t0 = dayNum(today()); t0 = t0 - ((t0 + 3) % 7);
    var W = { cur: {}, prev: {}, days: { cur: {}, prev: {} }, t0: t0 };
    CATS.forEach(function (k) { W.cur[k] = [0, 0]; W.prev[k] = [0, 0]; });
    function put(date, k, m, a) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return;
      var dn = dayNum(date), w = (dn >= t0 && dn < t0 + 7) ? "cur" : (dn >= t0 - 7 && dn < t0) ? "prev" : null;
      if (!w) return;
      W[w][k][0] += m; W[w][k][1] += a; W.days[w][date] = true;
    }
    state.rows.forEach(function (row) {
      if (row.ej) return;
      for (var q = 0; q < 3; q++) for (var i = 0; i < N; i++) {
        var m = row["m" + KINDS[q]][i], a = row["a" + KINDS[q]][i];
        if (valid(m, a)) put(row.date, KINDS[q], m, a);
      }
      if (valid(row.mL, row.aL)) put(row.date, "L", row.mL, row.aL);
    });
    state.close.forEach(function (row) {
      if (row.ej) return;
      for (var x = 0; x < NC; x++) if (valid(row.cm[x], row.ca[x])) put(row.date, "C", row.cm[x], row.ca[x]);
    });
    return W;
  }
  function dnLabel(dn) { var d = new Date(dn * 86400000); return d.getUTCDate() + "/" + (d.getUTCMonth() + 1); }
  function renderWeek() {
    var box = $("week");
    if (!box) return;
    box.textContent = "";
    var W = weekAgg();
    box.appendChild(el("h2", null, "Esta semana contra la anterior"));
    var tc = 0, tp = 0;
    CATS.forEach(function (k) { tc += W.cur[k][1]; tp += W.prev[k][1]; });
    var dc = Object.keys(W.days.cur).length, dp = Object.keys(W.days.prev).length;
    box.appendChild(el("p", "weekSum",
      "Las semanas van de lunes a domingo. Esta semana: " + dnLabel(W.t0) + " al " + dnLabel(W.t0 + 6) +
      ". Tiros: " + nf(tc) + " esta semana y " + nf(tp) + " la anterior. Días entrenados: " + dc + " y " + dp + "."));
    var grid = el("div", "avgGrid");
    CATS.forEach(function (k) {
      var c = W.cur[k], p = W.prev[k];
      var vc = c[1] > 0 ? c[0] / c[1] : null, vp = p[1] > 0 ? p[0] / p[1] : null;
      var tile = el("div", "tile");
      tile.appendChild(el("span", "tileLabel", CATN[k]));
      tile.appendChild(el("span", "big " + (vc == null ? "none" : level(vc, k)), vc == null ? "—" : fmt(vc)));
      tile.appendChild(el("span", "tileSub", c[1] > 0 ? "Esta semana: " + c[0] + " de " + c[1] : "Esta semana: sin tiros"));
      tile.appendChild(el("span", "tileSub", p[1] > 0 ? "Semana pasada: " + fmt(vp) + " (" + p[0] + " de " + p[1] + ")" : "Semana pasada: sin tiros"));
      if (c[1] >= 10 && p[1] >= 10) {
        var diff = (vc - vp) * 100;
        var pl = el("span", "pill " + (diff > 0.05 ? "good" : diff < -0.05 ? "low" : "mid"),
          Math.abs(diff) < 0.05 ? "Igual que la semana pasada" : (diff > 0 ? "+" : "−") + nf1(Math.abs(diff)) + " puntos");
        pl.style.alignSelf = "flex-start";
        tile.appendChild(pl);
      } else {
        tile.appendChild(el("span", "tileSub", "Para comparar hacen falta 10 tiros en cada semana."));
      }
      grid.appendChild(tile);
    });
    box.appendChild(grid);
  }

  /* ---------- seguimiento de la mano izquierda ---------- */
  function handDays() {
    var map = {};
    state.close.forEach(function (row) {
      if (row.ej || !/^\d{4}-\d{2}-\d{2}$/.test(String(row.date))) return;
      var d = map[row.date] || (map[row.date] = [0, 0, 0, 0]);
      for (var x = 0; x < NC; x++) {
        if (!valid(row.cm[x], row.ca[x])) continue;
        var o = (x % 2) * 2;
        d[o] += row.cm[x]; d[o + 1] += row.ca[x];
      }
    });
    return Object.keys(map).sort().map(function (k) {
      var v = map[k];
      return { d: k, la: v[1], ra: v[3], l: v[1] > 0 ? v[0] / v[1] : null, r: v[3] > 0 ? v[2] / v[3] : null };
    }).filter(function (q) { return q.la >= 5 && q.ra >= 5; }).slice(-14);
  }
  function renderHands() {
    var box = $("hands");
    if (!box) return;
    box.textContent = "";
    box.appendChild(el("h2", null, "Seguimiento de la mano izquierda"));
    box.appendChild(el("p", "courtNote", "Tu porcentaje cerca del aro con cada mano, día por día. Si las dos líneas se acercan, estás emparejando la izquierda con la derecha."));
    var pts = handDays(), n = pts.length;
    if (n < 2) {
      box.appendChild(el("p", "courtNote", "Con 2 días de cerca del aro, con 5 tiros o más con cada mano, se dibuja la comparación acá."));
      return;
    }
    var lg = el("div", "legend");
    [["Mano izquierda", "var(--accent)"], ["Mano derecha", "var(--r5)"]].forEach(function (q) {
      var sp = el("span");
      var i = el("i");
      i.style.setProperty("--c", q[1]);
      sp.appendChild(i);
      sp.appendChild(document.createTextNode(q[0]));
      lg.appendChild(sp);
    });
    box.appendChild(lg);
    var W = 360, H = 240, L = 36, R = 16, T = 14, B = 32, pw = W - L - R, ph = H - T - B;
    var vmin = 1, vmax = 0;
    pts.forEach(function (q) { vmin = Math.min(vmin, q.l, q.r); vmax = Math.max(vmax, q.l, q.r); });
    var lo = Math.max(0, Math.floor((vmin - 0.05) * 10) / 10), hi = Math.min(1, Math.ceil((vmax + 0.05) * 10) / 10);
    if (hi - lo < 0.3) { hi = Math.min(1, lo + 0.3); if (hi - lo < 0.3) lo = Math.max(0, hi - 0.3); }
    function X(i) { return L + (i / (n - 1)) * pw; }
    function Y(v) { return T + ph * (1 - (v - lo) / (hi - lo)); }
    var svg = s("svg", { viewBox: "0 0 " + W + " " + H, "class": "evoSvg", role: "img", "aria-label": "Porcentaje cerca del aro con mano izquierda y derecha. Último día: izquierda " + fmt(pts[n - 1].l) + ", derecha " + fmt(pts[n - 1].r) + "." });
    function txt(x, y, t, anchor, color) {
      var e = s("text", { x: x, y: y, "text-anchor": anchor, style: "fill:" + color + ";font-size:10px;paint-order:stroke;stroke:var(--surface);stroke-width:3px;stroke-linejoin:round" });
      e.textContent = t;
      svg.appendChild(e);
    }
    for (var t = Math.ceil(lo * 10 - 1e-9); t <= Math.floor(hi * 10 + 1e-9); t++) {
      var gy = Y(t / 10);
      svg.appendChild(s("line", { x1: L, x2: L + pw, y1: gy, y2: gy, style: "stroke:var(--line);stroke-width:1" }));
      txt(L - 6, gy + 3.5, (t * 10) + "%", "end", "var(--muted)");
    }
    function line(key, color) {
      var d = "";
      pts.forEach(function (q, j) { d += (j ? "L" : "M") + X(j).toFixed(1) + " " + Y(q[key]).toFixed(1) + " "; });
      svg.appendChild(s("path", { d: d, style: "fill:none;stroke:" + color + ";stroke-width:2.5;stroke-linejoin:round;stroke-linecap:round" }));
      pts.forEach(function (q, j) {
        svg.appendChild(s("circle", { cx: X(j), cy: Y(q[key]), r: j === n - 1 ? 5 : 3, style: "fill:" + color + ";stroke:var(--surface);stroke-width:1.5" }));
      });
    }
    line("r", "var(--r5)");
    line("l", "var(--accent)");
    var last = pts[n - 1], above = last.l >= last.r;
    txt(X(n - 1) - 9, Y(last.l) + (above ? -9 : 15), fmt(last.l), "end", "var(--accent)");
    txt(X(n - 1) - 9, Y(last.r) + (above ? 15 : -9), fmt(last.r), "end", "var(--r5)");
    var idxs = {};
    if (n <= 5) { for (var a = 0; a < n; a++) idxs[a] = true; }
    else { [0, Math.round(n / 4), Math.round(n / 2), Math.round(3 * n / 4), n - 1].forEach(function (a) { idxs[a] = true; }); }
    Object.keys(idxs).forEach(function (a) {
      var dd = pts[a].d;
      txt(X(+a), H - 10, dd.slice(8) + "/" + dd.slice(5, 7), "middle", "var(--muted)");
    });
    var wrap = el("div", "evoBox");
    wrap.appendChild(svg);
    box.appendChild(wrap);
    var gapNow = (last.r - last.l) * 100;
    var msg = Math.abs(gapNow) < 0.05 ? "Último día: las dos manos iguales (" + fmt(last.l) + ")."
      : "Último día: izquierda " + fmt(last.l) + " y derecha " + fmt(last.r) + ". Diferencia de " + nf1(Math.abs(gapNow)) + " puntos a favor de la " + (gapNow > 0 ? "derecha" : "izquierda") + ".";
    if (n >= 4) {
      var h = Math.floor(n / 2), g1 = 0, g2 = 0;
      for (var i1 = 0; i1 < h; i1++) g1 += Math.abs(pts[i1].r - pts[i1].l);
      for (var i2 = n - h; i2 < n; i2++) g2 += Math.abs(pts[i2].r - pts[i2].l);
      g1 = g1 / h * 100; g2 = g2 / h * 100;
      if (g2 < g1 - 0.5) msg += " La brecha se achicó: pasó de " + nf1(g1) + " a " + nf1(g2) + " puntos entre tus primeros y tus últimos días.";
      else if (g2 > g1 + 0.5) msg += " La brecha creció: pasó de " + nf1(g1) + " a " + nf1(g2) + " puntos entre tus primeros y tus últimos días.";
      else msg += " La brecha se mantiene cerca de " + nf1(g2) + " puntos.";
    }
    box.appendChild(el("p", "courtNote", msg));
  }

  /* ---------- récords personales ---------- */
  function recordsAgg() {
    var days = {};
    function put(date, k, m, a) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return;
      var d = days[date] || (days[date] = { c: {}, m: 0, a: 0 });
      var c = d.c[k] || (d.c[k] = [0, 0]);
      c[0] += m; c[1] += a; d.m += m; d.a += a;
    }
    state.rows.forEach(function (row) {
      if (row.ej) return;
      for (var q = 0; q < 3; q++) for (var i = 0; i < N; i++) {
        var m = row["m" + KINDS[q]][i], a = row["a" + KINDS[q]][i];
        if (valid(m, a)) put(row.date, KINDS[q], m, a);
      }
      if (valid(row.mL, row.aL)) put(row.date, "L", row.mL, row.aL);
    });
    state.close.forEach(function (row) {
      if (row.ej) return;
      for (var x = 0; x < NC; x++) if (valid(row.cm[x], row.ca[x])) put(row.date, "C", row.cm[x], row.ca[x]);
    });
    return days;
  }
  function ddmm(d) { return d.slice(8) + "/" + d.slice(5, 7); }
  function renderRecords() {
    var box = $("records");
    if (!box) return;
    box.textContent = "";
    box.appendChild(el("h2", null, "Récords personales"));
    box.appendChild(el("p", "courtNote", "Tu mejor día en cada tipo de tiro, con 10 tiros o más ese día, y tus marcas de volumen. Los ejemplos no cuentan."));
    var days = recordsAgg(), dates = Object.keys(days).sort(), grid = el("div", "avgGrid");
    CATS.forEach(function (k) {
      var best = null;
      dates.forEach(function (d) {
        var c = days[d].c[k];
        if (!c || c[1] < 10) return;
        var v = c[0] / c[1];
        if (!best || v > best.v) best = { v: v, m: c[0], a: c[1], d: d };
      });
      var tile = el("div", "tile");
      tile.appendChild(el("span", "tileLabel", "Mejor día: " + CATN[k]));
      tile.appendChild(el("span", "big " + (best ? level(best.v, k) : "none"), best ? fmt(best.v) : "—"));
      if (best) {
        tile.appendChild(el("span", "tileSub", best.m + " de " + best.a));
        tile.appendChild(el("span", "recDate", ddmm(best.d)));
        if (best.d === today()) {
          var pl = el("span", "pill good", "Récord de hoy");
          pl.style.alignSelf = "flex-start";
          tile.appendChild(pl);
        }
      } else {
        tile.appendChild(el("span", "tileSub", "Todavía sin récord. Hacen falta 10 tiros en un día."));
      }
      grid.appendChild(tile);
    });
    var mostA = null, mostM = null;
    dates.forEach(function (d) {
      if (!mostA || days[d].a > mostA.n) mostA = { n: days[d].a, d: d, m: days[d].m };
      if (!mostM || days[d].m > mostM.n) mostM = { n: days[d].m, d: d, a: days[d].a };
    });
    function big(label, v, sub, date) {
      var t = el("div", "tile");
      t.appendChild(el("span", "tileLabel", label));
      t.appendChild(el("span", "big none", v));
      if (sub) t.appendChild(el("span", "tileSub", sub));
      if (date) t.appendChild(el("span", "recDate", date));
      grid.appendChild(t);
    }
    big("Día con más tiros", mostA ? nf(mostA.n) : "—", mostA ? "metiste " + nf(mostA.m) : "Todavía sin datos", mostA ? ddmm(mostA.d) : "");
    big("Más tiros metidos en un día", mostM ? nf(mostM.n) : "—", mostM ? "de " + nf(mostM.a) + " intentos" : "Todavía sin datos", mostM ? ddmm(mostM.d) : "");
    var st = stats();
    big("Mejor racha de días", String(st.best), st.best === 1 ? "día seguido" : "días seguidos", "");
    box.appendChild(grid);
  }

  function buildThr() {
    var body = $("thrBody");
    body.textContent = "";
    var t = el("table", "thrTable");
    var hr = el("tr");
    hr.appendChild(el("th", null, "Tipo de tiro"));
    for (var i = 1; i < RANKS.length; i++) {
      var th = el("th", null, RANKS[i]);
      th.style.color = rc(i);
      hr.appendChild(th);
    }
    var thead = el("thead");
    thead.appendChild(hr);
    t.appendChild(thead);
    var tb = el("tbody");
    CATS.forEach(function (k) {
      var tr = el("tr");
      tr.appendChild(el("td", null, CATN[k]));
      for (var i = 1; i < RANKS.length; i++) tr.appendChild(el("td", null, pct(TH[k][i])));
      tb.appendChild(tr);
    });
    t.appendChild(tb);
    body.appendChild(t);
    body.appendChild(el("p", "avgNote", "Cada tiro empieza en Bronce. Para subir pasás el porcentaje de la columna, con al menos " + MINA + " tiros de ese tipo. Los porcentajes están pensados para una sesión de entrenamiento sin defensa, para que lo que te sale acá te alcance para rendir en el partido."));
  }

  var ZONES = [[16, 20], [17, 50], [50, 78], [83, 50], [84, 20]];
  function s(tag, attrs) {
    var n = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }
  function courtSvg() {
    var svg = s("svg", { viewBox: "0 0 100 118", preserveAspectRatio: "none", "aria-hidden": "true" });
    function path(d) { svg.appendChild(s("path", { d: d, "class": "cl" })); }
    path("M2 4 H98 V114 H2 Z");                                     // límites
    path("M34 4 V42 H66 V4");                                      // pintura
    path("M38 42 A12 12 0 0 0 62 42");                             // tiros libres
    path("M7 4 V12 A43 43 0 0 0 93 12 V4");                        // línea de 3
    path("M44 7 H56");                                             // tablero
    svg.appendChild(s("circle", { cx: 50, cy: 11, r: 2, "class": "cl" }));  // aro
    return svg;
  }
  function zoneRow(label, m, a, kind) {
    var row = el("div", "zrow");
    row.appendChild(el("b", null, label));
    var p = el("span");
    setPill(p, a > 0 ? m / a : null, kind);
    row.appendChild(p);
    row.appendChild(el("span", "cnt", a > 0 ? m + "/" + a : ""));
    return row;
  }
  function renderCourt(sm, sa) {
    var box = $("court");
    box.textContent = "";
    box.appendChild(el("h2", null, "Tus tiros por zona de la cancha"));
    box.appendChild(el("p", "courtNote", "Media cancha vista desde el centro, con el aro arriba. Es tu acumulado de todos los días. «2» es tiro de 2, «2p» es tiro de 2 picando (en movimiento) y «3» es triple."));
    var cb = el("div", "courtBox");
    cb.appendChild(courtSvg());
    for (var i = 0; i < N; i++) {
      var z = el("div", "zone");
      z.style.left = ZONES[i][0] + "%";
      z.style.top = ZONES[i][1] + "%";
      z.appendChild(el("div", "zname", state.positions[i] || ("Posición " + (i + 1))));
      z.appendChild(zoneRow("2", sm[0][i], sa[0][i], "2"));
      z.appendChild(zoneRow("2p", sm[1][i], sa[1][i], "M"));
      z.appendChild(zoneRow("3", sm[2][i], sa[2][i], "3"));
      cb.appendChild(z);
    }
    box.appendChild(cb);
  }

  function updateCalcs() {
    var sm = [Array(N).fill(0), Array(N).fill(0), Array(N).fill(0)], sa = [Array(N).fill(0), Array(N).fill(0), Array(N).fill(0)], days = [0, 0, 0, 0], tg = [];
    var lm = 0, la = 0;
    state.rows.forEach(function (row) {
      var r = refs.rows[row.id];
      if (r && r.L) setPill(r.L.pill, ratio(row.mL, row.aL), "L");
      if (valid(row.mL, row.aL) && !row.ej) { lm += row.mL; la += row.aL; days[3]++; }
      var tm = [0, 0, 0], ta = [0, 0, 0];
      for (var k = 0; k < 3; k++) {
        var mk = "m" + KINDS[k], ak = "a" + KINDS[k];
        for (var i = 0; i < N; i++) {
          if (r) setPill(r.pos[i][k].pill, ratio(row[mk][i], row[ak][i]), KINDS[k]);
          if (valid(row[mk][i], row[ak][i])) {
            tm[k] += row[mk][i]; ta[k] += row[ak][i];
            if (!row.ej) { sm[k][i] += row[mk][i]; sa[k][i] += row[ak][i]; }
          }
        }
        if (!row.ej && ta[k] > 0) days[k]++;
        if (r) {
          r.tot[k].line.textContent = ta[k] > 0 ? tm[k] + " de " + ta[k] : "";
          setPill(r.tot[k].pill, ta[k] > 0 ? tm[k] / ta[k] : null, KINDS[k]);
        }
      }
    });
    var ins = $("insight");
    ins.textContent = "";
    var any = false;
    for (var k = 0; k < 3; k++) {
      var gm = 0, ga = 0, cand = [];
      for (var i = 0; i < N; i++) {
        var o = refs.sum.pos[i][k];
        o.line.textContent = sa[k][i] > 0 ? sm[k][i] + " de " + sa[k][i] : "";
        setPill(o.pill, sa[k][i] > 0 ? sm[k][i] / sa[k][i] : null, KINDS[k]);
        gm += sm[k][i]; ga += sa[k][i];
        if (sa[k][i] >= 10) cand.push({ n: state.positions[i] || ("Posición " + (i + 1)), v: sm[k][i] / sa[k][i] });
      }
      refs.sum.tot[k].line.textContent = ga > 0 ? gm + " de " + ga : "";
      setPill(refs.sum.tot[k].pill, ga > 0 ? gm / ga : null, KINDS[k]);
      tg[k] = [gm, ga];
      if (cand.length >= 2) {
        any = true;
        cand.sort(function (a, b) { return b.v - a.v; });
        var best = cand[0], worst = cand[cand.length - 1];
        ins.appendChild(el("span", null, "Tiro de " + KNAME[k] + ": mejor en " + best.n + " (" + fmt(best.v) + "), te falta mejorar en " + worst.n + " (" + fmt(worst.v) + ")."));
      }
    }
    refs.sum.L.line.textContent = la > 0 ? lm + " de " + la : "";
    setPill(refs.sum.L.pill, la > 0 ? lm / la : null, "L");
    tg[3] = [lm, la];
    var cs = updateClose();
    renderCourt(sm, sa);
    if (closeInsight(ins, cs)) any = true;
    renderGame(stats());
    if (!any) ins.appendChild(el("span", null, "Cuando juntes 10 intentos en al menos dos posiciones, acá vas a ver en cuál tirás mejor y en cuál te falta mejorar en cada tipo de tiro."));
  }

  $("add").addEventListener("click", function () {
    if (!ready) return;
    var row = blank();
    state.rows.unshift(row);
    render();
    var first = $("m2-" + row.id + "-0");
    if (first) first.focus();
    save();
  });

  $("addClose").addEventListener("click", function () {
    if (!ready) return;
    var row = blankClose();
    state.close.unshift(row);
    renderClose();
    updateCalcs();
    var first = $("cm-" + row.id + "-0");
    if (first) first.focus();
    save();
  });

  /* ---------- copia de seguridad ---------- */
  $("exportBtn").addEventListener("click", async function () {
    flush();
    var json = JSON.stringify({ app: "tiro-por-posicion", version: 2, exported: new Date().toISOString(), data: state }, null, 1);
    var name = "tiro-por-posicion-" + today() + ".json";
    var P = window.Capacitor && window.Capacitor.Plugins;
    if (P && P.Filesystem && P.Share) {
      try {
        var w = await P.Filesystem.writeFile({ path: name, data: json, directory: "CACHE", encoding: "utf8" });
        await P.Share.share({ title: "Copia de Tiro por posición", files: [w.uri], dialogTitle: "Guardar o enviar la copia" });
        toast("Copia lista");
      } catch (e) {
        if (!/cancel/i.test(String(e && e.message))) toast("No se pudo exportar la copia.");
      }
      return;
    }
    try {
      var file = new File([json], name, { type: "application/json" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "Copia de Tiro por posición" });
        toast("Copia lista");
        return;
      }
    } catch (e) { if (e && e.name === "AbortError") return; }
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast("Copia descargada: " + name);
  });
  $("importBtn").addEventListener("click", function () { $("importFile").click(); });
  $("importFile").addEventListener("change", function () {
    var f = this.files && this.files[0];
    this.value = "";
    if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
      try {
        var obj = JSON.parse(rd.result);
        var data = obj && obj.data ? obj.data : obj;
        if (!data || (!Array.isArray(data.rows) && !Array.isArray(data.close))) throw new Error("formato");
        if (!confirm("¿Reemplazar los datos de este celular por los de la copia? Lo que tenés ahora se pierde.")) return;
        state = normalize(data);
        lastSnap = null;
        render();
        flush();
        toast("Copia importada");
      } catch (e) {
        toast("Ese archivo no es una copia válida.");
      }
    };
    rd.readAsText(f);
  });

  /* ---------- arranque ---------- */
  function init() {
    buildThr();
    var loaded = null;
    try { var raw = localStorage.getItem(LS) || localStorage.getItem(LS_OLD); if (raw) loaded = JSON.parse(raw); } catch (e) {}
    state = loaded ? normalize(loaded) : seed();
    ready = true;
    lastSnap = null;
    render();
    setStatus("Se guarda solo en este celular");
  }

  init();

  /* ---------- vista celular ---------- */
  var mob = false, hideT = true;
  try {
    var sv = localStorage.getItem("tiro-vista");
    mob = sv === null ? window.matchMedia("(max-width: 700px)").matches : sv === "cel";
    var st2 = localStorage.getItem("tiro-tablas");
    if (st2 !== null) hideT = st2 === "ocultas";
  } catch (e) { mob = window.matchMedia("(max-width: 700px)").matches; }
  function applyView() {
    document.body.classList.toggle("mobile", mob);
    document.body.classList.toggle("hidetables", mob && hideT);
    $("viewBtn").textContent = mob ? "Vista completa" : "Vista celular";
    $("tablesBtn").hidden = !mob;
    $("tablesBtn").textContent = hideT ? "Mostrar tablas" : "Ocultar tablas";
  }
  $("viewBtn").addEventListener("click", function () {
    mob = !mob;
    try { localStorage.setItem("tiro-vista", mob ? "cel" : "completa"); } catch (e) {}
    applyView();
  });
  $("tablesBtn").addEventListener("click", function () {
    hideT = !hideT;
    try { localStorage.setItem("tiro-tablas", hideT ? "ocultas" : "visibles"); } catch (e) {}
    applyView();
  });
  applyView();

  /* ---------- instalación (PWA) ---------- */
  var standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true || !!window.Capacitor;
  if ("serviceWorker" in navigator && location.protocol !== "file:" && !window.Capacitor) {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }
  var deferred = null;
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferred = e;
    $("installApp").hidden = false;
  });
  $("installApp").addEventListener("click", function () {
    if (!deferred) return;
    deferred.prompt();
    deferred.userChoice.then(function (r) {
      if (r && r.outcome === "accepted") { $("installApp").hidden = true; toast("Listo, ya tenés la app instalada"); }
      deferred = null;
    });
  });
  window.addEventListener("appinstalled", function () { $("installApp").hidden = true; });
  if (!standalone && /iphone|ipad|ipod/i.test(navigator.userAgent)) $("installHint").hidden = false;
})();
