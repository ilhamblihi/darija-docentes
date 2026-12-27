// Web del curso de darija para docentes (CORRECCIONES-9, parte 2): repaso que recuerda.
// Cada frase o palabra tiene tres estados: nueva, en repaso y sabida. «Aún no me sale» la devuelve tres tarjetas después;
// «Ya me sale» la aleja 1, 3, 7 y 16 días (al pasar los 16, sabida). CORRECCIONES-18: los textos de los botones, del
// estado, del contador y de la pantalla final se han reescrito para que se entiendan; el sistema es el mismo. Todo se guarda en localStorage («darija-progreso»); si no se
// puede, la web funciona igual sin recordar. Los datos de las unidades abiertas están en datos.js (window.DARIJA).
(function () {
  'use strict';
  const B = document.body, RAIZ = B.dataset.raiz || '', VISTA = B.dataset.vista, UN = +B.dataset.unidad || 0;
  const DATOS = window.DARIJA || { unidades: [], glosario: [] };
  const app = document.getElementById('app');
  const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const dj = t => `<span class="d">${esc(t).replace(/-/g, '&#8209;')}</span>`;
  const azar = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z"/></svg>';
  const play = (ruta, p) => ruta ? `<button class="play${p ? ' p' : ''}" data-a="${esc(RAIZ + ruta)}" aria-label="Escuchar" title="Escuchar">${PLAY}</button>` : '';
  const dibujo = n => n ? `<div class="dibujo"><img src="${RAIZ}ilustraciones/${esc(n)}.svg" alt=""></div>` : '';
  const unidad = n => DATOS.unidades.find(u => u.n === n);

  // ── audio: un solo reproductor ──
  const rep = new Audio(); let sonando = null;
  // CORRECCIONES-18: el botón de reproducir de las tarjetas lleva debajo «Escuchar» y, cuando ya se ha oído una vez, «Escuchar otra vez»
  const rotula = b => { const r = b.parentElement && b.parentElement.querySelector('.rotulo-play'); if (r) r.textContent = 'Escuchar otra vez'; };
  const quita = () => { if (sonando) { sonando.classList.remove('sonando'); rotula(sonando); } sonando = null; };
  rep.addEventListener('ended', quita); rep.addEventListener('pause', quita);
  const suena = (b) => { if (sonando === b && !rep.paused) { rep.pause(); return; } quita(); rep.src = b.dataset.a; rep.play().then(() => { sonando = b; b.classList.add('sonando'); }).catch(() => {}); };
  const playRotulo = ruta => ruta ? `<span class="play-rotulado">${play(ruta)}<span class="rotulo-play">Escuchar</span></span>` : '';
  document.addEventListener('click', e => { const b = e.target.closest('.play'); if (b) suena(b); });

  // ── progreso ──
  const CLAVE = 'darija-progreso', DIAS = [0, 1, 3, 7, 16], DIA = 864e5;
  let est = { i: {}, prueba: {}, dialogos: {}, yase: {} };
  try { const g = JSON.parse(localStorage.getItem(CLAVE) || 'null'); if (g && g.i) est = Object.assign(est, g); } catch (e) {}
  const guarda = () => { try { localStorage.setItem(CLAVE, JSON.stringify(est)); } catch (e) {} };
  const finHoy = () => { const d = new Date(); d.setHours(23, 59, 59, 999); return d.getTime(); };
  const estado = id => { const x = est.i[id]; return !x ? 'nueva' : x.n >= 4 && x.p > Date.now() ? 'sabida' : 'repaso'; };
  const toca = it => { const x = est.i[it.id]; return !x || x.p <= finHoy(); };
  const nivel = id => (est.i[id] && est.i[id].n) || 0;
  const otraVez = id => { est.i[id] = { n: 0, p: Date.now() }; guarda(); };
  const meLaSe = id => { const n = Math.min(4, nivel(id) + 1); est.i[id] = { n, p: Date.now() + DIAS[n] * DIA }; guarda(); };
  const avance = items => items.length ? items.reduce((s, it) => s + nivel(it.id), 0) / (4 * items.length) : 0;
  // 12/12/2026 (6.ª ronda): las palabras que preparan la unidad siguiente (p.n), pronto (detrás de las 25 primeras), para que lleguen antes de esa clase
  const conAdelanto = ps => { const p = ps.filter(x => !x.n), n = ps.filter(x => x.n); return p.slice(0, 25).concat(n, p.slice(25)); };
  const itemsDe = u => u.frases.map(f => Object.assign({ tipo: 'frase', u: u.n }, f)).concat(conAdelanto(u.palabras).map(p => Object.assign({ tipo: 'palabra', u: u.n }, p)));
  const barra = (el, v) => { const i = el && el.querySelector('i'); if (i) i.style.width = Math.round(v * 100) + '%'; };
  const deHoy = () => { // lo que toca de todas las unidades abiertas: primero lo pendiente, luego lo nuevo; máximo 20
    const vistosId = new Set(), todos = DATOS.unidades.flatMap(itemsDe).filter(it => !vistosId.has(it.id) && vistosId.add(it.id)); // el taller final repite las frases de las unidades
    const vencidas = todos.filter(it => est.i[it.id] && toca(it)).sort((a, b) => est.i[a.id].p - est.i[b.id].p);
    const nuevas = todos.filter(it => !est.i[it.id]);
    // 12/12/2026 (7.ª ronda): 8 de las 20 se reservan para lo nuevo, en orden de unidad: primero lo que falta de las unidades
    // ya dadas y después la siguiente (si la reserva era de la última abierta, la unidad 1 dejaba de salir)
    const reserva = nuevas.slice(0, 8);
    return vencidas.slice(0, 20 - reserva.length).concat(nuevas, vencidas.slice(20 - reserva.length)).slice(0, 20);
  };

  // ── tarjeta de estudio (escucha y repite, tarjetas, repaso de hoy) ──
  // cola: items; o.sentido: 'd' (darija → español), 'e' (español → darija) o 'mezcla'; las de «Aún no me sale» vuelven a salir
  function estudio(items, o) {
    let cola = items.slice(), hechas = 0, falladas = new Set();
    const total = items.length;
    const pinta = () => {
      if (!cola.length) return fin();
      const it = cola[0], frase = it.tipo === 'frase' || o.frases;
      // 12/12/2026 (Ilham): en el repaso, la frase que ya ha salido una vez se pide en español: hay que decirla, no reconocerla
      const sentido = o.sentido === 'mezcla' ? (it.tipo === 'palabra' ? (Math.random() < 0.5 ? 'e' : 'd') : nivel(it.id) >= 1 ? 'e' : 'd') : o.sentido;
      const est0 = estado(it.id);
      // contador: lo que queda (con esta) y, si hay, cuántas falladas esperan su segunda vuelta; el total no cambia al fallar
      const quedan = total - hechas, porRepetir = cola.filter(x => falladas.has(x.id)).length;
      const cabeza = `<div class="cuenta"><span>${esc(o.titulo)}${it.u && o.verUnidad ? ` · Unidad ${it.u}` : ''}</span><span>Quedan ${quedan}${porRepetir ? ` · ${porRepetir} por repetir` : ''}</span></div><div class="prog"><i style="width:${Math.round(hechas / total * 100)}%"></i></div>`;
      const vuelve = falladas.has(it.id) ? '<p class="vuelve">Otra vez esta, que antes no salió</p>' : '';
      // CORRECCIONES-15 (4.2): de español a darija, el dibujo ya en la pregunta (ayuda y no da la solución)
      const anverso = sentido === 'e' ? `${vuelve}${dibujo(it.i)}<p class="pal es-grande">${esc(it.es)}</p><p class="pista">¿Cómo se dice en darija?</p>`
        : `${vuelve}${dibujo(it.i)}<p class="pal">${dj(it.d)}</p>${it.a ? `<div class="acciones">${playRotulo(it.a)}</div>` : ''}`;
      const reverso = sentido === 'e' ? `<p class="pal">${dj(it.d)}</p>${it.a ? `<div class="acciones">${playRotulo(it.a)}</div>` : ''}` : `<p class="tr">${esc(it.es)}</p>`;
      app.innerHTML = `<div class="ficha">${cabeza}${anverso}<div id="dorso" hidden>${reverso}</div>
<div class="acciones" id="girar"><button class="btn sec" id="ver">${sentido === 'e' ? 'Ver la respuesta' : frase ? 'Ver traducción' : 'Dar la vuelta'}</button></div>
<div id="juicio"${frase && sentido !== 'e' ? '' : ' hidden'}><div class="acciones"><button class="btn sec" id="otra">Aún no me sale</button><button class="btn ver" id="sabe">Ya me sale</button></div>
<p class="leyenda">Aún no me sale: vuelve a salir dentro de un momento. Ya me sale: vuelve otro día.</p></div>
<p class="pista">${est0 === 'nueva' ? 'Primera vez que la veis' : est0 === 'sabida' ? 'Ya la tenéis: es un repaso de mantenimiento' : 'Ya la habéis visto: toca repasarla hoy'}</p></div>`;
      const ver = () => { app.querySelector('#dorso').hidden = false; app.querySelector('#girar').hidden = true; app.querySelector('#juicio').hidden = false; app.querySelector('#sabe').focus(); if (frase && sentido === 'e') { const b = app.querySelector('#dorso .play'); if (b) suena(b); } };
      app.querySelector('#ver').onclick = ver;
      app.querySelector('#otra').onclick = () => { otraVez(it.id); falladas.add(it.id); cola.shift(); cola.splice(Math.min(3, cola.length), 0, it); pinta(); };
      app.querySelector('#sabe').onclick = () => { if (!falladas.has(it.id) || nivel(it.id) === 0) meLaSe(it.id); hechas++; cola.shift(); pinta(); };
      if (frase && it.a && sentido !== 'e') { const b = app.querySelector('.play'); if (b) setTimeout(() => suena(b), 200); }
    };
    const fin = () => {
      // CORRECCIONES-18: qué pasa después, con claridad
      const que = o.frases ? 'frases' : o.sentido === 'mezcla' ? 'frases y palabras' : 'palabras';
      const no = falladas.size, si = total - no;
      const salen = si === 1 ? '1 ya os sale: volverá otro día.' : `${si} ya os salen: volverán otro día.`;
      const aun = !no ? '' : no === 1 ? ' 1 aún no: os la pondré mañana.' : ` ${no} aún no: os las pondré mañana.`;
      const resumen = `Hoy habéis trabajado ${total} ${que}. ${si ? salen : 'Ninguna os sale todavía, y es normal.'}${aun}`;
      if (VISTA === 'repaso') { est.hecho = new Date().toDateString(); guarda(); }
      app.innerHTML = `<div class="ficha fin"><h2>¡Hecho!</h2><p class="tr">${resumen}</p>
<div class="acciones">${o.otra ? '<button class="btn sec" id="de-nuevo">Otra vuelta</button>' : ''}<a class="btn ver" href="${o.volver || 'index.html'}">Volver</a></div></div>`;
      const b = app.querySelector('#de-nuevo'); if (b) b.onclick = () => o.otra();
    };
    pinta();
  }
  const ordenEstudio = items => { const t = items.filter(toca), resto = items.filter(it => !toca(it)); return azar(t.filter(it => est.i[it.id])).concat(t.filter(it => !est.i[it.id])).concat(azar(resto)); };

  // ── vistas ──
  const U = unidad(UN);
  if (VISTA === 'escucha' && U) {
    const items = U.frases.map(f => Object.assign({ tipo: 'frase', u: U.n }, f));
    const empieza = () => estudio(ordenEstudio(items), { titulo: 'Escucha y repite', sentido: 'd', frases: true, otra: empieza });
    empieza();
  }
  if (VISTA === 'tarjetas' && U) {
    const items = U.palabras.map(p => Object.assign({ tipo: 'palabra', u: U.n }, p));
    const tanda = lista => U.tanda ? lista.slice(0, U.tanda) : lista.slice(0, Math.max(10, Math.min(20, lista.filter(toca).length || 10)));
    const elige = () => {
      const pend = items.filter(toca).length;
      app.innerHTML = `<div class="ficha"><p class="tr">${items.length} palabras, en tandas de 20 como mucho</p><p>¿En qué sentido?</p>
<div class="acciones"><button class="btn ver" data-s="d">Darija → español</button><button class="btn sec" data-s="e">Español → darija</button></div></div>`;
      app.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { estudio(tanda(ordenEstudio(items)), { titulo: U.repasoCurso ? 'Repaso del curso' : 'Tarjetas', sentido: b.dataset.s, otra: elige, verUnidad: !!U.repasoCurso }); });
    };
    if (/^#(d|e)$/.test(location.hash)) estudio(ordenEstudio(items).slice(0, 20), { titulo: 'Tarjetas', sentido: location.hash[1], otra: elige }); else elige();
  }
  if (VISTA === 'repaso') {
    const empieza = () => { const hoy = deHoy();
      if (!hoy.length) { app.innerHTML = '<div class="ficha fin"><h2>Hoy no os toca nada</h2><p class="tr">Lo tenéis todo al día. Volved mañana.</p><div class="acciones"><a class="btn ver" href="index.html">Volver</a></div></div>'; return; }
      estudio(hoy, { titulo: 'El repaso de hoy', sentido: 'mezcla', verUnidad: true, volver: 'index.html', otra: empieza }); };
    empieza();
  }

  // diálogos: solo escuchar · hago de… · ver traducción
  if (VISTA === 'dialogos' && U) {
    const lista = () => {
      app.innerHTML = `<ul class="lista-dialogos">${U.dialogos.map((d, i) => `<li><button class="conv" data-i="${i}"><b>${esc(d.titulo)}</b><span>${esc(d.sub || '')}</span><span class="estado">${est.dialogos[U.base + '-' + d.k] ? 'Hecho' : 'Sin empezar'}</span></button></li>`).join('')}</ul>`;
      app.querySelectorAll('[data-i]').forEach(b => b.onclick = () => abre(U.dialogos[+b.dataset.i]));
    };
    const abre = (d, modo, yo) => {
      modo = modo || 'escuchar';
      const pers = [...new Set(d.lineas.map(l => l.q))];
      const turno = (l, i) => {
        const b = pers.indexOf(l.q) % 2 ? ' b' : '';
        const oculta = modo === 'hago' && l.q === yo;
        const cuerpo = `<div class="cuerpo">${play(l.a, true)}<div><span class="txt-linea">${dj(l.d)}</span><span class="trad es">${esc(l.es)}</span></div></div>`;
        return `<div class="turno"><span class="quien${b}">${esc(l.q)}</span>${oculta ? `<div><button class="tu" data-l="${i}">Os toca: «${esc(l.es)}»</button><div class="oculto" id="l${i}">${cuerpo}</div></div>` : cuerpo}</div>`;
      };
      app.innerHTML = `<p class="volver" style="margin:0 0 8px"><a href="#" id="otra-conv">← Otra conversación</a></p><div class="dialogo${modo === 'escuchar' ? ' solo-escuchar' : ''}${modo === 'trad' ? ' con-trad' : ''}"><h2>${esc(d.titulo)}</h2><p class="sub">${esc(d.sub || '')}</p>
<div class="modos"><button class="modo${modo === 'escuchar' ? ' on' : ''}" data-m="escuchar">Solo escuchar</button>${pers.map(p => `<button class="modo${modo === 'hago' && yo === p ? ' on' : ''}" data-m="hago" data-p="${esc(p)}">Hago ${esc((d.hago && d.hago[p]) || 'de ' + p)}</button>`).join('')}<button class="modo${modo === 'trad' ? ' on' : ''}" data-m="trad">Ver traducción</button></div>
${d.completo ? `<p style="display:flex;gap:10px;align-items:center">${play(d.completo)} <b>Diálogo completo</b></p>` : ''}
${modo === 'escuchar' ? `<p class="nota">El texto está oculto: escuchad y tratad de entenderlo. ${d.lineas.some(l => l.a) ? '' : 'Esta conversación aún no tiene mi grabación: leedla en «Ver traducción».'}<button class="btn sec" id="ver-texto" style="margin-top:8px">Ver el texto</button></p>` : ''}
${d.lineas.map(turno).join('')}
${modo === 'hago' ? '<p class="nota">Decidlo en voz alta y pulsad para comprobar: oís mi grabación y veis la frase.</p>' : ''}
<div class="listo"><button class="btn ver" id="hecho">Hecho</button></div></div>`;
      app.querySelector('#otra-conv').onclick = e => { e.preventDefault(); lista(); };
      app.querySelectorAll('[data-m]').forEach(b => b.onclick = () => abre(d, b.dataset.m, b.dataset.p));
      const vt = app.querySelector('#ver-texto'); if (vt) vt.onclick = () => { app.querySelector('.dialogo').classList.remove('solo-escuchar'); vt.remove(); };
      app.querySelectorAll('.tu').forEach(b => b.onclick = () => { const c = document.getElementById('l' + b.dataset.l); c.classList.remove('oculto'); b.remove(); const p = c.querySelector('.play'); if (p) suena(p); });
      app.querySelector('#hecho').onclick = () => { est.dialogos[U.base + '-' + d.k] = 1; guarda(); lista(); };
    };
    // #hago: abre la primera conversación haciendo del primer personaje (enlace directo y capturas)
    const dK = /^#d(\d+)$/.exec(location.hash), dX = dK && U.dialogos.find(d => d.k === +dK[1]); // enlace directo a un diálogo, desde «En clase»
    if (dX) abre(dX); else if (location.hash === '#hago' && U.dialogos[1]) abre(U.dialogos[1], 'hago', U.dialogos[1].lineas[0].q); else lista();
  }

  // ponte a prueba: 10 preguntas mezcladas (ejercicios de la unidad + emparejar y oír y elegir con su vocabulario)
  if (VISTA === 'prueba' && U) {
    const norm = t => String(t).toLowerCase().replace(/[‑-]/g, '').replace(/[«»"¿?¡!.,;:…()]/g, ' ').replace(/\s+/g, ' ').trim();
    const sinE = t => norm(t).replace(/e/g, '');
    const nueva = () => {
      const base = azar(U.prueba).slice(0, 7).map(q => Object.assign({}, q));
      const pals = azar(U.palabras.filter(p => p.es.length < 40 && !p.n)), nuevas = azar(U.palabras.filter(p => p.es.length < 40 && p.n));
      // 12/12/2026 (la profesora): como mucho una palabra que no han visto, de cuatro
      // y nunca dos palabras con la misma traducción en la misma pregunta
      const raiz = p => norm(p.es.replace(/\(.*?\)/g, '')), vistas = new Set(), its = nuevas.slice(0, 1).concat(pals).filter(p => !vistas.has(raiz(p)) && vistas.add(raiz(p))).slice(0, 4);
      if (its.length >= 4) base.push({ t: 'emparejar', its });
      const conAudio = azar(U.frases.filter(f => f.a));
      if (conAudio.length >= 3) { const f = conAudio[0]; base.push({ t: 'oir', q: 'Escuchad y elegid qué significa', a: f.a, op: azar([f.es].concat(conAudio.slice(1, 3).map(x => x.es))), okTexto: f.es, d: f.d }); }
      // «¿Qué significa?»: las opciones falsas son traducciones de palabras de darija parecidas (web.js, p.x)
      while (base.length < 10 && pals.length > 6) { const p = pals.pop(), otros = (p.x && p.x.length === 2) ? p.x : pals.slice(0, 2).map(x => x.es); base.push({ t: 'elegir', q: '¿Qué significa?', qh: dj(p.d), op: [p.es].concat(otros), ok: 0, mezclar: true }); }
      return azar(base).slice(0, 10).map(q => { if (q.mezclar || q.okTexto) { const bien = q.okTexto || q.op[q.ok]; q.op = azar(q.op); q.ok = q.op.indexOf(bien); } return q; });
    };
    let qs, pos, bien, malas;
    const empieza = () => { qs = nueva(); pos = 0; bien = 0; malas = []; pinta(); };
    const pinta = () => {
      if (pos >= qs.length) return fin();
      const q = qs[pos];
      let h = `<div class="cuenta"><span>Pregunta ${pos + 1} de ${qs.length}</span><span>${bien} bien</span></div><div class="prog"><i style="width:${pos / qs.length * 100}%"></i></div>`;
      const opD = q.opD;
      // 12/12/2026 (/juzgar 1, 5.ª ronda): qué hay que hacer, siempre a la vista
      const enun = q.t === 'elegir' ? (q.act || q.q) : q.t === 'escribir' ? q.act : ''; if (enun) h += `<p class="pista">${esc(String(enun).replace(/^Gramática \d+ · /, ''))}</p>`;
      if (q.t === 'elegir' || q.t === 'oir') {
        h += q.t === 'oir' ? `<p class="pal es-grande">${esc(q.q)}</p><div class="acciones">${play(q.a)}</div>` : `<p class="pal es-grande">${q.qh || esc(q.q)}</p>`;
        h += `<div class="ops">${q.op.map((o, i) => `<button class="op" data-i="${i}">${opD ? dj(o) : esc(o)}</button>`).join('')}</div>`;
      } else if (q.t === 'escribir') {
        h += `<p class="pal es-grande">${q.qh || esc(q.q)}</p><p class="pista">Escribidlo en darija</p><input class="escribe" id="resp" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Vuestra respuesta"><div class="acciones"><button class="btn ver" id="comprobar">Comprobar</button></div><p class="ayuda">3, 7, 9 · kh = j · gh = r francesa · sh</p>`;
      } else {
        const izq = azar(q.its), der = azar(q.its);
        h += `<p class="pal es-grande">Empareja cada palabra con su traducción</p><div class="empareja"><div>${izq.map(x => `<button class="op i" data-id="${esc(x.id)}">${dj(x.d)}</button>`).join('')}</div><div>${der.map(x => `<button class="op r" data-id="${esc(x.id)}">${esc(x.es)}</button>`).join('')}</div></div>`;
      }
      app.innerHTML = `<div class="ficha">${h}<div id="res"></div></div>`;
      const res = app.querySelector('#res');
      const cierra = (ok, txt) => { if (ok) bien++; else malas.push(txt); res.innerHTML = `<div class="respuesta ${ok ? 'bien' : 'mal'}">${ok ? '<b>¡Bien!</b> ' : '<b>Era:</b> '}${txt}</div><div class="acciones"><button class="btn ver" id="sig">${pos + 1 < qs.length ? 'Siguiente' : 'Ver la nota'}</button></div>`; const s = app.querySelector('#sig'); s.onclick = () => { pos++; pinta(); }; s.focus(); };
      if (q.t === 'oir') { const b = app.querySelector('.play'); if (b) setTimeout(() => suena(b), 200); }
      app.querySelectorAll('.ops .op').forEach(b => b.onclick = () => {
        if (res.innerHTML) return; const i = +b.dataset.i, ok = i === q.ok;
        app.querySelectorAll('.ops .op').forEach((x, j) => x.classList.add(j === q.ok ? 'bien' : j === i ? 'mal' : 'gris'));
        const correcta = opD ? dj(q.op[q.ok]) : esc(q.op[q.ok]);
        cierra(ok, (q.t === 'oir' && q.d ? dj(q.d) + ' = ' : (q.qh ? q.qh + ' → ' : '')) + correcta);
      });
      const c = app.querySelector('#comprobar');
      if (c) { const inp = app.querySelector('#resp'); inp.focus();
        const comprueba = () => { if (res.innerHTML) return; const validas = q.sol.split(/\s+·\s+|\s+\/\s+/).concat([q.sol], q.acepta || []);
          // sin contar mayúsculas, signos, espacios de más ni el guion del artículo (norm)
          const ok = validas.some(v => norm(v) === norm(inp.value) || sinE(v) === sinE(inp.value)); inp.classList.add(ok ? 'bien' : 'mal');
          cierra(ok, ok ? (q.qh || esc(q.q)) + ' → ' + dj(q.sol) : `${q.qh || esc(q.q)}<br>Habéis escrito: «${esc(inp.value.trim() || '…')}» · Se escribe: ${dj(q.sol)}`); };
        c.onclick = comprueba; inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); comprueba(); } }); }
      if (q.t === 'emparejar') { let sel = null, hechos = 0, fallo = false;
        app.querySelectorAll('.empareja .op').forEach(b => b.onclick = () => {
          if (b.classList.contains('hecho') || res.innerHTML) return;
          if (b.classList.contains('i')) { app.querySelectorAll('.op.i').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); sel = b; return; }
          if (!sel) return;
          if (sel.dataset.id === b.dataset.id) { sel.classList.add('hecho'); b.classList.add('hecho'); sel.classList.remove('sel'); sel = null; if (++hechos === q.its.length) cierra(!fallo, q.its.map(x => dj(x.d) + ' = ' + esc(x.es)).join(' · ')); }
          else { fallo = true; b.classList.add('mal'); setTimeout(() => b.classList.remove('mal'), 600); }
        }); }
    };
    const fin = () => {
      const k = U.base; est.prueba[k] = Math.max(est.prueba[k] || 0, bien); guarda();
      app.innerHTML = `<div class="ficha fin"><h2 class="sans">${bien} de ${qs.length}</h2><p class="tr">${bien === qs.length ? '¡Todo bien!' : 'Repasad estas:'}</p>
${malas.length ? `<ul class="reglas">${malas.map(m => `<li>${m}</li>`).join('')}</ul>` : ''}
<div class="acciones"><button class="btn sec" id="otra">Otras 10 preguntas</button><a class="btn ver" href="index.html">Volver</a></div>
<h3 style="margin-top:22px;text-align:left">Ya sé…</h3><p class="pista" style="text-align:left">Marcad lo que ya sabéis hacer.</p><ul class="yase">${U.yase.map((t, i) => `<li><label><input type="checkbox" data-y="${k}-${i}"${est.yase[k + '-' + i] ? ' checked' : ''}> ${esc(t)}</label></li>`).join('')}</ul></div>`;
      app.querySelector('#otra').onclick = empieza;
      app.querySelectorAll('[data-y]').forEach(c => c.onchange = () => { est.yase[c.dataset.y] = c.checked ? 1 : 0; guarda(); });
    };
    empieza();
  }

  // buscar una palabra (darija ↔ español), con audio si lo hay
  if (VISTA === 'buscar') {
    const inp = document.getElementById('busca'), out = document.getElementById('resultados');
    const n = t => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[‑-]/g, '');
    const conAudio = new Map(); DATOS.unidades.forEach(u => u.frases.forEach(f => f.a && conAudio.set(f.d, f.a)));
    const fuente = DATOS.glosario.concat(DATOS.unidades.flatMap(u => u.frases.map(f => ({ d: f.d, es: f.es, u: u.n, a: f.a }))));
    // 12/12/2026 (7.ª ronda): también con artículo (l-9ism → 9ism, t-tilmid → tilmid)
    const busca = () => { const q = n(inp.value.trim()), sinArt = n(inp.value.trim().replace(/^(l|t|d|r|z|s|sh|n|j)[‑-]/i, ''));
      if (q.length < 2) { out.innerHTML = ''; return; }
      const r = fuente.filter(x => n(x.d).includes(q) || n(x.es).includes(q) || (sinArt !== q && sinArt.length > 1 && n(x.d).startsWith(sinArt))).slice(0, 40);
      out.innerHTML = r.length ? r.map(x => `<li>${play(x.a || conAudio.get(x.d), true)}<span>${dj(x.d)} <span class="es">${esc(x.es)}</span></span><span class="u">Unidad ${x.u}</span></li>`).join('') : '<li class="nota">No está en el vocabulario de las unidades abiertas.</li>'; };
    inp.addEventListener('input', busca); inp.focus();
  }

  // descargas: borrar mi progreso
  const borrar = document.getElementById('borrar');
  if (borrar) borrar.onclick = () => { try { localStorage.removeItem(CLAVE); } catch (e) {} est = { i: {}, prueba: {}, dialogos: {}, yase: {} }; borrar.textContent = 'Progreso borrado'; borrar.disabled = true; };

  // portada: cuántas tocan hoy y progreso de cada unidad
  if (VISTA === 'portada') {
    const c = document.getElementById('cuantas'); if (c) c.textContent = deHoy().length;
    // 12/12/2026 (7.ª ronda): si el repaso de hoy ya está hecho, se dice
    if (c && est.hecho === new Date().toDateString()) { c.textContent = '✓'; c.nextElementSibling.innerHTML = 'repaso de hoy:<br>hecho'; const b = document.querySelector('a.btn.pri[href="repaso.html"]'); if (b) b.textContent = 'Seguir repasando'; }
    DATOS.unidades.forEach(u => barra(document.querySelector(`[data-prog-unidad="${u.n}"]`), avance(itemsDe(u))));
  }
  // página de unidad: estado de cada entrada
  if (VISTA === 'unidad' && U) {
    const pon = (k, t) => { const el = document.querySelector(`[data-estado="${k}"]`); if (el) el.textContent = t; };
    const cuenta = items => { const s = items.filter(it => estado(it.id) === 'sabida').length, r = items.filter(it => estado(it.id) === 'repaso').length, hoy = items.filter(toca).length;
      return !s && !r ? 'Sin empezar' : `${s} ya me ${s === 1 ? 'sale' : 'salen'} · ${r} en repaso · ${hoy} para hoy`; };
    pon('escucha', cuenta(U.frases)); pon('tarjetas', cuenta(U.palabras));
    const hd = U.dialogos.filter(d => est.dialogos[U.base + '-' + d.k]).length; pon('dialogos', hd ? `${hd} de ${U.dialogos.length} hechos` : 'Sin empezar');
    pon('prueba', est.prueba[U.base] != null ? `Mejor nota: ${est.prueba[U.base]} de 10` : 'Sin empezar'); pon('sonidos', 'Para escuchar');
  }

  // bingo (En clase, unidad 2): un cartón al azar
  const carton = document.getElementById('carton');
  if (carton) { const nuevo = () => { const n = []; while (n.length < 9) { const x = Math.floor(Math.random() * 21); if (!n.includes(x)) n.push(x); }
    carton.innerHTML = n.map(x => `<button>${x}</button>`).join(''); carton.querySelectorAll('button').forEach(b => b.onclick = () => b.classList.toggle('tachado')); };
    nuevo(); document.getElementById('otro').onclick = nuevo; }
})();
