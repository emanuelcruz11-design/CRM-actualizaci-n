(async function () {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const [P, D] = await Promise.all([
    fetch('../data/propuesta.json', { cache: 'no-cache' }).then(r => r.json()),
    fetch('../data/crm.json', { cache: 'no-cache' }).then(r => r.json())
  ]);

  const REQ = {}; D.lista.forEach(x => { REQ[x.campo] = x; });
  const ST = {
    e: { t: 'Existente', l: 'Ya está en el CRM, sin cambios', c: '#667085' },
    r: { t: 'Renombrar', l: 'Ya está en el CRM; cambia el nombre o se reubica', c: '#1d5fa8' },
    n: { t: 'Nuevo', l: 'Hay que agregarlo (Savvy)', c: '#c2410c' },
    c: { t: 'Por confirmar', l: 'Existe algo parecido; falta confirmar con el área', c: '#7a3fb0' }
  };
  const ICON = {
    grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    folder: 'M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
    shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
    users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 12 0v1M16 3.5a4 4 0 0 1 0 7.5M22 21v-1a6 6 0 0 0-4-5.6',
    file: 'M6 2h9l5 5v15H6zM14 2v6h6',
    check: 'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
    building: 'M4 21V5l8-3 8 3v16M9 21v-4h6v4M8 9h2M14 9h2M8 13h2M14 13h2',
    note: 'M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6',
    cash: 'M2 6h20v12H2zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z',
    pie: 'M21 12a9 9 0 1 1-9-9v9z',
    receipt: 'M5 2h14v20l-3-2-2 2-2-2-2 2-2-2-3 2zM9 7h6M9 11h6M9 15h4',
    book: 'M4 4a2 2 0 0 1 2-2h14v18H6a2 2 0 0 0-2 2zM4 20V4'
  };
  const svg = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON[n] || ICON.file}"/></svg>`;

  const MOD = {}; P.modulos.forEach(m => { MOD[m.id] = m; });
  const SIN = {}; P.sinCambios.forEach(m => { SIN[m.id] = m; });
  const reqs = f => f.req ? (Array.isArray(f.req) ? f.req : [f.req]) : [];

  // Todos los campos de un módulo
  function fieldsOf(m) {
    const out = [];
    (m.pasos || []).forEach((p, i) => p.grupos.forEach(g => g.campos.forEach(f => out.push({ f, paso: p.titulo, i, grupo: g.titulo }))));
    if (m.ficha) m.ficha.campos.forEach(f => out.push({ f, paso: m.ficha.titulo, i: -1, grupo: 'Ficha' }));
    (m.acciones || []).forEach(a => out.push({ f: { l: a.l, s: a.s, req: a.req, t: 'accion' }, paso: 'Acciones del listado', i: -1, grupo: 'Acciones' }));
    (m.plantillas || []).forEach(t => out.push({ f: { l: t.n, s: t.s, req: t.req, note: t.prop, t: 'plantilla' }, paso: 'Tareas automáticas', i: -1, grupo: 'Plantillas' }));
    return out;
  }
  const count = (m, s) => fieldsOf(m).filter(x => x.f.s === s).length;
  const pendCount = m => fieldsOf(m).filter(x => x.f.s === 'n' || x.f.s === 'c').length;

  // Totales globales
  const ALL = P.modulos.flatMap(m => fieldsOf(m).map(x => ({ ...x, mod: m })));
  const tot = s => ALL.filter(x => x.f.s === s).length;

  // Estado
  const state = { mod: 'fideicomisos', step: 0, filtro: '' };
  function readHash() {
    const [m, s] = location.hash.replace('#', '').split('/');
    if (m && (MOD[m] || SIN[m] || m === 'savvy')) { state.mod = m; state.step = +s || 0; }
  }

  // Barra lateral
  function renderNav() {
    $('#side-nav').innerHTML = P.orden.map(id => {
      const m = MOD[id] || SIN[id]; if (!m) return '';
      const n = MOD[id] ? pendCount(MOD[id]) : 0;
      return `<button class="nav-item${state.mod === id ? ' on' : ''}" data-mod="${id}" type="button">${svg(m.icono)}<span class="lbl">${esc(m.nombre)}</span><span class="nav-badge${n ? '' : ' zero'}">${n || '—'}</span></button>`;
    }).join('');
  }

  // Chips de filtro
  function renderChips() {
    const opts = [['', 'Todos los campos'], ['n', ST.n.t], ['r', ST.r.t], ['c', ST.c.t], ['e', ST.e.t]];
    $('#chips').innerHTML = opts.map(([k, t]) =>
      `<button type="button" class="chip${state.filtro === k ? ' on' : ''}" data-f="${k}" title="${k ? esc(ST[k].l) : ''}">${k ? `<span class="dot" style="background:${ST[k].c}"></span>` : ''}${t}</button>`).join('');
  }

  function renderStats(m) {
    const src = m ? fieldsOf(m) : ALL;
    const c = s => src.filter(x => x.f.s === s).length;
    $('#stats').innerHTML = [['n', 'nuevos'], ['c', 'por confirmar'], ['r', 'a renombrar'], ['e', 'sin cambio']]
      .map(([s, t]) => `<div class="stat ${s}"><b>${c(s)}</b><span>${t}</span></div>`).join('');
  }

  // Campo
  function tipFor(f) {
    const rs = reqs(f).map(r => REQ[r]).filter(Boolean);
    let h = `<b>${esc(f.l)}</b> · ${ST[f.s].t}`;
    rs.forEach(r => {
      h += `<br><span class="a">Requerimiento:</span> ${esc(r.campo)}<br><span class="a">Áreas:</span> ${esc(r.areas.join(', '))}`;
      if (r.obs) h += `<br><span class="a">Nota:</span> ${esc(r.obs)}`;
    });
    if (!rs.length) h += '<br><span class="a">Campo del CRM que no está en la lista de requerimientos.</span>';
    return h;
  }
  let uid = 0;
  function input(f) {
    const id = 'f' + (++uid);
    const ph = f.ph ? ` placeholder="${esc(f.ph)}"` : '';
    switch (f.t) {
      case 'select': return [id, `<select id="${id}">${(f.opts || ['Seleccionar…']).map(o => `<option>${esc(o)}</option>`).join('')}</select>`];
      case 'textarea': return [id, `<textarea id="${id}"${ph}></textarea>`];
      case 'date': return [id, `<input id="${id}" type="date">`];
      case 'number': return [id, `<input id="${id}" type="number" min="0"${ph}>`];
      case 'money': return [id, `<input id="${id}" type="text" inputmode="decimal" placeholder="0,00">`];
      case 'readonly': return [id, `<input id="${id}" type="text" readonly value="${esc(f.ph || '')}">`];
      case 'yesno': return [id, `<div class="yn" role="radiogroup" id="${id}"><label><input type="radio" name="${id}"> Sí</label><label><input type="radio" name="${id}"> No</label></div>`];
      case 'file': return [id, `<div class="file" id="${id}">Seleccionar archivo…</div>`];
      case 'parties': return [id, `<div class="parties" id="${id}"><span>Sin registros en el prototipo</span><b>+ Agregar</b></div>`];
      case 'calc': return [id, `<div class="calc" id="${id}" data-calc="venc">Elija nivel de riesgo y fecha de presentación</div>`];
      default: return [id, `<input id="${id}" type="text"${ph}>`];
    }
  }
  function field(f) {
    const [id, ctl] = input(f);
    const wide = ['textarea', 'parties', 'file'].includes(f.t) ? ' wide' : '';
    const hide = state.filtro && f.s !== state.filtro ? ' hide' : '';
    return `<div class="fld s-${f.s}${wide}${hide}">
      <div class="lab"><label for="${id}">${esc(f.l)}</label>${f.s !== 'e' ? `<span class="tag ${f.s}">${ST[f.s].t}</span>` : ''}<button type="button" class="info" data-tip="${esc(tipFor(f))}" aria-label="Detalle del requerimiento">ⓘ</button></div>
      ${ctl}
      ${f.from ? `<div class="from">En el CRM hoy: ${esc(f.from)}</div>` : ''}
      ${f.note ? `<div class="note">${esc(f.note)}</div>` : ''}
    </div>`;
  }

  // Vistas
  function stepMeta(p) {
    const fs = p.grupos.flatMap(g => g.campos);
    const n = fs.filter(f => f.s === 'n').length, c = fs.filter(f => f.s === 'c').length;
    const match = !state.filtro || fs.some(f => f.s === state.filtro);
    return { fs, n, c, match };
  }
  function viewWizard(m) {
    const p = m.pasos[state.step] || m.pasos[0];
    const steps = m.pasos.map((s, i) => {
      const k = stepMeta(s);
      const extra = [k.n ? `<span class="cn">${k.n} nuevo${k.n > 1 ? 's' : ''}</span>` : '', k.c ? `${k.c} por confirmar` : ''].filter(Boolean).join(' · ') || `${k.fs.length} campo${k.fs.length === 1 ? '' : 's'}`;
      return `<button type="button" class="step${i === state.step ? ' on' : ''}${s.s === 'n' ? ' isnew' : ''}${k.match ? '' : ' dim'}" data-step="${i}">
        <span class="step-n">${i + 1}</span><span><span class="step-t">${esc(s.titulo)}${s.s === 'n' ? ' <span class="tag n">Paso nuevo</span>' : ''}</span><br><span class="step-m">${extra}</span></span></button>`;
    }).join('');
    const body = p.grupos.map(g => {
      const any = !state.filtro || g.campos.some(f => f.s === state.filtro);
      return `<fieldset${any ? '' : ' hidden'}><legend>${esc(g.titulo)}</legend><div class="grid">${g.campos.map(field).join('')}</div></fieldset>`;
    }).join('');
    const none = stepMeta(p).match ? '' : `<div class="empty-step">Este paso no tiene campos «${ST[state.filtro].t}».</div>`;
    let h = `<div class="wizard">
      <div class="steps"><div class="steps-h">Progreso</div>${steps}</div>
      <div>
        <div class="card">
          <div class="form-head"><div><h2>${esc(p.titulo)}${p.s === 'n' ? ' <span class="tag n">Paso nuevo</span>' : ''}</h2><p>${esc(p.desc)}</p></div><span class="form-pos">Paso ${state.step + 1} de ${m.pasos.length}</span></div>
          <div class="form-body">${body}${none}</div>
          <div class="form-foot"><button class="btn" data-nav="-1" ${state.step === 0 ? 'disabled' : ''}>Anterior</button><button class="btn pri" data-nav="1" ${state.step === m.pasos.length - 1 ? 'disabled' : ''}>Siguiente</button></div>
        </div>`;
    if (m.ficha) {
      h += `<div class="card panel"><h3>${esc(m.ficha.titulo)}</h3><p>${esc(m.ficha.desc)}</p><div class="grid">${m.ficha.campos.map(field).join('')}</div></div>`;
    }
    if (m.acciones) {
      h += `<div class="card panel"><h3>Acciones del listado</h3><p>Botones en la pantalla principal del módulo.</p><div class="actions">${m.acciones.map(a =>
        `<span class="act">${esc(a.l)} <span class="tag ${a.s}">${ST[a.s].t}</span><button type="button" class="info" data-tip="${esc(tipFor({ l: a.l, s: a.s, req: a.req }))}" aria-label="Detalle">ⓘ</button></span>`).join('')}</div></div>`;
    }
    return h + '</div></div>';
  }
  function viewTareas(m) {
    const rows = m.plantillas.filter(t => !state.filtro || t.s === state.filtro).map(t => `<tr>
      <td><b>${esc(t.n)}</b><div class="sm">${esc(t.ambito)}</div></td>
      <td>${esc(t.disp)}<div class="sm">${esc(t.per)}</div></td>
      <td>${esc(t.hoy)}</td>
      <td><span class="tag ${t.s}">${t.s === 'r' ? 'Activar / ajustar' : ST[t.s].t}</span><div style="margin-top:4px">${esc(t.prop)}</div></td>
      <td>${t.req ? `<button type="button" class="info" data-tip="${esc(tipFor({ l: t.n, s: t.s, req: t.req }))}" aria-label="Detalle">ⓘ</button>` : ''}</td></tr>`).join('');
    return `<div class="card scroll"><table class="tbl"><thead><tr><th>Plantilla</th><th>Disparador</th><th>Hoy en el CRM</th><th>Propuesta</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="5" class="sm">Sin plantillas con este filtro.</td></tr>'}</tbody></table></div>`;
  }
  function viewPlain(m) {
    return `<div class="card plain"><h2>${esc(m.nombre)}</h2><p>${esc(m.nota)}</p></div>`;
  }
  function viewSavvy() {
    const mods = P.modulos.map(m => {
      const xs = fieldsOf(m).filter(x => x.f.s !== 'e' && (!state.filtro || x.f.s === state.filtro));
      if (!xs.length) return '';
      const order = { n: 0, c: 1, r: 2 };
      xs.sort((a, b) => order[a.f.s] - order[b.f.s]);
      const rows = xs.map(x => `<tr><td><span class="tag ${x.f.s}">${ST[x.f.s].t}</span></td><td><b>${esc(x.f.l)}</b>${x.f.from ? `<div class="sm">Hoy: ${esc(x.f.from)}</div>` : ''}</td><td>${esc(x.paso)}<div class="sm">${esc(x.grupo)}</div></td><td>${esc(x.f.note || '')}</td><td class="sm">${esc(reqs(x.f).map(r => REQ[r] ? REQ[r].areas.join(', ') : '').filter(Boolean).join(' · '))}</td></tr>`).join('');
      return `<div class="card sv-mod"><h3>${esc(m.nombre)} <span>${xs.length} cambios</span></h3><div class="scroll"><table class="tbl"><thead><tr><th>Tipo</th><th>Campo</th><th>Dónde</th><th>Detalle</th><th>Áreas</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
    }).join('');
    return `<div class="sv-print"><button class="btn" type="button" onclick="window.print()">Imprimir / PDF</button></div>${mods}`;
  }

  function render() {
    uid = 0;
    renderNav(); renderChips();
    const m = MOD[state.mod], s = SIN[state.mod];
    if (state.mod === 'savvy') {
      $('#page-title').textContent = 'Resumen para Savvy';
      $('#page-intro').textContent = 'Todos los cambios de la propuesta por módulo: campos nuevos, por confirmar y a renombrar. Use los filtros para separar lo que hay que desarrollar.';
      $('#crumbs').innerHTML = 'Propuesta COFINSA v2 › <b>Resumen para Savvy</b>';
      renderStats(null); $('#view').innerHTML = viewSavvy();
    } else if (m) {
      $('#page-title').textContent = m.nombre;
      $('#page-intro').textContent = m.intro;
      $('#crumbs').innerHTML = `Propuesta COFINSA v2 › <b>${esc(m.nombre)}</b>`;
      renderStats(m);
      $('#view').innerHTML = m.plantillas ? viewTareas(m) : viewWizard(m);
    } else if (s) {
      $('#page-title').textContent = s.nombre;
      $('#page-intro').textContent = 'Módulo sin cambios de campos en esta propuesta.';
      $('#crumbs').innerHTML = `Propuesta COFINSA v2 › <b>${esc(s.nombre)}</b>`;
      renderStats(null); $('#view').innerHTML = viewPlain(s);
    }
    bindCalc();
  }
  function go(mod, step = 0) {
    state.mod = mod; state.step = step;
    history.replaceState(null, '', `#${mod}${step ? '/' + step : ''}`);
    render(); window.scrollTo({ top: 0 }); $('#side').classList.remove('open');
  }

  // Vencimiento de cumplimiento (riesgo alto 1 año, medio 2, bajo 3; por confirmar)
  function bindCalc() {
    const out = document.querySelector('[data-calc="venc"]'); if (!out) return;
    const body = out.closest('.form-body');
    const sel = [...body.querySelectorAll('select')].find(x => [...x.options].some(o => /Alto/.test(o.text)));
    const date = [...body.querySelectorAll('input[type=date]')].find(x => x.closest('fieldset') === out.closest('fieldset'));
    const upd = () => {
      const m = /\((\d) años?\)/.exec(sel.value);
      if (!m || !date.value) { out.textContent = 'Elija nivel de riesgo y fecha de presentación'; return; }
      const d = new Date(date.value + 'T12:00:00'); d.setFullYear(d.getFullYear() + +m[1]);
      out.textContent = d.toLocaleDateString('es-CR', { day: 'numeric', month: 'long', year: 'numeric' }) + ` (${m[1]} año${m[1] > 1 ? 's' : ''} después)`;
    };
    sel.addEventListener('change', upd); date.addEventListener('change', upd);
  }

  // Eventos
  document.addEventListener('click', e => {
    const n = e.target.closest('[data-mod]'); if (n) return go(n.dataset.mod);
    const st = e.target.closest('[data-step]'); if (st) return go(state.mod, +st.dataset.step);
    const nv = e.target.closest('[data-nav]'); if (nv && !nv.disabled) return go(state.mod, state.step + +nv.dataset.nav);
    const c = e.target.closest('[data-f]'); if (c) { state.filtro = c.dataset.f; return render(); }
    if (e.target.closest('#go-savvy')) return go('savvy');
    if (e.target.closest('#menu-btn')) return $('#side').classList.toggle('open');
  });
  const tip = $('#tip');
  const showTip = el => {
    tip.innerHTML = el.dataset.tip; tip.hidden = false;
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    let x = Math.min(r.left, innerWidth - w - 10), y = r.bottom + 8;
    if (y + h > innerHeight - 10) y = r.top - h - 8;
    tip.style.left = Math.max(10, x) + 'px'; tip.style.top = y + 'px';
  };
  document.addEventListener('mouseover', e => { const el = e.target.closest('[data-tip]'); if (el) showTip(el); });
  document.addEventListener('mouseout', e => { if (e.target.closest('[data-tip]')) tip.hidden = true; });
  document.addEventListener('focusin', e => { const el = e.target.closest('[data-tip]'); if (el) showTip(el); });
  document.addEventListener('focusout', () => { tip.hidden = true; });

  window.addEventListener('hashchange', () => { readHash(); render(); });
  readHash(); render();
})();
