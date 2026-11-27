(async function () {
  const D = await fetch('data/crm.json').then(r => r.json());
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pct = n => n.toLocaleString('es-CR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' %';
  const badge = e => {
    const k = /^Está$/i.test(e) ? 'b-ok' : /No aplica/i.test(e) ? 'b-na' : 'b-pend';
    const label = /No está/i.test(e) ? 'Pendiente' : e;
    return `<span class="badge ${k}">${esc(label)}</span>`;
  };

  // Encabezado
  $('#titulo').textContent = D.titulo.replace('Reporte de v', 'V');
  $('#empresas').textContent = D.empresas;
  $('#corte').textContent = D.corte;

  // KPIs (lista definitiva)
  const L = D.lista;
  const esta = L.filter(x => x.estado === 'Está').length;
  const pend = L.length - esta;
  const comp = L.filter(x => x.areas.length > 1).length;
  const avance = esta / L.length * 100;
  $('#k-unicos').textContent = L.length;
  $('#kpis').innerHTML = [
    ['', L.length, 'Requerimientos únicos'],
    ['ok', esta, 'Ya están en el CRM'],
    ['pend', pend, 'Pendientes de desarrollar'],
    ['', pct(avance), 'Avance real (sin duplicados)'],
    ['', comp, 'Datos compartidos entre áreas'],
  ].map(([c, v, l]) => `<div class="kpi ${c}"><div class="v">${v}</div><div class="l">${l}</div></div>`).join('');

  // Barras por área
  const T = D.reporte.total;
  $('#bars').innerHTML = D.areas.map(a =>
    `<div class="bar-row"><span>${esc(a.nombre)}</span><div class="bar"><span style="width:${a.avance}%"></span></div><span class="pct">${pct(a.avance)}</span></div>`
  ).join('') + `<div class="bar-row total"><span>Total reporte</span><div class="bar"><span style="width:${T.avance}%"></span></div><span class="pct">${pct(T.avance)}</span></div>`;

  // Comparación
  $('#compare').innerHTML = `<thead><tr><th></th><th class="n">Reporte por área</th><th class="n">Lista definitiva</th></tr></thead><tbody>
    <tr><td>Requerimientos</td><td class="n">${D.reporte.conFuncionalidades.requerimientos}</td><td class="n">${L.length}</td></tr>
    <tr><td>En el CRM</td><td class="n">${T.esta}</td><td class="n">${esta}</td></tr>
    <tr><td>Pendientes</td><td class="n">${D.reporte.conFuncionalidades.requerimientos - T.esta}</td><td class="n">${pend}</td></tr>
    <tr><td>Avance</td><td class="n">${pct(D.reporte.conFuncionalidades.avance)}</td><td class="n"><strong>${pct(avance)}</strong></td></tr>
    <tr><td>No aplican</td><td class="n">${T.noaplica}</td><td class="n">${D.noAplica.length}</td></tr></tbody>`;

  // Detalle por área
  const tabs = $('#area-tabs');
  function showArea(i) {
    [...tabs.children].forEach((b, j) => b.setAttribute('aria-selected', i === j));
    const a = D.areas[i];
    let h = `<div class="area-head"><div class="big">${pct(a.avance)}</div>
      <div><strong>${a.esta}</strong> en el CRM · <strong>${a.noesta}</strong> pendientes · <strong>${a.noaplica}</strong> no aplican<br><span class="muted">${a.requeridos} campos requeridos</span></div></div><div class="groups">`;
    a.grupos.forEach(g => {
      h += `<div class="card"><h3>${esc(g.nombre)}</h3><table class="t compact"><tbody>${g.campos.map(c => `<tr><td>${esc(c.campo)}</td><td class="n">${badge(c.estado)}</td></tr>`).join('')}</tbody></table></div>`;
    });
    if (a.funcionalidades) h += `<div class="card"><h3>Funcionalidades pendientes</h3><table class="t compact"><tbody>${a.funcionalidades.map(f => `<tr><td>${esc(f)}</td><td class="n">${badge('Pendiente')}</td></tr>`).join('')}</tbody></table></div>`;
    if (a.reglas) h += `<div class="card"><h3>Reglas de actualización</h3><table class="t compact"><tbody>${a.reglas.map(r => `<tr><td>${esc(r.clasificacion)}</td><td class="n">${esc(r.periodicidad)}</td></tr>`).join('')}</tbody></table></div>`;
    h += '</div>';
    if (a.nota) h += `<p class="note">${esc(a.nota)}</p>`;
    $('#area-body').innerHTML = h;
  }
  tabs.innerHTML = D.areas.map((a, i) => `<button role="tab" data-i="${i}">${esc(a.nombre)}</button>`).join('');
  tabs.addEventListener('click', e => { if (e.target.dataset.i) showArea(+e.target.dataset.i); });
  showArea(0);

  // Lista definitiva con filtros
  const grupos = [...new Set(L.map(x => x.grupo))];
  const areas = [...new Set(L.flatMap(x => x.areas))].sort((a, b) => a.localeCompare(b, 'es'));
  $('#f-grupo').insertAdjacentHTML('beforeend', grupos.map(g => `<option>${esc(g)}</option>`).join(''));
  $('#f-area').insertAdjacentHTML('beforeend', areas.map(g => `<option>${esc(g)}</option>`).join(''));
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  function renderLista() {
    const q = norm($('#f-q').value), e = $('#f-estado').value, g = $('#f-grupo').value, a = $('#f-area').value, c = $('#f-comp').checked;
    const rows = L.filter(x => (!q || norm(x.campo + ' ' + x.obs + ' ' + x.grupo).includes(q)) && (!e || x.estado === e) && (!g || x.grupo === g) && (!a || x.areas.includes(a)) && (!c || x.areas.length > 1));
    $('#f-count').textContent = `${rows.length} de ${L.length} requerimientos · ${rows.filter(x => x.estado === 'Está').length} en el CRM · ${rows.filter(x => x.estado !== 'Está').length} pendientes`;
    $('#tabla-lista').innerHTML = `<thead><tr><th>Grupo</th><th>Campo</th><th>Estado</th><th>Áreas que lo usan</th><th>Observaciones</th></tr></thead><tbody>` +
      rows.map(x => `<tr><td>${esc(x.grupo)}</td><td>${esc(x.campo)}</td><td>${badge(x.estado)}</td><td>${x.areas.map(z => `<span class="chip">${esc(z)}</span>`).join('')}</td><td class="obs">${esc(x.obs)}</td></tr>`).join('') + '</tbody>';
  }
  ['#f-q', '#f-estado', '#f-grupo', '#f-area', '#f-comp'].forEach(s => $(s).addEventListener('input', renderLista));
  renderLista();
  $('#tabla-na').innerHTML = `<thead><tr><th>Campo</th><th>Áreas</th></tr></thead><tbody>${D.noAplica.map(x => `<tr><td>${esc(x.campo)}</td><td>${esc(x.areas)}</td></tr>`).join('')}</tbody>`;

  // Compartidos
  const C = L.filter(x => x.areas.length > 1).sort((a, b) => b.areas.length - a.areas.length);
  $('#tabla-comp').innerHTML = `<thead><tr><th>Dato</th><th>Estado</th><th class="n">Nº áreas</th><th>Áreas</th><th>Cómo lo llama cada área</th></tr></thead><tbody>` +
    C.map(x => `<tr><td>${esc(x.campo)}</td><td>${badge(x.estado)}</td><td class="n">${x.areas.length}</td><td>${x.areas.map(z => `<span class="chip">${esc(z)}</span>`).join('')}</td><td class="obs">${esc(x.obs)}</td></tr>`).join('') + '</tbody>';

  // Prioridades
  $('#tabla-prio').innerHTML = `<thead><tr><th>Actividad</th><th>Prioridad</th></tr></thead><tbody>${D.prioridades.map(p => `<tr><td>${esc(p.actividad)}</td><td><span class="badge ${p.prioridad === 'Alta' ? 'b-alta' : 'b-media'}">${esc(p.prioridad)}</span></td></tr>`).join('')}</tbody>`;
  $('#conclusion').innerHTML = D.conclusion.map(p => `<p>${esc(p)}</p>`).join('');
  $('#notas').innerHTML = D.notas.map(n => `<li>${esc(n)}</li>`).join('');

  // Por confirmar
  $('#cards-conf').innerHTML = D.confirmar.map(c => `<div class="card"><h3>${esc(c.tema)}</h3><p>${esc(c.detalle)}</p></div>`).join('');

  // Resaltar pestaña activa al hacer scroll
  const links = [...document.querySelectorAll('.tabs a')];
  const obs = new IntersectionObserver(es => es.forEach(en => {
    if (en.isIntersecting) links.forEach(l => l.classList.toggle('on', l.getAttribute('href') === '#' + en.target.id));
  }), { rootMargin: '-40% 0px -55% 0px' });
  document.querySelectorAll('main section').forEach(s => obs.observe(s));
})();
