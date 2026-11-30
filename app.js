/* Neemba CI, Agent atelier : lecture des exécutions réelles de l'agent (data/run_AAAAMMJJ.json) */
(function () {
  'use strict';
  var C = { nuit: '#25455E', fonce: '#143852', bleu: '#003B83', or: '#B39843', jaune: '#FDC911', crit: '#B3261E', elev: '#D9731A', moy: '#B39843', faib: '#5E8FB8', ok: '#2E7D5B', gris: '#8b97a3', ligne: '#e3e7ec' };
  var GC = { 'Critique': C.crit, 'Élevée': C.elev, 'Moyenne': C.moy, 'Faible': C.faib, 'OK': C.ok };
  var ORDRE = { 'Critique': 0, 'Élevée': 1, 'Moyenne': 2, 'Faible': 3 };
  var SITES = { 'Yopougon': [5.345, -4.075], 'San Pedro': [4.748, -6.636], 'Bouaké': [7.69, -5.03] };
  var V = '20261130c';
  var runs = [], R = null, charts = {}, geo = null, mapSite = '';

  function $(s) { return document.querySelector(s); }
  function $$(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(n, d) { if (n == null || isNaN(n)) return ''; return Number(n).toLocaleString('fr-FR', { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 }).replace(/\u202f|\u00a0/g, ' '); }
  function fcfa(n) { return fmt(n) + ' FCFA'; }
  function mfcfa(n) { return fmt(n / 1e6, 1) + ' M FCFA'; }
  function dfr(iso) { if (!iso) return ''; var p = iso.slice(0, 10).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function dtfr(iso) { if (!iso) return ''; return dfr(iso) + ' ' + iso.slice(11, 16); }
  function ic(id) { return '<svg class="ic"><use href="#i-' + id + '"/></svg>'; }
  function tagG(g) { return '<span class="tag t-' + esc(g) + '">' + esc(g) + '</span>'; }
  function getJSON(u) { return fetch(u + '?v=' + V + '&t=' + Date.now()).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); }

  Chart.defaults.font.family = 'Inter, system-ui, sans-serif';
  Chart.defaults.font.size = 11.5;
  Chart.defaults.color = '#5b6b7a';
  Chart.defaults.plugins.legend.labels.boxWidth = 10;
  Chart.defaults.maintainAspectRatio = false;
  function mk(id, cfg) { if (charts[id]) charts[id].destroy(); charts[id] = new Chart(document.getElementById(id), cfg); return charts[id]; }

  /* ---------- onglets ---------- */
  function show(v) {
    $$('.tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === v); });
    $$('.view').forEach(function (s) { s.classList.toggle('on', s.id === 'v-' + v); });
    window.scrollTo({ top: 0 });
    Object.keys(charts).forEach(function (k) { charts[k].resize(); });
  }
  $$('.tabs button').forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.v); }); });

  /* ---------- KPI ---------- */
  function kpi(l, v, s, cls, i) { return '<div class="kpi ' + (cls || '') + '"><div class="l">' + ic(i) + esc(l) + '</div><div class="v">' + v + '</div><div class="s">' + (s || '') + '</div></div>'; }
  function renderKpis() {
    var k = R.kpi;
    $('#kpis').innerHTML =
      kpi('Engins suivis', k.engins, 'Yopougon, San Pedro, Bouaké', '', 'truck') +
      kpi('Alertes du relevé', k.alertes, k.critiques + ' critiques, ' + k.elevees + ' élevées', 'k-crit', 'alert') +
      kpi('Disponibilité parc', fmt(k.disponibilite_pct, 1) + ' %', k.immobilises + ' engins immobilisés', 'k-ok', 'gauge') +
      kpi('Heures moteur du jour', fmt(k.heures_jour), 'tous engins confondus', '', 'clock') +
      kpi('Ordres de travail', fcfa(k.cout_ot_fcfa).replace(' FCFA', ''), 'FCFA estimés, ' + R.alertes.length + ' OT', 'k-or', 'wrench') +
      kpi('Pièces à commander', mfcfa(k.reappro_fcfa).replace(' M FCFA', ' M'), 'FCFA, ' + k.reappro_urgent + ' lignes urgentes', 'k-or', 'box');
    $('#nbAl').textContent = k.alertes;
  }

  /* ---------- carte ---------- */
  var B = { x0: -8.75, x1: -2.35, y0: 4.25, y1: 10.85 };
  function px(lon, lat) {
    var s = Math.min(600 / (B.x1 - B.x0), 560 / (B.y1 - B.y0));
    var w = (B.x1 - B.x0) * s, h = (B.y1 - B.y0) * s;
    return [(lon - B.x0) * s + (600 - w) / 2, (B.y1 - lat) * s + (560 - h) / 2];
  }
  function renderMap() {
    var svg = $('#map'), out = '';
    if (geo) geo.features.forEach(function (f) {
      var polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
      polys.forEach(function (p) { out += '<path class="pays" d="' + p[0].map(function (c, i) { var q = px(c[0], c[1]); return (i ? 'L' : 'M') + q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join('') + 'Z"/>'; });
    });
    Object.keys(SITES).forEach(function (s) {
      var q = px(SITES[s][1], SITES[s][0]);
      out += '<circle class="site-r" cx="' + q[0] + '" cy="' + q[1] + '" r="46"/>';
      out += '<rect class="site" x="' + (q[0] - 7) + '" y="' + (q[1] - 7) + '" width="14" height="14" rx="3"/>';
      var n = R.alertes.filter(function (a) { return a.site === s; }).length;
      out += '<text class="site-l" text-anchor="' + (s === 'San Pedro' ? 'end' : 'start') + '" x="' + (q[0] + (s === 'San Pedro' ? -50 : 50)) + '" y="' + (q[1] + (s === 'San Pedro' ? 4 : -36)) + '">' + s + ' (' + n + ')</text>';
    });
    var fl = R.flotte.filter(function (e) { return !mapSite || e.site === mapSite; });
    fl.sort(function (a, b) { return (ORDRE[b.gravite] === undefined ? 9 : ORDRE[b.gravite]) - (ORDRE[a.gravite] === undefined ? 9 : ORDRE[a.gravite]); });
    fl.forEach(function (e) {
      var q = px(e.lon, e.lat), col = e.etat === 'Immobilisé atelier' ? C.gris : (GC[e.gravite] || C.ok);
      if (e.gravite === 'Critique') out += '<circle class="pulse" cx="' + q[0] + '" cy="' + q[1] + '" r="7"/>';
      out += '<circle class="e" data-id="' + e.id + '" cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="' + (e.gravite === 'OK' ? 5.5 : 7.5) + '" fill="' + col + '"/>';
    });
    svg.innerHTML = out;
    var tip = $('#mapTip');
    $$('#map .e').forEach(function (c) {
      c.addEventListener('mousemove', function (ev) {
        var e = R.flotte.find(function (x) { return x.id === c.dataset.id; });
        var r = svg.parentNode.getBoundingClientRect();
        tip.innerHTML = '<b>' + e.id + ' ' + esc(e.type) + ' ' + e.modele + '</b><br>' + esc(e.client) + ', ' + esc(e.lieu) + '<br>' + esc(e.etat) + (e.gravite !== 'OK' ? ', alerte ' + e.gravite.toLowerCase() : '');
        tip.style.display = 'block'; tip.style.left = Math.min(ev.clientX - r.left + 12, r.width - 240) + 'px'; tip.style.top = (ev.clientY - r.top + 12) + 'px';
      });
      c.addEventListener('mouseleave', function () { tip.style.display = 'none'; });
      c.addEventListener('click', function () { openEngin(c.dataset.id); });
    });
  }
  $$('#mapSite button').forEach(function (b) { b.addEventListener('click', function () { mapSite = b.dataset.s; $$('#mapSite button').forEach(function (x) { x.classList.toggle('on', x === b); }); renderMap(); }); });

  /* ---------- graphiques de la vue flotte ---------- */
  function renderFleetCharts() {
    var lab = runs.map(function (r) { return r.releve.slice(8, 10) + '/' + r.releve.slice(5, 7); });
    mk('chTrend', { type: 'bar', data: { labels: lab, datasets: [
      { label: 'Critiques', data: runs.map(function (r) { return r.critiques; }), backgroundColor: C.crit, stack: 'a', borderRadius: 3 },
      { label: 'Autres alertes', data: runs.map(function (r) { return r.alertes - r.critiques; }), backgroundColor: C.nuit, stack: 'a', borderRadius: 3 }] },
      options: { plugins: { legend: { position: 'bottom' } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } } } } });
    var types = {};
    R.alertes.forEach(function (a) { types[a.titre] = (types[a.titre] || 0) + 1; });
    var tk = Object.keys(types).sort(function (a, b) { return types[b] - types[a]; });
    var pire = {};
    R.alertes.forEach(function (a) { if (pire[a.titre] == null || ORDRE[a.gravite] < ORDRE[pire[a.titre]]) pire[a.titre] = a.gravite; });
    mk('chTypes', { type: 'bar', data: { labels: tk, datasets: [{ label: 'Cas', data: tk.map(function (k) { return types[k]; }), backgroundColor: tk.map(function (k) { return GC[pire[k]] || C.nuit; }), borderRadius: 4 }] },
      options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { afterLabel: function (c) { return 'Gravité la plus haute : ' + pire[tk[c.dataIndex]]; } } } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { grid: { display: false }, ticks: { font: { size: 11 } } } } } });
    var sites = Object.keys(SITES), gr = ['Critique', 'Élevée', 'Moyenne', 'Faible'];
    mk('chSites', { type: 'bar', data: { labels: sites, datasets: gr.map(function (g) { return { label: g, data: sites.map(function (s) { return R.alertes.filter(function (a) { return a.site === s && a.gravite === g; }).length; }), backgroundColor: GC[g], stack: 's', borderRadius: 3 }; }) },
      options: { plugins: { legend: { position: 'bottom' } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } } } } });
    var t = R.techniciens.slice().sort(function (a, b) { return b.charge_apres_h / b.capacite_h - a.charge_apres_h / a.capacite_h; });
    mk('chTech', { type: 'bar', data: { labels: t.map(function (x) { return x.nom + ' (' + x.site.replace('San Pedro', 'S. Pedro') + ')'; }), datasets: [
      { label: 'Charge planifiée', data: t.map(function (x) { return x.charge_planifiee_h; }), backgroundColor: C.nuit, stack: 'c' },
      { label: 'Ajouté par l\'agent', data: t.map(function (x) { return +(x.charge_apres_h - x.charge_planifiee_h).toFixed(1); }), backgroundColor: C.or, stack: 'c' },
      { label: 'Capacité', data: t.map(function (x) { return Math.max(0, +(x.capacite_h - x.charge_apres_h).toFixed(1)); }), backgroundColor: '#e3e7ec', stack: 'c' }] },
      options: { indexAxis: 'y', plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ' : ' + fmt(c.raw, 1) + ' h'; } } } }, scales: { x: { stacked: true, title: { display: true, text: 'heures sur la semaine' } }, y: { stacked: true, ticks: { font: { size: 10.5 } } } } } });
    var ent = R.flotte.filter(function (e) { return e.etat !== 'Immobilisé atelier'; }).map(function (e) { return { id: e.id, l: e.id + ' ' + e.modele, r: e.intervalle - e.depuis_entretien }; }).sort(function (a, b) { return a.r - b.r; }).slice(0, 12);
    mk('chEnt', { type: 'bar', data: { labels: ent.map(function (e) { return e.l; }), datasets: [{ label: 'Heures avant entretien', data: ent.map(function (e) { return +e.r.toFixed(0); }), backgroundColor: ent.map(function (e) { return e.r < 0 ? C.crit : (e.r < 25 ? C.elev : C.or); }), borderRadius: 3 }] },
      options: { indexAxis: 'y', onClick: function (ev, el) { if (el.length) openEngin(ent[el[0].index].id); }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return c.raw < 0 ? 'dépassé de ' + (-c.raw) + ' h' : 'reste ' + c.raw + ' h'; } } } }, scales: { x: { title: { display: true, text: 'heures (négatif = en retard)' } }, y: { ticks: { font: { size: 10.5 } } } } } });
  }

  /* ---------- alertes ---------- */
  function fillTypes() {
    var s = $('#fType'), cur = s.value, ts = {};
    R.alertes.forEach(function (a) { ts[a.titre] = 1; });
    s.innerHTML = '<option value="">Tous</option>' + Object.keys(ts).sort().map(function (t) { return '<option>' + esc(t) + '</option>'; }).join('');
    s.value = ts[cur] ? cur : '';
  }
  function renderAlertes() {
    var q = $('#fQ').value.trim().toLowerCase(), si = $('#fSite').value, g = $('#fGrav').value, t = $('#fType').value, p = $('#fParc').value;
    var L = R.alertes.filter(function (a) {
      if (si && a.site !== si) return false; if (g && a.gravite !== g) return false; if (t && a.titre !== t) return false;
      if (p === 'location' && a.secteur !== 'location') return false; if (p === 'client' && a.secteur === 'location') return false;
      if (q && (a.engin + ' ' + a.serie + ' ' + a.client + ' ' + a.type + ' ' + a.modele + ' ' + a.lieu).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    $('#fCount').textContent = L.length + ' alerte' + (L.length > 1 ? 's' : '') + ' sur ' + R.alertes.length;
    $('#alist').innerHTML = L.map(function (a) {
      var ot = a.ordre_de_travail, manq = a.pieces.filter(function (x) { return x.statut === 'À commander'; }).length;
      return '<div class="al ' + a.gravite + '" data-ot="' + a.ot + '"><div class="al-h"><div><div class="al-t">' + esc(a.titre) + '</div><div class="al-m">' + a.engin + ', ' + esc(a.type) + ' Cat ' + a.modele + ', ' + esc(a.client) + '</div></div>' + tagG(a.gravite) + '</div>' +
        '<div class="al-c">' + esc(a.cas[0].constat) + (a.cas.length > 1 ? ' <span class="muted">(+' + (a.cas.length - 1) + ' autre cas)</span>' : '') + '</div>' +
        '<div class="al-f"><span class="tag">' + ic('site') + esc(a.site) + ', ' + esc(a.lieu) + '</span><span class="tag">' + ic('user') + esc(ot.technicien) + '</span><span class="tag">' + ic('clock') + ot.duree_h + ' h, ' + dfr(ot.date_prevue).slice(0, 5) + '</span>' +
        '<span class="tag ' + (manq ? 't-warn' : 't-ok') + '">' + ic('box') + (manq ? manq + ' pièce(s) à commander' : 'Pièces disponibles') + '</span></div></div>';
    }).join('') || '<div class="card muted">Aucune alerte avec ces filtres.</div>';
    $$('#alist .al').forEach(function (d) { d.addEventListener('click', function () { openOT(d.dataset.ot); }); });
  }
  ['#fQ', '#fSite', '#fGrav', '#fType', '#fParc'].forEach(function (s) { $(s).addEventListener('input', renderAlertes); });

  /* ---------- fiche engin ---------- */
  function fillEngins() {
    var s = $('#selEngin'), cur = s.value;
    var L = R.flotte.slice().sort(function (a, b) { var x = ORDRE[a.gravite], y = ORDRE[b.gravite]; x = x === undefined ? 9 : x; y = y === undefined ? 9 : y; return x - y || a.id.localeCompare(b.id); });
    s.innerHTML = L.map(function (e) { return '<option value="' + e.id + '">' + e.id + ', ' + esc(e.type) + ' ' + e.modele + ', ' + esc(e.client) + (e.gravite !== 'OK' ? ' (alerte ' + e.gravite.toLowerCase() + ')' : '') + '</option>'; }).join('');
    s.value = cur && R.flotte.some(function (e) { return e.id === cur; }) ? cur : L[0].id;
  }
  function line(id, lab, sets, seuil, seuilLab) {
    var ds = sets.map(function (s) { return { label: s.l, data: s.d, borderColor: s.c, backgroundColor: s.c + '22', fill: !!s.fill, tension: .3, pointRadius: 2.5, borderWidth: 2.2, yAxisID: s.y || 'y', type: s.type || 'line' }; });
    if (seuil != null) ds.push({ label: seuilLab, data: lab.map(function () { return seuil; }), borderColor: C.crit, borderDash: [5, 4], pointRadius: 0, borderWidth: 1.5, fill: false });
    var sc = { x: { grid: { display: false } }, y: { grace: '8%' } };
    if (sets.some(function (s) { return s.y === 'y2'; })) sc.y2 = { position: 'right', grid: { display: false }, beginAtZero: true };
    mk(id, { type: 'line', data: { labels: lab, datasets: ds }, options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' } }, scales: sc } });
  }
  function renderEngin() {
    var id = $('#selEngin').value, e = R.flotte.find(function (x) { return x.id === id; }), s = R.series[id], a = R.alertes.find(function (x) { return x.engin === id; });
    var lab = s.dates, rest = e.intervalle - e.depuis_entretien;
    $('#enginHead').innerHTML = '<div class="card"><div class="eh"><div><div class="big">' + e.id + ', ' + esc(e.type) + ' Cat ' + e.modele + '</div><div class="muted">N° ' + e.serie + ', ' + esc(e.client) + ', ' + esc(e.lieu) + ' (site ' + esc(e.site) + ')</div></div>' +
      (e.etat === 'Immobilisé atelier' ? '<span class="tag">Immobilisé atelier</span>' : tagG(e.gravite)) + (a ? '<button class="btn-run" style="margin-left:auto" id="goOT">' + ic('wrench') + 'Voir l\'ordre ' + a.ot + '</button>' : '') + '</div>' +
      '<div class="facts">' +
      '<div class="fact"><b>' + fmt(e.heures) + ' h</b><span>compteur moteur</span></div>' +
      '<div class="fact"><b>' + fmt(e.heures_jour, 1) + ' h</b><span>utilisation hier</span></div>' +
      '<div class="fact"><b style="color:' + (rest < 0 ? C.crit : 'inherit') + '">' + (rest < 0 ? 'dépassé de ' + fmt(-rest) + ' h' : fmt(rest) + ' h') + '</b><span>avant entretien ' + fmt(e.intervalle) + ' h</span></div>' +
      '<div class="fact"><b>' + fmt(e.temp, 1) + ' °C</b><span>température moteur</span></div>' +
      '<div class="fact"><b>' + fmt(e.pression) + ' kPa</b><span>pression huile</span></div>' +
      '<div class="fact"><b>' + (e.codes || 'aucun') + '</b><span>codes défaut actifs</span></div></div>' +
      (a ? '<h3>Diagnostic de l\'agent</h3><div class="diag">' + esc(a.diagnostic) + '<br><span class="muted">' + a.cas.map(function (c) { return esc(c.constat); }).join(' ; ') + '</span></div>' : '<h3>Diagnostic de l\'agent</h3><div class="diag">Aucune anomalie sur les 14 derniers jours : rien à planifier.</div>') + '</div>';
    var g = $('#goOT'); if (g) g.addEventListener('click', function () { openOT(a.ot); });
    line('chT', lab, [{ l: 'Température moteur', d: s.temp, c: C.fonce, fill: true }], 104, 'Seuil critique 104 °C');
    line('chP', lab, [{ l: 'Pression huile', d: s.pression, c: C.bleu, fill: true }], 210, 'Minimum 210 kPa');
    line('chC', lab, [{ l: 'Consommation', d: s.conso, c: C.or, fill: true }]);
    line('chH', lab, [{ l: 'Huile hydraulique (°C)', d: s.hydro, c: C.nuit }, { l: 'Heures par jour', d: s.heures, c: C.or, y: 'y2', type: 'bar' }], 90, 'Seuil 90 °C');
  }
  $('#selEngin').addEventListener('change', renderEngin);
  function openEngin(id) { $('#selEngin').value = id; renderEngin(); show('engin'); }

  /* ---------- ordre de travail ---------- */
  function fillOT() {
    var s = $('#selOT'), cur = s.value;
    s.innerHTML = R.alertes.map(function (a) { return '<option value="' + a.ot + '">' + a.ot + ', ' + a.engin + ' ' + a.modele + ', ' + esc(a.titre) + ' (' + a.gravite.toLowerCase() + ')</option>'; }).join('');
    if (cur && R.alertes.some(function (a) { return a.ot === cur; })) s.value = cur;
  }
  function renderOT() {
    var a = R.alertes.find(function (x) { return x.ot === $('#selOT').value; }); if (!a) { $('#otBox').innerHTML = ''; return; }
    var o = a.ordre_de_travail, tot = 0;
    var rows = a.pieces.map(function (p) {
      tot += p.qte * p.prix_unitaire_fcfa;
      var cls = p.statut === 'Disponible sur place' ? 't-ok' : (p.statut === 'À commander' ? 't-bad' : 't-warn');
      return '<tr><td><b>' + p.ref + '</b><br><span class="muted">' + esc(p.designation) + '</span></td><td class="num">' + p.qte + '</td><td class="num">' + p.dispo['Yopougon'] + '</td><td class="num">' + p.dispo['San Pedro'] + '</td><td class="num">' + p.dispo['Bouaké'] + '</td><td><span class="tag ' + cls + '">' + esc(p.statut) + '</span></td></tr>';
    }).join('');
    $('#otBox').innerHTML =
      '<div class="ot-head"><div><div class="n">' + a.ot + '</div><div>' + esc(a.titre) + ', ' + a.engin + ' ' + esc(a.type) + ' Cat ' + a.modele + '</div></div>' + tagG(a.gravite) + '<span class="tag st">' + ic('check') + esc(o.statut) + '</span></div>' +
      '<div class="ot"><div class="card"><h2>' + ic('wrench') + 'Intervention</h2><h3>Diagnostic probable</h3><div class="diag">' + esc(a.diagnostic) + '</div>' +
      '<h3>Ce que la télémétrie montre</h3><ul>' + a.cas.map(function (c) { return '<li>' + tagG(c.gravite) + ' ' + esc(c.constat) + '</li>'; }).join('') + '</ul>' +
      '<h3>Ordre de travail</h3><dl class="kv"><dt>Client</dt><dd>' + esc(a.client) + '</dd><dt>Engin</dt><dd>' + a.engin + ', n° ' + a.serie + ', ' + fmt(a.heures_moteur) + ' h</dd><dt>Lieu</dt><dd>' + esc(a.lieu) + '</dd>' +
      '<dt>Atelier</dt><dd>' + esc(o.atelier) + '</dd><dt>Intervention</dt><dd>' + esc(o.lieu_intervention) + '</dd><dt>Technicien</dt><dd>' + esc(o.technicien) + ', compétence ' + esc(o.competence) + '</dd>' +
      '<dt>Date prévue</dt><dd>' + dfr(o.date_prevue) + '</dd><dt>Durée</dt><dd>' + o.duree_h + ' h</dd><dt>Coût estimé</dt><dd>' + fcfa(o.cout_estime_fcfa) + '</dd></dl></div>' +
      '<div class="col"><div class="card"><h2>' + ic('chat') + 'Message WhatsApp préparé</h2>' + (a.whatsapp ? '<div class="wa-h">Pour : ' + esc(a.destinataire) + '</div><div class="wa">' + esc(a.whatsapp) + '<div class="wa-f">Brouillon, non envoyé</div></div><p class="muted">Part seulement après accord du chef d\'atelier.</p>' : '<p class="muted">Engin du parc de location Neemba : pas de message client. Alerte transmise en interne à ' + esc(a.destinataire) + '.</p>') + '</div>' +
      '<div class="card tblw"><h2>' + ic('box') + 'Pièces et disponibilité par site</h2><table class="tbl"><thead><tr><th>Pièce</th><th>Qté</th><th>Yop.</th><th>S. Pedro</th><th>Bouaké</th><th>Statut</th></tr></thead><tbody>' + rows + '</tbody></table><p class="muted">Valeur des pièces : ' + fcfa(tot) + '</p></div></div></div>';
  }
  $('#selOT').addEventListener('change', renderOT);
  function openOT(ot) { $('#selOT').value = ot; renderOT(); show('ot'); }

  /* ---------- pièces ---------- */
  function renderPieces() {
    var P = R.reappro, tot = 0, urg = 0, fam = {}, st = {};
    P.forEach(function (p) { tot += p.montant_fcfa; if (p.urgence === 'Urgent') urg++; fam[p.famille] = (fam[p.famille] || 0) + p.montant_fcfa; st[p.site] = (st[p.site] || 0) + p.montant_fcfa; });
    var bloq = 0; R.alertes.forEach(function (a) { if (a.pieces.some(function (x) { return x.statut === 'À commander'; })) bloq++; });
    $('#kpisP').innerHTML = kpi('Commande proposée', mfcfa(tot).replace(' M FCFA', ' M'), 'FCFA, à valider avant envoi', 'k-or', 'box') + kpi('Lignes de commande', P.length, urg + ' urgentes', 'k-crit', 'list') +
      kpi('OT en attente de pièces', bloq, 'sur ' + R.alertes.length + ' ordres', '', 'wrench') + kpi('Horizon', '30 j', 'consommation et OT ouverts', '', 'clock') +
      kpi('Références suivies', 34, 'par site, échantillon', '', 'box') + kpi('Sites', 3, 'transferts proposés avant achat', 'k-ok', 'site');
    var fk = Object.keys(fam).sort(function (a, b) { return fam[b] - fam[a]; });
    mk('chFam', { type: 'bar', data: { labels: fk, datasets: [{ label: 'FCFA', data: fk.map(function (k) { return fam[k]; }), backgroundColor: C.fonce, borderRadius: 4 }] }, options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return fcfa(c.raw); } } } }, scales: { x: { ticks: { callback: function (v) { return fmt(v / 1e6, 0) + ' M'; } } } } } });
    var sk = Object.keys(SITES);
    mk('chPSite', { type: 'doughnut', data: { labels: sk, datasets: [{ data: sk.map(function (k) { return st[k] || 0; }), backgroundColor: [C.fonce, C.or, C.bleu], borderColor: '#fff', borderWidth: 2 }] }, options: { cutout: '60%', plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: function (c) { return c.label + ' : ' + fcfa(c.raw); } } } } } });
    renderPTable();
  }
  function renderPTable() {
    var s = $('#pSite').value, u = $('#pUrg').value;
    var P = R.reappro.filter(function (p) { return (!s || p.site === s) && (!u || p.urgence === u); });
    $('#pCount').textContent = P.length + ' ligne' + (P.length > 1 ? 's' : '') + ', ' + fcfa(P.reduce(function (t, p) { return t + p.montant_fcfa; }, 0));
    $('#tblP').innerHTML = '<thead><tr><th>Pièce</th><th>Site</th><th class="num">Stock</th><th class="num">Réservé OT</th><th class="num">Besoin 30 j</th><th class="num">Couverture</th><th class="num">Délai appro</th><th class="num">À commander</th><th class="num">Montant</th><th>Urgence</th></tr></thead><tbody>' +
      P.map(function (p) { return '<tr><td><b>' + p.ref + '</b><br><span class="muted">' + esc(p.designation) + '</span></td><td>' + esc(p.site) + '</td><td class="num">' + p.stock + '</td><td class="num">' + p.reserve_ot + '</td><td class="num">' + p.besoin_30j + '</td><td class="num">' + fmt(p.couverture_j, 0) + ' j</td><td class="num">' + p.delai_appro_j + ' j</td><td class="num"><b>' + p.qte_a_commander + '</b></td><td class="num">' + fcfa(p.montant_fcfa) + '</td><td><span class="tag ' + (p.urgence === 'Urgent' ? 't-bad' : 't-warn') + '">' + esc(p.urgence) + '</span></td></tr>'; }).join('') + '</tbody>';
  }
  $('#pSite').addEventListener('change', renderPTable); $('#pUrg').addEventListener('change', renderPTable);

  /* ---------- atelier et SAV ---------- */
  function renderAtelier() {
    var D = R.dossiers, S = R.sav, bl = D.filter(function (d) { return d.blocage; }).length;
    var sr = S.filter(function (x) { return !x.premiere_reponse_le; }).length, hd = S.filter(function (x) { return x.hors_delai; }).length;
    var enc = D.filter(function (d) { return d.etape !== 'Facture'; });
    $('#kpisA').innerHTML = kpi('Dossiers ouverts', enc.length, 'sur ' + D.length + ' suivis ce mois', '', 'clip') + kpi('Dossiers bloqués', bl, 'relance proposée par l\'agent', 'k-crit', 'alert') +
      kpi('Immobilisation moyenne', fmt(enc.reduce(function (t, d) { return t + d.immobilisation_j; }, 0) / Math.max(1, enc.length), 1) + ' j', 'dossiers en cours', 'k-or', 'clock') +
      kpi('Demandes SAV', S.length, 'WhatsApp, téléphone, e-mail', '', 'chat') + kpi('Sans réponse', sr, 'à traiter en priorité', 'k-crit', 'chat') + kpi('Hors délai 4 h', hd, 'première réponse', 'k-or', 'clock');
    mk('chEtapes', { type: 'bar', data: { labels: R.etapes, datasets: [
      { label: 'Bloqués', data: R.etapes.map(function (e) { return D.filter(function (d) { return d.etape === e && d.blocage; }).length; }), backgroundColor: C.crit, stack: 'e', borderRadius: 3 },
      { label: 'En cours', data: R.etapes.map(function (e) { return D.filter(function (d) { return d.etape === e && !d.blocage; }).length; }), backgroundColor: C.nuit, stack: 'e', borderRadius: 3 }] },
      options: { plugins: { legend: { position: 'bottom' } }, scales: { x: { stacked: true, grid: { display: false }, ticks: { font: { size: 10 } } }, y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } } } } });
    var SS = S.filter(function (x) { return x.delai_reponse_h != null; });
    mk('chSav', { type: 'bar', data: { labels: SS.map(function (x) { return x.demande.slice(-3); }), datasets: [{ label: 'Délai (h)', data: SS.map(function (x) { return x.delai_reponse_h; }), backgroundColor: SS.map(function (x) { return x.hors_delai ? C.crit : C.or; }), borderRadius: 3 }, { type: 'line', label: 'Objectif 4 h', data: SS.map(function () { return 4; }), borderColor: C.fonce, borderDash: [5, 4], pointRadius: 0, borderWidth: 1.5 }] },
      options: { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { title: function (c) { var x = SS[c[0].dataIndex]; return x.demande + ', ' + x.client; } } } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true } } } });
    $('#dossiers').innerHTML = '<div class="dos">' + D.slice().sort(function (a, b) { return (b.blocage ? 1 : 0) - (a.blocage ? 1 : 0); }).map(function (d) {
      var pos = R.etapes.indexOf(d.etape);
      return '<div class="do ' + (d.blocage ? 'blk' : '') + '"><div class="al-h"><b>' + d.dossier + '</b>' + (d.blocage ? '<span class="tag t-bad">' + esc(d.blocage) + '</span>' : (d.etape === 'Facture' ? '<span class="tag t-ok">Facturé</span>' : '<span class="tag">' + esc(d.etape) + '</span>')) + '</div>' +
        '<div class="al-m">' + d.engin + ' ' + esc(d.type) + ' ' + d.modele + ', ' + esc(d.client) + ', ' + esc(d.site) + '</div><div class="al-c">' + esc(d.panne) + '</div>' +
        '<div class="steps">' + R.etapes.map(function (e, i) { return '<i class="' + (i < pos ? 'done' : (i === pos ? (d.blocage ? 'blk' : 'cur') : '')) + '" title="' + esc(e) + '"></i>'; }).join('') + '</div>' +
        '<div class="al-m" style="margin-top:6px">Étape : ' + esc(d.etape) + (d.immobilisation_j != null ? ', immobilisé depuis ' + d.immobilisation_j + ' j' : ', engin restitué') + (d.montant_devis_fcfa ? ', devis ' + fcfa(d.montant_devis_fcfa) : '') + '</div></div>';
    }).join('') + '</div>';
    $('#tblSav').innerHTML = '<thead><tr><th>Demande</th><th>Client</th><th>Engin</th><th>Motif</th><th>Canal</th><th>Reçue</th><th class="num">1re réponse</th><th>Statut</th></tr></thead><tbody>' +
      S.slice().sort(function (a, b) { return (a.premiere_reponse_le ? 1 : 0) - (b.premiere_reponse_le ? 1 : 0) || (b.hors_delai ? 1 : 0) - (a.hors_delai ? 1 : 0); }).map(function (x) {
        var stt = !x.premiere_reponse_le ? '<span class="tag t-bad">Sans réponse</span>' : (x.hors_delai ? '<span class="tag t-warn">Hors délai</span>' : '<span class="tag t-ok">Dans le délai</span>');
        return '<tr><td><b>' + x.demande + '</b></td><td>' + esc(x.client) + '</td><td>' + x.engin + ' ' + x.modele + '<br><span class="muted">' + esc(x.lieu) + '</span></td><td>' + esc(x.motif) + '</td><td>' + esc(x.canal) + '</td><td>' + dtfr(x.recue_le) + '</td><td class="num">' + (x.delai_reponse_h != null ? fmt(x.delai_reponse_h, 1) + ' h' : '') + '</td><td>' + stt + '</td></tr>';
      }).join('') + '</tbody>';
  }

  /* ---------- journal ---------- */
  function jline(j) { return '<div class="ln"><span class="h">' + esc(j.heure) + '</span><span class="e">' + esc(j.etape) + '</span><span class="' + (j.etape === 'Fin' ? 'ok' : '') + '">' + esc(j.texte) + '</span></div>'; }
  function renderJournal() {
    $('#jMeta').textContent = 'Relevé du ' + dfr(R.releve) + ', exécuté le ' + dtfr(R.execute_le.replace(' ', 'T')) + ' (heure d\'Abidjan), ' + R.duree_ms + ' ms';
    $('#term').innerHTML = R.journal.map(jline).join('');
    $('#tblRuns').innerHTML = '<thead><tr><th>Relevé</th><th>Exécuté le</th><th class="num">Alertes</th><th class="num">Critiques</th><th></th></tr></thead><tbody>' +
      runs.slice().reverse().map(function (r) { return '<tr><td><b>' + dfr(r.releve) + '</b></td><td>' + dtfr(r.execute_le.replace(' ', 'T')) + '</td><td class="num">' + r.alertes + '</td><td class="num">' + r.critiques + '</td><td><button class="seg-b" data-r="' + r.releve + '" style="border:1px solid #e3e7ec;background:#fff;border-radius:8px;padding:4px 10px;cursor:pointer">Ouvrir</button></td></tr>'; }).join('') + '</tbody>';
    $$('#tblRuns button').forEach(function (b) { b.addEventListener('click', function () { $('#selReleve').value = b.dataset.r; load(b.dataset.r); }); });
  }

  /* ---------- rejouer l'exécution ---------- */
  var modal = document.createElement('div'); modal.className = 'modal';
  modal.innerHTML = '<div class="modal-b"><button class="closeb" type="button">Fermer</button><h2>' + '<svg class="ic"><use href="#i-cpu"/></svg>' + '<span id="mTitle">Agent atelier</span></h2><p class="muted" id="mSub"></p><div class="term" id="mTerm"></div><div class="res" id="mRes"></div><div id="mAct" style="margin-top:12px;display:none"><button class="btn-run" id="mGo" type="button">' + ic('alert') + 'Voir la file d\'alertes</button></div></div>';
  document.body.appendChild(modal);
  modal.querySelector('.closeb').addEventListener('click', function () { modal.classList.remove('on'); });
  modal.addEventListener('click', function (e) { if (e.target === modal) modal.classList.remove('on'); });
  $('#mGo').addEventListener('click', function () { modal.classList.remove('on'); show('alertes'); });
  $('#btnRun').addEventListener('click', function () {
    var d = $('#selReleve').value, btn = this; btn.disabled = true;
    getJSON('data/run_' + d.replace(/-/g, '') + '.json').then(function (run) {
      $('#mTitle').textContent = 'Exécution sur le relevé du ' + dfr(run.releve);
      $('#mSub').textContent = 'Journal réel de l\'agent, enregistré le ' + dtfr(run.execute_le.replace(' ', 'T')) + ' (fichier ' + run.fichier_releve + ', ' + run.duree_ms + ' ms de calcul).';
      $('#mTerm').innerHTML = ''; $('#mRes').innerHTML = ''; $('#mAct').style.display = 'none';
      modal.classList.add('on');
      var i = 0;
      (function step() {
        if (i < run.journal.length) {
          $('#mTerm').insertAdjacentHTML('beforeend', jline(run.journal[i])); $('#mTerm').scrollTop = 1e6;
          i++; setTimeout(step, run.journal[i - 1].etape === 'Décision' ? 160 : 420); return;
        }
        var k = run.kpi;
        $('#mRes').innerHTML = kpi('Alertes', k.alertes, k.critiques + ' critiques', 'k-crit', 'alert') + kpi('Ordres prêts', run.alertes.length, fcfa(k.cout_ot_fcfa), '', 'wrench') + kpi('Messages préparés', run.alertes.filter(function (a) { return a.whatsapp; }).length, 'non envoyés', 'k-or', 'chat') + kpi('Pièces', mfcfa(k.reappro_fcfa).replace(' M FCFA', ' M'), 'FCFA à valider', 'k-or', 'box');
        $('#mAct').style.display = 'block'; btn.disabled = false;
        R = run; renderAll();
      })();
    }).catch(function () { btn.disabled = false; alert('Ce relevé n\'a pas encore été traité par l\'agent.'); });
  });

  /* ---------- chargement ---------- */
  function renderAll() { renderKpis(); renderMap(); renderFleetCharts(); fillTypes(); renderAlertes(); fillEngins(); renderEngin(); fillOT(); renderOT(); renderPieces(); renderAtelier(); renderJournal(); }
  function load(d) { return getJSON('data/run_' + d.replace(/-/g, '') + '.json').then(function (r) { R = r; renderAll(); }); }
  $('#selReleve').addEventListener('change', function () { load(this.value); });
  Promise.all([getJSON('data/runs.json'), getJSON('data/civ.geo.json').catch(function () { return null; })]).then(function (x) {
    runs = x[0]; geo = x[1];
    $('#selReleve').innerHTML = runs.slice().reverse().map(function (r, i) { return '<option value="' + r.releve + '">' + dfr(r.releve) + (i === 0 ? ' (dernier)' : '') + '</option>'; }).join('');
    return load(runs[runs.length - 1].releve);
  });
})();
