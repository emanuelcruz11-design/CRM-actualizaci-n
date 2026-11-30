(async function () {
  const D = await fetch('data/crm.json', { cache: 'no-cache' }).then(r => r.json());
  const $ = s => document.querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt1 = n => n.toLocaleString('es-CR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const pct = n => fmt1(n) + ' %';
  const C = { ok: '#1f7a4d', pend: '#e0782f', track: '#edf1f5' };
  const badge = e => {
    const k = /^Está$/i.test(e) ? 'b-ok' : /No aplica/i.test(e) ? 'b-na' : 'b-pend';
    const label = /No está/i.test(e) ? 'Pendiente' : e;
    return `<span class="badge ${k}">${esc(label)}</span>`;
  };
  const legendHTML = (dot) => `<span class="k"><span class="${dot ? 'dot' : 'sw'} ok"></span>Está en el CRM</span><span class="k"><span class="${dot ? 'dot' : 'sw'} pend"></span>Pendiente</span>`;

  // ---------- Tooltip ----------
  const tip = $('#tip');
  document.addEventListener('mousemove', e => {
    const t = e.target.closest && e.target.closest('[data-tip]');
    if (!t) { tip.hidden = true; return; }
    tip.innerHTML = t.getAttribute('data-tip');
    tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let x = e.clientX + 14, y = e.clientY + 14;
    if (x + w > innerWidth - 8) x = e.clientX - w - 14;
    if (y + h > innerHeight - 8) y = e.clientY - h - 14;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  });

  // ---------- Datos base ----------
  $('#empresas').textContent = D.empresas;
  $('#corte').textContent = D.corte;
  const L = D.lista;
  const isOk = x => x.estado === 'Está';
  const esta = L.filter(isOk).length;
  const pend = L.length - esta;
  const comp = L.filter(x => x.areas.length > 1);
  const avance = esta / L.length * 100;
  const R = D.reporte;

  // ---------- Donut principal ----------
  function donut(el, parts, center, size = 260, thick = 38, onClick) {
    const r = size / 2 - 4, ri = r - thick, cx = size / 2, cy = size / 2;
    const total = parts.reduce((a, p) => a + p.v, 0);
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', parts.map(p => `${p.label}: ${p.v}`).join(', '));
    const gap = parts.length > 1 ? 0.012 : 0; // separador fino entre segmentos
    let a0 = -Math.PI / 2;
    const pt = (a, rr) => [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
    parts.forEach(p => {
      if (!p.v) return;
      const a1 = a0 + (p.v / total) * Math.PI * 2;
      const s = a0 + gap, e = a1 - gap, big = e - s > Math.PI ? 1 : 0;
      const [x1, y1] = pt(s, r), [x2, y2] = pt(e, r), [x3, y3] = pt(e, ri), [x4, y4] = pt(s, ri);
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', `M${x1},${y1} A${r},${r} 0 ${big} 1 ${x2},${y2} L${x3},${y3} A${ri},${ri} 0 ${big} 0 ${x4},${y4} Z`);
      path.setAttribute('fill', p.color);
      if (onClick) { path.classList.add('seg'); path.addEventListener('click', () => onClick(p)); }
      path.setAttribute('data-tip', `<b>${esc(p.label)}</b><br>${p.v} de ${total} · ${pct(p.v / total * 100)}`);
      svg.appendChild(path);
      a0 = a1;
    });
    if (center) svg.insertAdjacentHTML('beforeend',
      `<text x="${cx}" y="${cy - 2}" text-anchor="middle" pointer-events="none" font-size="${size / 6.2}" font-weight="700" fill="#17324d">${center[0]}</text>` +
      (center[1] ? `<text x="${cx}" y="${cy + size / 9}" text-anchor="middle" pointer-events="none" font-size="${size / 19}" fill="#5f6b7a">${center[1]}</text>` : ''));
    el.innerHTML = ''; el.appendChild(svg);
  }
  $('#hero-sub').textContent = `${L.length} requerimientos únicos: ${L.length - 4} campos y 4 funcionalidades.`;
  donut($('#donut'), [
    { label: 'Está en el CRM', v: esta, color: C.ok, estado: 'Está' },
    { label: 'Pendiente', v: pend, color: C.pend, estado: 'Pendiente' }
  ], [pct(avance), 'avance real'], 260, 38, p => setFilter({ estado: p.estado }));
  $('#donut-legend').innerHTML = `<span class="k"><span class="sw ok"></span>Está en el CRM · <b>${esta}</b></span><span class="k"><span class="sw pend"></span>Pendiente · <b>${pend}</b></span>`;
  $('#donut-legend').style.justifyContent = 'center';

  // ---------- KPIs ----------
  $('#kpis').innerHTML = [
    ['', L.length, 'Requerimientos únicos'],
    ['ok', esta, 'Ya están en el CRM'],
    ['pend', pend, 'Pendientes'],
    ['', comp.length, 'Datos compartidos entre áreas'],
  ].map(([c, v, l]) => `<div class="kpi ${c}"><div class="v">${v}</div><div class="l">${l}</div></div>`).join('');

  $('#callout-text').innerHTML = `El reporte cuenta cada campo una vez por área: ${R.conFuncionalidades.requerimientos} requerimientos y ${pct(R.conFuncionalidades.avance)} de avance. Varios datos que ya existen se repiten entre áreas (nombre del fideicomiso, entidad bancaria, contactos de cada parte) y sumaban varias veces. Contando cada dato una sola vez quedan <b>${L.length} requerimientos y ${pct(avance)}</b>.`;

  // ---------- Barras horizontales apiladas ----------
  function hbar(el, rows, onClick) {
    const W = 580, lw = 215, vw = 52, rowH = 30, bh = 16, top = 4;
    const max = Math.max(...rows.map(r => r.ok + r.pend));
    const sc = (W - lw - vw - 8) / max;
    const H = top + rows.length * rowH;
    let s = `<svg class="hb" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Gráfico de barras">`;
    rows.forEach((r, i) => {
      const y = top + i * rowH, by = y + (rowH - bh) / 2, wOk = r.ok * sc, wP = r.pend * sc, tot = r.ok + r.pend;
      const tipTxt = `<b>${esc(r.label)}</b><br>Está: ${r.ok} · Pendiente: ${r.pend}<br>${pct(r.ok / tot * 100)} listo`;
      s += `<g class="row" data-i="${i}" data-tip="${esc(tipTxt)}"><rect class="hit" x="0" y="${y}" width="${W}" height="${rowH}" fill="transparent" rx="4"/>`;
      s += `<text class="lbl" x="${lw - 10}" y="${y + rowH / 2 + 4.5}" text-anchor="end">${esc(r.label)}</text>`;
      if (r.ok) s += `<rect x="${lw}" y="${by}" width="${Math.max(wOk - (r.pend ? 1 : 0), 2)}" height="${bh}" rx="3" fill="${C.ok}" data-e="Está"/>`;
      if (r.pend) s += `<rect x="${lw + wOk + (r.ok ? 1 : 0)}" y="${by}" width="${Math.max(wP - (r.ok ? 1 : 0), 2)}" height="${bh}" rx="3" fill="${C.pend}" data-e="Pendiente"/>`;
      s += `<text class="val" x="${lw + (wOk + wP) + 8}" y="${y + rowH / 2 + 4}">${r.ok}/${tot}</text></g>`;
    });
    el.innerHTML = s + '</svg>';
    el.querySelectorAll('.row').forEach(g => g.addEventListener('click', ev => {
      const r = rows[+g.dataset.i]; const e = ev.target.getAttribute('data-e');
      onClick(r, e || '');
    }));
  }
  const grupos = [...new Set(L.map(x => x.grupo))];
  const rowsG = grupos.map(g => ({ label: g, ok: L.filter(x => x.grupo === g && isOk(x)).length, pend: L.filter(x => x.grupo === g && !isOk(x)).length }))
    .sort((a, b) => b.pend - a.pend || (b.ok + b.pend) - (a.ok + a.pend));
  $('#legend-grupo').innerHTML = legendHTML();
  hbar($('#chart-grupo'), rowsG, (r, e) => setFilter({ grupo: r.label, estado: e }));

  const areasL = [...new Set(L.flatMap(x => x.areas))];
  const rowsA = areasL.map(a => ({ label: a, ok: L.filter(x => x.areas.includes(a) && isOk(x)).length, pend: L.filter(x => x.areas.includes(a) && !isOk(x)).length }))
    .sort((a, b) => (b.ok + b.pend) - (a.ok + a.pend));
  $('#legend-area').innerHTML = legendHTML();
  hbar($('#chart-area'), rowsA, (r, e) => setFilter({ area: r.label, estado: e }));

  $('#bars-reporte').innerHTML = D.areas.map(a =>
    `<div class="bar-row" data-tip="<b>${esc(a.nombre)}</b><br>${a.esta} de ${a.requeridos} campos en el CRM"><span>${esc(a.nombre)}</span><div class="bar"><span style="width:${a.avance}%"></span></div><span class="pct">${pct(a.avance)}</span></div>`).join('');

  // ---------- Mapa de datos compartidos ----------
  (function mapa() {
    const areaOrder = ['Archivo', 'RTBF', 'Cumplimiento', 'Fincas', 'Facturación', 'Administración'];
    const rows = [...comp].sort((a, b) => b.areas.length - a.areas.length || (isOk(a) ? 0 : 1) - (isOk(b) ? 0 : 1));
    $('#mapa-sub').textContent = `${rows.length} datos que usan dos o más áreas. Cada punto es un área que necesita el dato; el color dice si ya está en el CRM.`;
    $('#legend-mapa').innerHTML = legendHTML(true);
    const lw = 380, cw = 96, rowH = 30, head = 34, W = lw + cw * areaOrder.length + 10, H = head + rows.length * rowH + 6;
    let s = `<svg class="mapa" viewBox="0 0 ${W} ${H}" width="${W}" style="max-width:100%;height:auto;min-width:${Math.round(W * 0.75)}px" role="img" aria-label="Mapa de datos compartidos">`;
    areaOrder.forEach((a, j) => { s += `<text class="cl" x="${lw + j * cw + cw / 2}" y="20" text-anchor="middle">${a}</text>`; });
    rows.forEach((r, i) => {
      const y = head + i * rowH, cy = y + rowH / 2;
      s += `<g class="row"><rect class="band" x="0" y="${y}" width="${W}" height="${rowH}" fill="transparent"/>`;
      s += `<text class="rl" x="${lw - 14}" y="${cy + 4.5}" text-anchor="end">${esc(r.campo.length > 54 ? r.campo.slice(0, 52) + '…' : r.campo)}</text>`;
      s += `<line class="grid" x1="${lw}" x2="${W - 10}" y1="${cy}" y2="${cy}"/>`;
      areaOrder.forEach((a, j) => {
        const cx = lw + j * cw + cw / 2;
        if (r.areas.includes(a)) {
          const t = `<b>${esc(r.campo)}</b><br>${a} · ${isOk(r) ? 'Está en el CRM' : 'Pendiente'}${r.obs ? '<br>' + esc(r.obs) : ''}`;
          s += `<circle class="cell" cx="${cx}" cy="${cy}" r="9" fill="${isOk(r) ? C.ok : C.pend}" stroke="#fff" stroke-width="2" data-tip="${esc(t)}"/>`;
        } else s += `<circle cx="${cx}" cy="${cy}" r="3" fill="#d5dde6"/>`;
      });
      s += '</g>';
    });
    $('#chart-mapa').innerHTML = s + '</svg>';
  })();

  // ---------- Detalle por área ----------
  const tabs = $('#area-tabs');
  function ring(p) {
    const r = 34, c = 2 * Math.PI * r;
    return `<svg class="ring" viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="${r}" fill="none" stroke="${C.track}" stroke-width="9"/>
      <circle cx="42" cy="42" r="${r}" fill="none" stroke="${C.ok}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${c * p / 100} ${c}" transform="rotate(-90 42 42)"/>
      <text x="42" y="47" text-anchor="middle" font-size="16" font-weight="700" fill="#17324d">${Math.round(p)}%</text></svg>`;
  }
  // ---------- Carrusel de fotos por área ----------
  const fotosDe = a => a.fotos || (a.foto ? [a.foto] : []);
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let carTimer = null;
  function carrusel(fs) {
    const many = fs.length > 1;
    return `<figure class="area-photo car" aria-roledescription="carrusel">` +
      fs.map((f, k) => `<img src="${esc(f.src)}" alt="${esc(f.alt)}" class="${k === 0 ? 'on' : ''}"${f.pos ? ` style="object-position:${esc(f.pos)}"` : ''} ${k ? 'loading="lazy"' : ''}>`).join('') +
      (many ? `<button type="button" class="car-btn prev" aria-label="Foto anterior">‹</button><button type="button" class="car-btn next" aria-label="Foto siguiente">›</button>
        <div class="car-dots">${fs.map((f, k) => `<button type="button" class="${k === 0 ? 'on' : ''}" data-k="${k}" aria-label="Foto ${k + 1} de ${fs.length}"></button>`).join('')}</div>` : '') +
      `</figure>`;
  }
  function startCarrusel() {
    clearInterval(carTimer);
    const fig = document.querySelector('#area-body .car');
    if (!fig) return;
    const imgs = [...fig.querySelectorAll('img')], dots = [...fig.querySelectorAll('.car-dots button')];
    if (imgs.length < 2) return;
    let k = 0, paused = false;
    const go = n => { k = (n + imgs.length) % imgs.length; imgs.forEach((im, j) => im.classList.toggle('on', j === k)); dots.forEach((d, j) => d.classList.toggle('on', j === k)); };
    fig.querySelector('.prev').addEventListener('click', () => go(k - 1));
    fig.querySelector('.next').addEventListener('click', () => go(k + 1));
    dots.forEach(d => d.addEventListener('click', () => go(+d.dataset.k)));
    fig.addEventListener('mouseenter', () => paused = true);
    fig.addEventListener('mouseleave', () => paused = false);
    if (!reduceMotion) carTimer = setInterval(() => { if (!paused && !document.hidden) go(k + 1); }, 4500);
  }
  function showArea(i) {
    [...tabs.children].forEach((b, j) => b.setAttribute('aria-selected', i === j));
    const a = D.areas[i];
    let h = `<div class="area-head">${ring(a.avance)}
      <div><div style="font-size:20px;font-weight:700;color:#17324d">${pct(a.avance)} de avance</div>
      <strong>${a.esta}</strong> en el CRM · <strong>${a.noesta}</strong> pendientes · <strong>${a.noaplica}</strong> no aplican <span class="muted">(${a.requeridos} requeridos)</span></div></div>${fotosDe(a).length ? '<div class="area-wrap">' : ''}<div class="groups${fotosDe(a).length ? ' one' : ''}">`;
    a.grupos.forEach(g => {
      h += `<div class="card"><h3 class="card-title" style="margin-bottom:10px">${esc(g.nombre)}</h3><table class="t compact"><tbody>${g.campos.map(c => `<tr><td>${esc(c.campo)}</td><td class="n">${badge(c.estado)}</td></tr>`).join('')}</tbody></table></div>`;
    });
    if (a.funcionalidades) h += `<div class="card"><h3 class="card-title" style="margin-bottom:10px">Funcionalidades pendientes</h3><table class="t compact"><tbody>${a.funcionalidades.map(f => `<tr><td>${esc(f)}</td><td class="n">${badge('Pendiente')}</td></tr>`).join('')}</tbody></table></div>`;
    if (a.reglas) h += `<div class="card"><h3 class="card-title" style="margin-bottom:10px">Reglas de actualización</h3><table class="t compact"><tbody>${a.reglas.map(r => `<tr><td>${esc(r.clasificacion)}</td><td class="n">${esc(r.periodicidad)}</td></tr>`).join('')}</tbody></table></div>`;
    h += '</div>';
    if (fotosDe(a).length) h += carrusel(fotosDe(a)) + '</div>';
    if (a.nota) h += `<p class="note">${esc(a.nota)}</p>`;
    $('#area-body').innerHTML = h;
    startCarrusel();
  }
  tabs.innerHTML = D.areas.map((a, i) => `<button role="tab" data-i="${i}">${esc(a.nombre)}</button>`).join('');
  tabs.addEventListener('click', e => { if (e.target.dataset.i) showArea(+e.target.dataset.i); });
  showArea(0);

  // ---------- Lista definitiva ----------
  const areasSorted = [...areasL].sort((a, b) => a.localeCompare(b, 'es'));
  $('#f-grupo').insertAdjacentHTML('beforeend', grupos.map(g => `<option>${esc(g)}</option>`).join(''));
  $('#f-area').insertAdjacentHTML('beforeend', areasSorted.map(g => `<option>${esc(g)}</option>`).join(''));
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  function renderLista() {
    const q = norm($('#f-q').value), e = $('#f-estado').value, g = $('#f-grupo').value, a = $('#f-area').value, c = $('#f-comp').checked;
    const rows = L.filter(x => (!q || norm(x.campo + ' ' + x.obs + ' ' + x.grupo).includes(q)) && (!e || x.estado === e) && (!g || x.grupo === g) && (!a || x.areas.includes(a)) && (!c || x.areas.length > 1));
    $('#f-count').textContent = `${rows.length} de ${L.length} requerimientos · ${rows.filter(isOk).length} en el CRM · ${rows.filter(x => !isOk(x)).length} pendientes`;
    $('#tabla-lista').innerHTML = `<thead><tr><th>Grupo</th><th>Campo</th><th>Estado</th><th>Áreas que lo usan</th><th>Observaciones</th></tr></thead><tbody>` +
      rows.map(x => `<tr><td>${esc(x.grupo)}</td><td>${esc(x.campo)}</td><td>${badge(x.estado)}</td><td>${x.areas.map(z => `<span class="chip">${esc(z)}</span>`).join('')}</td><td class="obs">${esc(x.obs)}</td></tr>`).join('') + '</tbody>';
  }
  function setFilter({ estado = '', grupo = '', area = '', comp: cc = false }) {
    $('#f-q').value = ''; $('#f-estado').value = estado; $('#f-grupo').value = grupo; $('#f-area').value = area; $('#f-comp').checked = cc;
    renderLista();
    $('#lista').scrollIntoView({ behavior: 'smooth' });
  }
  ['#f-q', '#f-estado', '#f-grupo', '#f-area', '#f-comp'].forEach(s => $(s).addEventListener('input', renderLista));
  $('#f-clear').addEventListener('click', () => { $('#f-q').value = ''; $('#f-estado').value = ''; $('#f-grupo').value = ''; $('#f-area').value = ''; $('#f-comp').checked = false; renderLista(); });
  renderLista();
  $('#tabla-na').innerHTML = `<thead><tr><th>Campo</th><th>Áreas</th></tr></thead><tbody>${D.noAplica.map(x => `<tr><td>${esc(x.campo)}</td><td>${esc(x.areas)}</td></tr>`).join('')}</tbody>`;

  // ---------- Prioridades, decisiones, glosario ----------
  $('#conclusion').innerHTML = D.conclusion.map(p => `<p>${esc(p)}</p>`).join('');
  $('#cards-conf').innerHTML = D.confirmar.map(c => `<div class="card ok-card"><h4>${esc(c.tema)}</h4><p>${esc(c.detalle)}</p></div>`).join('');
  $('#tasks').innerHTML = (D.tareas || []).map(t => `<li><span>${esc(t)}</span></li>`).join('');
  $('#gloss').innerHTML = (D.glosario || []).map(g => `<div><dt>${esc(g.termino)}</dt><dd>${esc(g.def)}</dd></div>`).join('');

  // ---------- Navegación activa ----------
  const links = [...document.querySelectorAll('.tabs a')];
  const obs = new IntersectionObserver(es => es.forEach(en => {
    if (en.isIntersecting) links.forEach(l => l.classList.toggle('on', l.getAttribute('href') === '#' + en.target.id));
  }), { rootMargin: '-35% 0px -60% 0px' });
  document.querySelectorAll('main section').forEach(s => obs.observe(s));
})();
