// El mismo cielo — una estrella por cada día desde el primer mensaje (26-mar-2025), para Sara.
// Todo el contenido viene cifrado en datos/h.bin: sal (16) | iv (12) | AES-256-GCM, llave PBKDF2-SHA256 de 310 000
// iteraciones sobre los dígitos de la clave (la misma de siempre). La clave se pide siempre; no se guarda.
// Los textos y las cifras los arma herramientas/preparar.py; aquí solo se dibujan.
'use strict';
(() => {
  const $ = (s) => document.querySelector(s);
  const q = new URLSearchParams(location.search);
  const DEV = q.has('dev');            // solo en el sitio de prueba local: lee datos/dev.json sin cifrar
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = (n) => Number(n).toLocaleString('es-CO');
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const MES3 = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const COLOR = { ig: [255, 126, 182], wa: [94, 230, 160], tt: [111, 214, 255] };
  const RED = { ig: 'Instagram', wa: 'WhatsApp', tt: 'TikTok' };
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  // todas las horas se leen igual, «10:26 p. m.» (unas venían del chat como «22:26»)
  const hb = (h) => (/^\d{1,2}:\d{2}$/.test(h) ? `${h.split(':')[0] % 12 || 12}:${h.split(':')[1]} ${h.split(':')[0] < 12 ? 'a. m.' : 'p. m.'}` : h);

  // ---------- que todo se mueva suave (él, 4-dic: «está un poco robótica… quiero que todos los movimientos sean suaves») ----------
  // Nada aparece ni se va de golpe: lo que se muestra entra con una animación de CSS y lo que se va se desvanece antes de
  // esconderse. En las fotos de prueba (?saltar) y con «reducir movimiento», todo es instantáneo.
  const instante = () => reducido || q.has('saltar') || document.body.classList.contains('sin-anim');
  const suave = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);      // arranca y frena despacio
  const sale = (k) => 1 - Math.pow(1 - k, 3);                                            // frena despacio
  const hacia = (v, meta, dt, tau) => v + (meta - v) * (1 - Math.exp(-dt / tau));       // se acerca a la meta sin saltos
  const abierto = (el) => !el.hidden && !el.classList.contains('sale');
  function ver(el, si) {
    if (si) { clearTimeout(el._sale); el.classList.remove('sale'); el.hidden = false; return; }
    if (el.hidden || el.classList.contains('sale')) return;
    if (instante()) { el.hidden = true; return; }
    el.classList.add('sale');
    el._sale = setTimeout(() => { el.hidden = true; el.classList.remove('sale'); }, 420);
  }
  function cambiarTexto(el, txt) {                 // el texto viejo se desvanece y entra el nuevo
    clearTimeout(el._muda);
    if (el.textContent === txt && !el.classList.contains('muda')) return;
    if (instante() || !el.offsetParent) { el.textContent = txt; el.classList.remove('muda'); return; }
    el.classList.add('muda');
    el._muda = setTimeout(() => { el.textContent = txt; el.classList.remove('muda'); }, 300);
  }

  const entrada = $('#entrada'), form = $('#formClave'), campo = $('#clave'), aviso = $('#aviso'), boton = $('#abrir');
  const cielo = $('#cielo'), lienzo = $('#lienzo'), ctx = lienzo.getContext('2d');
  const relato = $('#relato'), tablero = $('#tablero'), saltarBtn = $('#saltar');
  const barra = $('#barra'), volverBtn = $('#volver'), pista = $('#pista');
  const ficha = $('#ficha');

  // ---------- la clave ----------
  // Si la señal falla un momento (en su A05s, al cambiar de wifi, 23-dic), se reintenta solo; y al volver a tocar «Abrir» se baja
  // otra vez: antes se quedaba con la descarga fallida y «vuelve a intentar» no servía hasta recargar.
  async function bajar(url, opciones) {
    for (let k = 0; ; k++) {
      try {
        const r = await fetch(url, opciones);
        if (!r.ok) throw new Error(url + ' ' + r.status);
        return await r.arrayBuffer();
      } catch (e) { if (k >= 3) throw e; await espera(600 * (k + 1)); }
    }
  }
  const pedir = (url, opciones) => { const p = bajar(url, opciones); p.catch(() => {}); return p; };
  let bin = DEV ? null : pedir('datos/h.bin', { cache: 'no-store' });

  async function descifrar(clave) {
    if (DEV) return (await fetch('datos/dev.json', { cache: 'no-store' })).json();
    const buf = new Uint8Array(await bin.catch(() => (bin = pedir('datos/h.bin', { cache: 'no-store' }))));
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave), 'PBKDF2', false, ['deriveKey']);
    const llave = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: buf.slice(0, 16), iterations: 310000, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const claro = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(16, 28) }, llave, buf.slice(28));
    return JSON.parse(new TextDecoder().decode(claro));
  }

  // ---------- su canción de fondo (él, 23-dic, chat 24) ----------
  // «Robot Voices – Lover», la que él hizo para la de Navidad, TAL CUAL, cifrada en datos/c.bin con la misma clave (mismo
  // formato que h.bin). Se empieza a bajar al abrir la página (11,8 MB: así llega mientras ella escribe la clave y pasa el
  // túnel); se abre con la clave y arranca cuando el túnel termina, con un fundido de entrada de 7 s. Suena siempre, en bucle:
  // dos <audio> que se turnan con un fundido cruzado de 5 s (el que él eligió para Navidad). Escribir la clave es el toque que
  // Chrome exige para que suene; si aun así no dejara, arranca con el siguiente toque en cualquier parte.
  const C_BIN = DEV ? 'datos/dev.mp3' : 'datos/c.bin';
  const cBin = pedir(C_BIN);
  const Musica = (() => {
    const FUNDIDO = 5, ENTRADA = 7, VOL = 1;
    let els = [], actual = 0, cruzando = false, quiere = false, sonando = false, entra = 0, entro = false, reloj = 0, dormida = false, abriendo = null, falla = '';
    const curva = (p) => p * p;                           // la entrada arranca despacito (el oído no oye lineal)
    function abrir(clave) {                            // con la clave recién escrita; no espera a nadie
      if (!abriendo) abriendo = (async () => {
        const buf = new Uint8Array(await cBin.catch(() => pedir(C_BIN)));
        let datos = buf;
        if (!DEV) {
          const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave), 'PBKDF2', false, ['deriveKey']);
          const llave = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: buf.subarray(0, 16), iterations: 310000, hash: 'SHA-256' },
            base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
          datos = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.subarray(16, 28) }, llave, buf.subarray(28));
        }
        const url = URL.createObjectURL(new Blob([datos], { type: 'audio/mpeg' }));
        els = [new Audio(url), new Audio(url)];
        els.forEach((e) => { e.preload = 'auto'; e.volume = 0; });
        if (quiere) tocar();
      })().catch((e) => { falla = String(e && e.message || e); });
      return abriendo;
    }
    function paso() {
      const a = els[actual], b = els[1 - actual], d = a.duration;
      let v = VOL;
      if (entra) { const p = Math.min(1, (performance.now() - entra) / (ENTRADA * 1000)); v = VOL * curva(p); if (p >= 1) entra = 0; }
      if (!isFinite(d) || !d) { a.volume = v; return; }
      const falta = d - a.currentTime;
      if (!cruzando && falta <= FUNDIDO) { cruzando = true; b.currentTime = 0; b.volume = 0; b.play().catch(() => {}); }
      if (cruzando) {                                  // potencia constante (coseno/seno), como en Navidad
        const p = Math.min(1, Math.max(0, 1 - falta / FUNDIDO));
        a.volume = v * Math.cos(p * Math.PI / 2); b.volume = v * Math.sin(p * Math.PI / 2);
        if (p >= 1 || a.ended) { a.pause(); a.volume = v; actual = 1 - actual; cruzando = false; }
      } else a.volume = v;
    }
    async function tocar() {
      if (!els.length || sonando) return;
      const quienes = cruzando ? els : [els[actual]];
      try { await Promise.all(quienes.map((e) => e.play())); }
      catch (e) {                                      // el navegador no dejó: con el siguiente toque, en cualquier parte
        quienes.forEach((x) => x.pause()); falla = 'sin permiso para sonar';
        const f = () => { removeEventListener('pointerdown', f, true); removeEventListener('keydown', f, true); tocar(); };
        addEventListener('pointerdown', f, true); addEventListener('keydown', f, true);
        return;
      }
      sonando = true; falla = '';
      if (!entro) { entro = true; entra = performance.now(); }   // el fundido de 7 s, solo la primera vez
      clearInterval(reloj); reloj = setInterval(paso, 40); paso();
    }
    function pausar() { sonando = false; clearInterval(reloj); els.forEach((e) => e.pause()); }
    // con la pestaña oculta se pausa (los relojes se frenan y el cruce fallaría) y sigue al volver
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && sonando) { pausar(); dormida = true; }
      else if (!document.hidden && dormida) { dormida = false; tocar(); }
    });
    return {
      abrir, FUNDIDO, ENTRADA,
      empezar() { quiere = true; return tocar(); },
      get estado() { return { lista: els.length > 0, sonando, cruzando, falla, vol: els.length ? +els[actual].volume.toFixed(2) : 0,
        t: els.length ? +els[actual].currentTime.toFixed(1) : 0, d: els.length ? els[0].duration : 0 }; },
      saltar(seg) { if (els[actual]) els[actual].currentTime = seg; },   // solo para la prueba: mirar el cruce del bucle
    };
  })();

  function avisar(t) {
    aviso.textContent = t;
    form.classList.remove('tiembla'); void form.offsetWidth; form.classList.add('tiembla');
  }

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const c = campo.value.replace(/\D/g, '');
    if (!c && !DEV) { avisar('Escribe la fecha, solo números'); return; }
    boton.disabled = true; boton.textContent = 'Abriendo…'; aviso.textContent = '';
    let datos;
    try { datos = await descifrar(c); } catch (e) {
      boton.disabled = false; boton.textContent = 'Abrir';
      avisar(e && e.name === 'OperationError' ? 'Casi… inténtalo otra vez' : 'No se pudo cargar, revisa el internet y vuelve a intentar 🙏');
      return;
    }
    campo.blur();
    Musica.abrir(c);                                   // la canción se abre mientras pasa el túnel
    empezar(datos);
  });

  // ---------- los datos, a la forma del cielo ----------
  let D, dias = [], porFecha = new Map(), grupos = [], maxN = 1, hasta = '', especiales = new Map();
  const fechaDe = (s) => { const [a, m, d] = s.split('-').map(Number); return { a, m, d }; };
  const larga = (s) => { const f = fechaDe(s); return `${f.d} de ${MESES[f.m - 1]} de ${f.a}`; };
  const quien = (x) => (x === 'S' ? 'Sara' : 'Isaac');   // él pidió los nombres (4-dic): con «tú/yo» se confundía

  function preparar(datos) {
    D = datos; leerVisto();
    // solo en la prueba local (?dev&rondas=N): repite las rondas hasta N, para ver el corazón con más preguntas
    if (DEV && Number(q.get('rondas')) > 0 && D.juego.length) {
      const n = Number(q.get('rondas')), j = D.juego;
      D.juego = Array.from({ length: n }, (_, k) => j[k % j.length]);
    }
    hasta = Object.values(D.hasta).sort().pop().slice(0, 10);
    for (const e of D.especiales) {
      if (!especiales.has(e.fecha)) especiales.set(e.fecha, []);
      especiales.get(e.fecha).push(e);
    }
    let ac = { ig: 0, wa: 0, tt: 0 };
    D.dias.forEach(([f, ig, wa, tt], i) => {
      ac = { ig: ac.ig + ig, wa: ac.wa + wa, tt: ac.tt + tt };
      const d = { f, ig, wa, tt, n: ig + wa + tt, i, ac, esp: especiales.get(f) || null, gu: (D.guinos || {})[f] || null };
      dias.push(d); porFecha.set(f, d);
      maxN = Math.max(maxN, d.n);
    });
    // L · después del último día, el cielo sigue apagado hasta D.enero.hasta; una estrella late con su cuenta (llega) y
    // otra es apenas más tibia (tibia)
    if (D.enero) {
      const e = D.enero, un = 864e5;
      for (let t = Date.parse(dias[dias.length - 1].f + 'T12:00:00Z') + un; ; t += un) {
        const f = new Date(t).toISOString().slice(0, 10);
        if (f > e.hasta) break;
        const d = { f, ig: 0, wa: 0, tt: 0, n: 0, i: dias.length, ac, esp: null, gu: null, llega: f === e.llega, tibia: f === e.tibia };
        dias.push(d); porFecha.set(f, d);
      }
    }
    // los días de antes del primer mensaje (la estrella cero, el cumpleaños de Rubén) van juntos en «antes»
    const antes = D.especiales.filter((e) => e.fecha < D.inicio)
      .map((e) => ({ f: e.fecha, ig: 0, wa: 0, tt: 0, n: 0, i: -1, ac: { ig: 0, wa: 0, tt: 0 }, esp: especiales.get(e.fecha), antes: true }));
    antes.forEach((d) => porFecha.set(d.f, d));
    grupos = [{ clave: 'antes', etiqueta: 'Antes', dias: antes }];
    for (const d of dias) {
      const k = d.f.slice(0, 7);
      if (grupos[grupos.length - 1].clave !== k) {
        const f = fechaDe(d.f);
        grupos.push({ clave: k, etiqueta: `${MES3[f.m - 1]} ${String(f.a).slice(2)}`, dias: [] });
      }
      grupos[grupos.length - 1].dias.push(d);
    }
    // dentro de cada mes, espiral de girasol: el día 1 al centro, los demás hacia afuera, parejos
    grupos.forEach((g, gi) => {
      const n = Math.max(g.dias.length, 2), al = azar(gi + 7), giro = al() * 6.2832;  // un solo giro por mes: si no, se pierde lo parejo
      g.dias.forEach((d, k) => {
        const r = Math.sqrt((k + 1.2) / (n + 1.2)), th = giro + k * 2.399963;   // +1.2: que el día 1 y el 2 no queden pegados
        d.ux = r * Math.cos(th) + (al() - 0.5) * 0.03; d.uy = r * Math.sin(th) + (al() - 0.5) * 0.03;
        d.fase = al() * 6.28; d.g = gi;
      });
    });
  }

  // ---------- N · vibración corta en los momentos grandes (Android Chrome; en el PC no hace nada) ----------
  const vib = (p) => { try { if (!instante() && navigator.vibrate) navigator.vibrate(p); } catch (e) { /* sin vibración */ } };

  // ---------- O · sonido suave hecho por la página (Web Audio, sin archivos). APAGADO desde el 23-dic (chat 24): él quitó el
  // botón ♪ y ahora suena su canción siempre. Si quiere estos tintineos encima de la canción: Son.on = true y crear Son.ctx
  // en el envío de la clave (es el toque que lo permite) ----------
  const Son = { ctx: null, on: false };
  const ESCALA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];      // pentatónica de do: nunca desafina
  function nota(f, cuando = 0, dur = 1.6, vol = 0.12) {
    if (!Son.on || !Son.ctx) return;
    const c = Son.ctx, t = c.currentTime + cuando;
    for (const [m, v] of [[1, 1], [2.01, 0.28], [3.02, 0.1]]) {         // un tintineo: la nota y dos armónicos que se apagan antes
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = f * m;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur / m);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur / m + 0.05);
    }
  }
  const tintineo = (k) => nota(ESCALA[((k % ESCALA.length) + ESCALA.length) % ESCALA.length]);
  const acorde = () => { [0, 2, 4, 5].forEach((k, i) => nota(ESCALA[k], i * 0.09, 2.2, 0.09)); };
  const grave = () => nota(261.63, 0, 1.2, 0.08);

  // ---------- C · la luna de cada noche (fase calculada, sin internet: luna nueva de referencia 6-ene-2000 18:14 UTC) ----------
  function luna(fecha) {
    const [a, m, d] = fecha.split('-').map(Number);
    const t = Date.UTC(a, m - 1, d, 2, 0) + 24 * 3600e3;               // esa noche, 9 p. m. en Colombia (2:00 UTC del día siguiente)
    const edad = ((((t - Date.UTC(2000, 0, 6, 18, 14)) / 86400e3) / 29.530588853) % 1 + 1) % 1;
    const luz = (1 - Math.cos(2 * Math.PI * edad)) / 2;
    const nombre = edad < 0.034 || edad > 0.966 ? 'luna nueva' : edad < 0.216 ? 'luna creciente' : edad < 0.284 ? 'cuarto creciente'
      : edad < 0.466 ? 'gibosa creciente' : edad < 0.534 ? 'luna llena' : edad < 0.716 ? 'gibosa menguante'
        : edad < 0.784 ? 'cuarto menguante' : 'luna menguante';
    // la parte iluminada: medio círculo del lado de la luz + el terminador (una elipse de ancho |cos|)
    const r = 13, rx = Math.abs(Math.cos(2 * Math.PI * edad)) * r, crece = edad < 0.5, creciente = luz < 0.5;
    const borde = crece ? 1 : 0, term = crece ? (creciente ? 0 : 1) : (creciente ? 1 : 0);
    const svg = `<svg viewBox="-15 -15 30 30" aria-hidden="true"><circle r="${r}" fill="#2a2c4a"/>` +
      (luz > 0.02 ? `<path fill="#f4efd8" d="M0 ${-r}A${r} ${r} 0 0 ${borde} 0 ${r}A${rx.toFixed(2)} ${r} 0 0 ${term} 0 ${-r}Z"/>` : '') + '</svg>';
    return { edad, luz, nombre, svg };
  }

  function azar(s) { // mulberry32: el mismo cielo cada vez
    return () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // ---------- el lienzo ----------
  let W = 0, H = 0, dpr = 1, R = 20;
  const vista = { s: 1, x: 0, y: 0 };            // transformación actual (zoom)
  let anim = null, zoomG = -1, visibleHasta = -2, tiempo0 = performance.now(), seleccion = null, foco = null;
  let selT = 0, selVieja = null, selViejaT = 0, tAnt = 0, velo = 0, luzCorazon = 0, luzNombres = 1;
  // A · el cielo se corre al inclinar el teléfono (en el PC, con el mouse): las estrellas más que el fondo, como una ventana.
  // La posición «de reposo» se va acomodando sola a como ella tenga el teléfono, así nunca queda torcido.
  // 9-dic (chat 20): en su A05s no se movía. Chrome de Android saca `deviceorientation` del giroscopio, y si el teléfono no
  // lo tiene el evento llega vacío (gamma null) o no llega: entonces se calcula la inclinación con la gravedad del
  // acelerómetro (`devicemotion`), que tienen todos. En el teléfono se corre más (12 px no se notaban en una pantalla chica).
  const TOQUE = matchMedia('(pointer: coarse)').matches;
  const PAR = TOQUE ? 22 : 12;                     // cuánto se corre, como mucho, en px
  const GRADOS = TOQUE ? 16 : 22;                  // cuánto hay que inclinar para llegar al tope
  const par = { x: 0, y: 0, mx: 0, my: 0, g0: null, b0: null, fuente: '', n: 0, gx: null, gy: null, gz: null };
  function inclinar(g, b, fuente) {
    if (par.fuente && par.fuente !== fuente) return;   // se queda con el primero que funcione
    par.fuente = fuente; par.n++;
    if (par.g0 == null) { par.g0 = g; par.b0 = b; }
    par.g0 += (g - par.g0) * 0.002; par.b0 += (b - par.b0) * 0.002;   // el reposo se acomoda solo (~8 s)
    par.mx = Math.max(-1, Math.min(1, (g - par.g0) / GRADOS));
    par.my = Math.max(-1, Math.min(1, (b - par.b0) / GRADOS));
  }
  addEventListener('deviceorientation', (e) => {
    if (e.gamma == null || e.beta == null) return;
    inclinar(e.gamma, e.beta, 'giroscopio');
  });
  addEventListener('devicemotion', (e) => {
    const a = e.accelerationIncludingGravity;
    if (!a || a.x == null || a.y == null || a.z == null) return;
    if (par.fuente === 'giroscopio') return;
    // el acelerómetro tiembla con la mano: se suaviza antes de sacar los ángulos
    if (par.gx == null) { par.gx = a.x; par.gy = a.y; par.gz = a.z; }
    par.gx += (a.x - par.gx) * 0.15; par.gy += (a.y - par.gy) * 0.15; par.gz += (a.z - par.gz) * 0.15;
    const g = Math.atan2(-par.gx, par.gz) * 180 / Math.PI, b = Math.atan2(par.gy, par.gz) * 180 / Math.PI;
    // si en el primer medio segundo ya llegó el giroscopio, este no se usa; si no, se queda el acelerómetro
    if (!par.fuente && performance.now() - tiempo0 < 600) return;
    inclinar(g, b, 'acelerómetro');
  });
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !W) return;
    par.mx = Math.max(-1, Math.min(1, (e.clientX / W - 0.5) * 2));
    par.my = Math.max(-1, Math.min(1, (e.clientY / H - 0.5) * 2));
  });

  function medir() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = cielo.clientWidth; H = cielo.clientHeight;
    lienzo.width = Math.round(W * dpr); lienzo.height = Math.round(H * dpr);
    const cols = W > H * 1.15 ? 6 : 4, filas = Math.ceil(grupos.length / cols);
    const arriba = 64, abajo = 150, cw = W / cols, ch = (H - arriba - abajo) / filas, al = azar(99);
    R = Math.min(cw, ch) * 0.36;
    grupos.forEach((g, i) => {
      const c = i % cols, f = Math.floor(i / cols);
      g.cx = cw * (c + 0.5) + (al() - 0.5) * cw * 0.16;
      g.cy = arriba + ch * (f + 0.5) + (al() - 0.5) * ch * 0.12;
      g.r = g.clave === 'antes' ? R * 0.45 : R;
    });
    if (zoomG >= 0) Object.assign(vista, objetivo(zoomG)); else if (enReto()) Object.assign(vista, base());
  }

  function objetivo(gi) {
    const g = grupos[gi], alto = H - 64 - (BU ? altoReto() + 12 : GU ? 150 : 40), rz = Math.min(W * 0.42, alto * 0.42);
    const s = rz / g.r;
    return { s, x: W / 2 - g.cx * s, y: 64 + alto * 0.46 - g.cy * s };
  }

  // F, G y H: con su panel abajo, el cielo entero se encoge lo justo para que no le tape la última fila de meses
  const enReto = () => !!(BU || PA || (OR && OR.camino));
  const altoReto = () => (reto.hidden || reto.classList.contains('sale') ? 40 : (parseFloat(reto.style.height) || reto.offsetHeight) + 26);   // si va cambiando de alto, el alto al que va
  function base() {
    if (!enReto()) return { s: 1, x: 0, y: 0 };
    const s = Math.min(1, (H - 64 - altoReto()) / (H - 64 - 130));
    return { s, x: (W / 2) * (1 - s), y: 64 * (1 - s) };
  }

  const pos = (d) => { const g = grupos[d.g]; return [g.cx + d.ux * g.r, g.cy + d.uy * g.r]; };

  function radio(d) {
    const base = d.n ? 1.1 + 2.5 * Math.sqrt(Math.log10(1 + d.n) / Math.log10(1 + maxN)) : d.llega ? 2.6 : 0.9;
    return (d.esp ? base + 1.2 : base) * Math.min(Math.max(vista.s * 0.42, 1), 4.2);
  }

  function color(d) {
    if (!d.n) return [210, 214, 255];
    const c = [0, 0, 0];
    for (const r of ['ig', 'wa', 'tt']) for (let k = 0; k < 3; k++) c[k] += COLOR[r][k] * d[r] / d.n;
    return c.map((v) => Math.round(v * 0.75 + 255 * 0.25));
  }

  function dibujar(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // estrellitas de fondo, quietas
    const al = azar(3);
    ctx.fillStyle = '#ffffff';
    const fx = par.x * 0.3, fy = par.y * 0.3;      // A · el fondo se corre poco (está lejos)
    for (let k = 0; k < 140; k++) { ctx.globalAlpha = 0.05 + al() * 0.12; ctx.fillRect(al() * W + fx, al() * H + fy, 1, 1); }
    ctx.globalAlpha = 1;
    if (TN) { dibujarTunel(t); return; }
    ctx.translate(par.x, par.y);                   // A · las estrellas y los meses, con toda la profundidad
    const ahora = t + tiempo0;
    const nace = (d) => (d.tv ? sale(Math.max(0, Math.min((ahora - d.tv) / 900, 1))) : 1);    // cada estrella nace despacio, no de golpe
    // nombres de los meses (solo en el cielo entero): aparecen con su primera estrella y se apagan al acercar
    if (vista.s < 1.6 && !abierto(finalEl)) {
      ctx.font = '11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#b9b3d6';
      const base = Math.max(0, 1 - (vista.s - 1) * 1.6) * 0.7 * luzNombres;
      grupos.forEach((g) => {
        if (g.dias.length && (g.clave === 'antes' ? visibleHasta >= -1 : g.dias[0].i <= visibleHasta)) {
          ctx.globalAlpha = base * nace(g.dias[0]) * g.luz;
          ctx.fillText(g.etiqueta, g.cx * vista.s + vista.x, (g.cy + g.r + 13) * vista.s + vista.y);
        }
      });
      ctx.globalAlpha = 1;
    }
    for (const g of grupos) for (const d of g.dias) {
      if (d.antes ? visibleHasta < -1 : d.i > visibleHasta) continue;
      estrella(d, t, g.luz, nace(d));
    }
    if (OR && OR.camino) dibujarCamino();          // G · el camino entre las seis
    const late = BU && BU.senala ? BU.meta : PA && PA.p ? porFecha.get(PA.p.primera.fecha) : null;
    if (SE) dibujarSenal(ahora);                   // la ayuda señala un mes o una estrella
    if (late) latido(late, ahora);                 // F · la que se señala · H · la primera vez
    if (HI) dibujarHilo();                         // D · el hilo, encima de las estrellas que une
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // el juego: un velo oscuro tapa los meses (para que el corazón no quede encima de ellos) y la estrella de la frase
    // se enciende encima del velo; al salir del juego, el velo y el corazón se desvanecen
    if (velo > 0.004) {
      ctx.fillStyle = `rgba(5,6,26,${velo})`; ctx.fillRect(0, 0, W, H);
      if (seleccion && J && J.activo) { ctx.translate(par.x, par.y); estrella(seleccion, t, 1, 1); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    }
    if (J && D.juego && D.juego.length && luzCorazon > 0.004) dibujarCorazon(t);
  }

  function estrella(d, t, luz, nacida) {   // luz: cuánto brilla su mes · nacida: 0 → 1 al aparecer
    const ahora = t + tiempo0, [px, py] = pos(d);
    let x = px * vista.s + vista.x, y = py * vista.s + vista.y, r = radio(d);
    if (foco && foco.d === d) {     // la estrella de la que se está hablando: grande en el centro, y luego vuela a su sitio
      const k = foco.vuela ? Math.min((ahora - foco.vuela) / 1600, 1) : 0, e = suave(k);
      x = W / 2 + (x - W / 2) * e; y = H * 0.3 + (y - H * 0.3) * e; r = 7 + (r - 7) * e;
      if (k >= 1) foco = null;
    }
    if (x < -20 || y < -20 || x > W + 20 || y > H + 20) return;
    r *= 0.35 + 0.65 * nacida;
    const [cr, cg, cb] = d.llega ? [255, 196, 214] : d.tibia ? [255, 228, 196] : color(d);
    let a = d.n || d.antes ? 0.75 + 0.25 * Math.sin(t / 900 + d.fase) : 0.16;
    if (d.f > hasta && !d.antes) a = d.llega ? 0.6 + 0.35 * Math.sin(ahora / 520) : d.tibia ? 0.15 : 0.08;
    a *= luz * nacida * (d.mm == null ? 1 : d.mm);
    if (d.llega) {                                   // L · la que late: un halo que respira con ella
      const h = r * (5 + 1.5 * Math.sin(ahora / 520)), gr = ctx.createRadialGradient(x, y, 0, x, y, h);
      gr.addColorStop(0, `rgba(255,170,200,${0.8 * a})`); gr.addColorStop(1, 'rgba(255,170,200,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, h, 0, 6.2832); ctx.fill();
    }
    if (d.mk > 0.01) {                               // F · cerca de la que busca · H · los días de la palabra
      const h = 6 + 14 * d.mk * Math.min(Math.max(vista.s, 0.8), 2.2);
      ctx.globalAlpha = Math.min(1, 0.25 + 0.75 * d.mk) * luz * nacida; ctx.drawImage(PA ? HALO.oro : HALO.fuego, x - h, y - h, 2 * h, 2 * h); ctx.globalAlpha = 1;
    }
    if (d.esp) {
      const h = r * (4.2 + Math.sin(t / 700 + d.fase)), gr = ctx.createRadialGradient(x, y, 0, x, y, h);
      gr.addColorStop(0, `rgba(255,224,138,${0.55 * a})`); gr.addColorStop(1, 'rgba(255,224,138,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, h, 0, 6.2832); ctx.fill();
    }
    if (d.gu) simbolo(d.gu.tipo, x, y, r, a, t + d.fase * 1000);
    ctx.fillStyle = `rgba(${cr},${cg},${cb},${a})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
    // el aro de la estrella escogida: se cierra suave al tocarla y se desvanece al soltarla
    const aro = d === seleccion ? sale(Math.min((ahora - selT) / 500, 1)) : d === selVieja ? 1 - Math.min((ahora - selViejaT) / 350, 1) : 0;
    if (aro > 0) {
      ctx.strokeStyle = `rgba(255,255,255,${0.9 * aro})`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, r + 6 + 10 * (1 - aro), 0, 6.2832); ctx.stroke();
    }
  }

  // A · el símbolo de cada página que ella ya recibió, alrededor de su estrella (la estrella hace de centro)
  function simbolo(tipo, x, y, r, a, t) {
    const s = Math.min(Math.max(r, 1.6), 9);
    ctx.save(); ctx.translate(x, y);
    if (tipo === 'flor' || tipo === 'petalos') {          // flor amarilla / flor rosada que gira despacito
      const n = tipo === 'flor' ? 8 : 6, giro = tipo === 'petalos' ? t / 6000 : 0;
      ctx.fillStyle = tipo === 'flor' ? `rgba(255,214,64,${a})` : `rgba(255,158,196,${a})`;
      for (let k = 0; k < n; k++) {
        ctx.save(); ctx.rotate(giro + k * 6.2832 / n);
        ctx.beginPath(); ctx.ellipse(0, -s * 1.9, s * 0.75, s * 1.15, 0, 0, 6.2832); ctx.fill();
        ctx.restore();
      }
    } else if (tipo === 'globo') {                         // un globo de WhatsApp arriba a la derecha
      const w = s * 3.4, h = s * 2.3, bx = s * 1.2, by = -s * 1.4 - h;
      ctx.fillStyle = `rgba(94,230,160,${a * 0.9})`;
      ctx.beginPath(); ctx.roundRect(bx, by, w, h, s * 0.7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(bx + s * 0.4, by + h - 0.5); ctx.lineTo(bx - s * 0.2, by + h + s * 0.7); ctx.lineTo(bx + s * 1.3, by + h - 0.5); ctx.fill();
      ctx.fillStyle = `rgba(5,6,26,${a * 0.8})`;
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(bx + w * (0.28 + 0.22 * k), by + h / 2, s * 0.24, 0, 6.2832); ctx.fill(); }
    } else if (tipo === 'navidad') {                       // una llamita que titila, arriba a la derecha
      const fx = s * 1.6, fy = -s * 2.2, h = s * (1.9 + 0.25 * Math.sin(t / 180)), w = s * 0.85;
      const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, h * 1.8);
      g.addColorStop(0, `rgba(255,200,110,${0.45 * a})`); g.addColorStop(1, 'rgba(255,200,110,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(fx, fy, h * 1.8, 0, 6.2832); ctx.fill();
      ctx.fillStyle = `rgba(255,214,130,${a})`;
      ctx.beginPath(); ctx.moveTo(fx, fy - h); ctx.quadraticCurveTo(fx + w, fy, fx, fy + h * 0.45); ctx.quadraticCurveTo(fx - w, fy, fx, fy - h); ctx.fill();
    } else if (tipo === 'historia') {                      // el aro de una historia
      const g = ctx.createLinearGradient(-s * 2.4, s * 2.4, s * 2.4, -s * 2.4);
      g.addColorStop(0, `rgba(255,190,90,${a})`); g.addColorStop(0.5, `rgba(255,90,140,${a})`); g.addColorStop(1, `rgba(190,110,255,${a})`);
      ctx.strokeStyle = g; ctx.lineWidth = Math.max(1, s * 0.45);
      ctx.beginPath(); ctx.arc(0, 0, s * 2.3, 0, 6.2832); ctx.stroke();
    }
    ctx.restore();
  }

  function bucle(t) {
    const dt = Math.min(Math.max(t - (tAnt || t), 0), 100); tAnt = t;
    const ya = instante();
    // lo que cambia de a poco: cuánto brilla cada mes (los otros se apagan al acercar uno), el velo y el corazón del juego
    for (let i = 0; i < grupos.length; i++) {
      const g = grupos[i], meta = zoomG < 0 || zoomG === i ? 1 : 0.22;
      g.luz = ya || g.luz == null ? meta : hacia(g.luz, meta, dt, 260);
    }
    const jugando = !!(J && J.activo), oscuro = jugando || !!(OR && !OR.camino);
    velo = ya ? (oscuro ? 0.84 : 0) : hacia(velo, oscuro ? 0.84 : 0, dt, 300);
    brillos(dt, ya);
    luzCorazon = ya ? (jugando ? 1 : 0) : hacia(luzCorazon, jugando ? 1 : 0, dt, jugando ? 300 : 450);
    const habla = relato.childElementCount > 0 && !relato.querySelector('.sale');
    luzNombres = ya ? (habla ? 0 : 1) : hacia(luzNombres, habla ? 0 : 1, dt, 350);
    const quieto = ya || TN;                     // en el túnel y en las fotos de prueba, quieto
    par.x = quieto ? 0 : hacia(par.x, -par.mx * PAR, dt, 380);
    par.y = quieto ? 0 : hacia(par.y, -par.my * PAR, dt, 380);
    if (anim) {
      const k = Math.min((t - anim.t0) / anim.dur, 1), e = suave(k);
      vista.s = anim.de.s + (anim.a.s - anim.de.s) * e;
      vista.x = anim.de.x + (anim.a.x - anim.de.x) * e;
      vista.y = anim.de.y + (anim.a.y - anim.de.y) * e;
      if (k >= 1) anim = null;
    }
    dibujar(t - tiempo0);
    requestAnimationFrame(bucle);
  }

  function irA(a, dur = 1100) {
    anim = { t0: performance.now(), dur: instante() ? 1 : dur, de: { ...vista }, a };
  }

  // ---------- el túnel (idea de él): los mensajes vienen de lejos y atraviesan la pantalla, del más reciente al primero ----------
  // Cada globo es un mensaje real (día, red, quién, largo) sin su texto; legibles solo las frases ya revisadas (preparar.py).
  // La cámara viaja hacia atrás en el tiempo: lo que tiene delante es más viejo. La posición de cada globo en el viaje es
  // mitad por cantidad de mensajes y mitad por calendario: los meses vacíos pasan volando y los llenos duran.
  let TN = null;
  const PROF = 0.02, PROF_LEG = 0.12;   // ventana de profundidad (fracción del viaje); legibles, más lenta

  function prepararTunel() {
    const t = D.tunel, b = atob(t.globos), u8 = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i);
    const v16 = new Uint16Array(u8.buffer);
    const tope = Number(q.get('tope')) || 0, paso0 = tope && tope < v16.length ? v16.length / tope : 1;   // &tope=N: medir con menos
    const n = Math.floor(v16.length / paso0), v = new Uint16Array(n);
    for (let i = 0; i < n; i++) v[i] = v16[Math.floor(i * paso0)];
    const nd = (porFecha.get(hasta) || dias[dias.length - 1]).i + 1;
    const cuenta = new Uint32Array(nd + 1), ini = new Int32Array(nd + 1).fill(-1);   // ini: el primer globo de cada día
    for (let i = 0; i < n; i++) { const d = v[i] & 1023; cuenta[d]++; if (ini[d] < 0) ini[d] = i; }
    const s = new Float32Array(n), X = new Float32Array(n), Y = new Float32Array(n), al = azar(42);
    let j0 = 0;
    for (let i = 0; i < n; i++) {
      const d = v[i] & 1023;
      if (i === 0 || d !== (v[i - 1] & 1023)) j0 = i;
      s[i] = 0.5 * ((i + 1) / (n + 1)) + 0.5 * ((d + (i - j0 + 0.5) / cuenta[d]) / nd);
      // un anillo alrededor del centro (el centro queda para lo legible): ella por la mitad izquierda, él por la derecha
      const ang = ((v[i] >> 12) & 1 ? Math.PI / 2 : -Math.PI / 2) + (al() * 0.94 + 0.03) * Math.PI, rho = 0.62 + 0.55 * al();
      X[i] = rho * Math.cos(ang); Y[i] = rho * Math.sin(ang) * 0.95;
    }
    const sDe = (p, dia) => (p <= 0 ? 0.5 * (0.5 / (n + 1)) + 0.5 * ((dia + 0.5) / nd) : p >= n ? s[n - 1] + 1e-4 : (s[p - 1] + s[p]) / 2);
    const leg = t.legibles.map((x) => ({ ...x, s: sDe(x.p, x.dia), X: (x.q === 'S' ? -1 : 1) * (0.12 + 0.3 * al()), Y: (al() * 2 - 1) * 0.45 }));
    const ultimo = { ...t.ultimo, s: s[n - 1] + 2e-4, X: (t.ultimo.q === 'S' ? -1 : 1) * 0.22, Y: 0.05, ultimo: true };
    leg.push(ultimo);
    return {
      n, v, s, X, Y, leg, nd, ultimo, primero: t.primero, seg: (t.segundos || 14) * 1000, cuenta, ini, cifras: '',
      cam0: ultimo.s + PROF_LEG * 0.2, cam: ultimo.s + PROF_LEG * 0.2, paso: 1, visto: new Uint8Array(n),
      frames: 0, dts: [], tAnt: 0, legVistos: new Set(), sprites: new Map(), titulo: '', tTitulo: 0, diaAnt: -1, llega: 0,
    };
  }

  // globos pre-dibujados (rápido: el teléfono solo los escala). Clave: red·quién·largo.
  const BASE = [[42, 42], [46, 26], [64, 26], [96, 30], [132, 44], [170, 58], [200, 72]];
  function sprite(red, ella, largo) {
    const k = red * 16 + ella * 8 + largo;
    if (TN.sprites.has(k)) return TN.sprites.get(k);
    const [w, h] = BASE[largo], c = document.createElement('canvas'), x = c.getContext('2d'), e = 2;
    c.width = (w + 8) * e; c.height = (h + 8) * e; x.scale(e, e); x.translate(4, 4);
    const [r, g, b] = COLOR[['ig', 'wa', 'tt'][red]];
    x.fillStyle = ella ? `rgb(${r * 0.55 | 0},${g * 0.55 | 0},${b * 0.55 | 0})` : `rgb(${r * 0.8 | 0},${g * 0.8 | 0},${b * 0.8 | 0})`;
    x.beginPath(); x.roundRect(0, 0, w, h, Math.min(12, h / 2)); x.fill();
    x.fillStyle = 'rgba(255,255,255,.55)';
    if (largo === 0) {                                   // una foto o un video
      x.beginPath(); x.moveTo(8, h - 9); x.lineTo(18, h - 22); x.lineTo(26, h - 13); x.lineTo(31, h - 18); x.lineTo(36, h - 9); x.fill();
      x.beginPath(); x.arc(30, 12, 4, 0, 6.2832); x.fill();
    } else {                                             // el texto, borroso: rayitas
      const filas = Math.max(1, Math.round((h - 14) / 14)), al = azar(k);
      for (let f = 0; f < filas; f++) {
        const lw = (w - 20) * (f === filas - 1 && filas > 1 ? 0.45 + al() * 0.4 : 0.75 + al() * 0.25);
        x.beginPath(); x.roundRect(10, 9 + f * 14, Math.max(lw, 8), 7, 3.5); x.fill();
      }
    }
    TN.sprites.set(k, c);
    return c;
  }

  function spriteTexto(g) {          // un globo legible: con su texto, hasta 3 renglones
    if (g.sp) return g.sp;
    const c = document.createElement('canvas'), x = c.getContext('2d'), e = 2, fs = 15, maxw = 230;
    x.font = `${fs}px system-ui, sans-serif`;
    const palabras = (g.t || '').split(/\s+/), lineas = [];
    let l = '';
    for (const p of palabras) { const pr = l ? l + ' ' + p : p; if (x.measureText(pr).width > maxw && l) { lineas.push(l); l = p; } else l = pr; }
    if (l) lineas.push(l);
    if (lineas.length > 3) { lineas.length = 3; lineas[2] = lineas[2].replace(/\s*\S*$/, '') + '…'; }
    const w = Math.max(60, Math.min(maxw, Math.max(...lineas.map((z) => x.measureText(z).width)))) + 24, h = lineas.length * 20 + 18;
    c.width = (w + 8) * e; c.height = (h + 8) * e;
    const y = c.getContext('2d'); y.scale(e, e); y.translate(4, 4);
    const [r, gg, b] = COLOR[g.r];
    y.fillStyle = g.q === 'S' ? `rgb(${r * 0.45 | 0},${gg * 0.45 | 0},${b * 0.45 | 0})` : `rgb(${r * 0.62 | 0},${gg * 0.62 | 0},${b * 0.62 | 0})`;
    y.beginPath(); y.roundRect(0, 0, w, h, 14); y.fill();
    y.strokeStyle = 'rgba(255,255,255,.35)'; y.lineWidth = 1; y.stroke();
    y.fillStyle = '#fff'; y.font = `${fs}px system-ui, sans-serif`; y.textBaseline = 'top';
    lineas.forEach((z, k) => y.fillText(z, 12, 9 + k * 20));
    g.sp = c; g.w = w + 8; g.h = h + 8;
    return c;
  }

  const escala = (z) => 0.08 / (z + 0.06);                // perspectiva: lejos chiquito, al pasar grande
  const escalaL = (z) => 0.22 / (z + 0.11);             // los legibles: más grandes, para alcanzar a leerlos
  const opac = (z) => Math.min(1, (1 - z) / 0.18) * Math.min(1, z / 0.05);

  function dibujarTunel() {
    const T_ = TN, cx = W / 2, cy = H * 0.42, R0 = Math.min(W, H) * 0.5;
    // la ventana de globos que tiene delante: s entre cam-PROF y cam (búsqueda binaria; están en orden)
    const busca = (x) => { let a = 0, b = T_.n; while (a < b) { const m = (a + b) >> 1; if (T_.s[m] < x) a = m + 1; else b = m; } return a; };
    const i0 = busca(T_.cam - PROF), i1 = busca(T_.cam);
    let dib = 0;
    for (let i = i0 - (i0 % T_.paso); i < i1; i += T_.paso) {
      if (i < i0) continue;
      const z = (T_.cam - T_.s[i]) / PROF, sc = escala(z), a = opac(z);
      if (a <= 0.01) continue;
      const vv = T_.v[i], sp = sprite((vv >> 10) & 3, (vv >> 12) & 1, vv >> 13), w = sp.width / 2 * sc, h = sp.height / 2 * sc;
      const x = cx + T_.X[i] * R0 * sc * 1.6, y = cy + T_.Y[i] * R0 * sc * 1.3;
      if (x + w / 2 < 0 || x - w / 2 > W || y + h / 2 < 0 || y - h / 2 > H) continue;
      ctx.globalAlpha = a * 0.6;
      ctx.drawImage(sp, x - w / 2, y - h / 2, w, h);
      T_.visto[i] = 1; dib++;
    }
    T_.maxDib = Math.max(T_.maxDib || 0, dib);
    // los legibles, encima (viajan en una ventana más honda: se alcanzan a leer un poquito más)
    for (const g of T_.leg) {
      const z = (T_.cam - g.s) / PROF_LEG;
      if (z <= 0 || z >= 1) continue;
      const sc = escalaL(z), a = opac(z);
      const sp = g.t ? spriteTexto(g) : sprite(['ig', 'wa', 'tt'].indexOf(g.r), g.q === 'S' ? 1 : 0, g.largo ?? 3);   // ?? y no ||: largo 0 es una foto o video (con || salía como texto con una rayita, 23-dic)
      const w = (g.t ? g.w : sp.width / 2) * sc, h = (g.t ? g.h : sp.height / 2) * sc;
      const x = cx + g.X * R0 * sc * 1.6, y = cy + g.Y * R0 * sc * 1.3;
      ctx.globalAlpha = a;
      ctx.drawImage(sp, x - w / 2, y - h / 2, w, h);
      if (g.t && sc > 0.8 && !g.ultimo) T_.legVistos.add(g.p);
    }
    // el primer mensaje de todos: llega al final y se queda quieto, arriba, donde va a nacer la primera estrella
    const p = T_.primero;
    if (p) {
      const llegada = Math.max(0, 1 - T_.cam / (PROF_LEG * 2));   // 0 → 1 en el último tramo del viaje
      if (llegada > 0) {
        const sp = spriteTexto(p), enc = T_.llega ? Math.max(0, 1 - (performance.now() - T_.llega) / 900) : 1;
        const sc = (0.15 + 0.85 * llegada * llegada) * (0.15 + 0.85 * enc);
        const w = p.w * sc, h = p.h * sc, y = cy + (H * 0.3 - cy) * llegada;
        ctx.globalAlpha = Math.min(1, llegada * 2) * (T_.llega ? enc : 1);
        ctx.drawImage(sp, cx - w / 2, y - h / 2, w, h);
        if (T_.llega && enc < 0.5) {                     // se encoge hasta volverse la estrella
          ctx.globalAlpha = 1 - enc * 2; ctx.fillStyle = 'rgb(255,214,232)';
          ctx.beginPath(); ctx.arc(cx, H * 0.3, 7, 0, 6.2832); ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  function tunel() {
    TN = prepararTunel();
    ver(tablero, true); ver(saltarBtn, true); relato.innerHTML = '';
    const tf = q.get('tunel');                            // ?tunel=0.3: congelado en ese punto del viaje (para la foto)
    const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
    const ult = TN.ultimo;
    contar(dias[Math.min(ult.dia, dias.length - 1)]);
    $('#fechaCorre').textContent = `${ult.fecha} · ${ult.hora}`;
    return new Promise((res) => {
      let t0 = 0;
      const pausa = reducido ? 0 : 1300;
      const paso = (ts) => {
        if (!TN) return;
        if (!t0) t0 = ts;
        if (TN.tAnt) { const dt = ts - TN.tAnt; TN.dts.push(dt); TN.frames++; }
        TN.tAnt = ts;
        // si el teléfono no da (cuadros de más de 26 ms seguidos), se dibuja 1 de cada 2, 4, 8 globos
        // (dos tramos de 30 cuadros lentos seguidos; el arranque no cuenta: ahí se pre-dibujan los globos)
        if (TN.frames > 30 && TN.frames % 30 === 0 && TN.paso < 8) {
          const lento = TN.dts.slice(-30).sort((a, b) => a - b)[15] > 26;
          TN.lentos = lento ? (TN.lentos || 0) + 1 : 0;
          if (TN.lentos >= 2) { TN.paso *= 2; TN.lentos = 0; }
        }
        const u = tf != null ? Number(tf) : saltado || reducido ? 1 : Math.min(Math.max((ts - t0 - pausa) / TN.seg, 0), 1);
        TN.cam = TN.cam0 * (1 - ease(u));
        // la fecha y las cuentas corren hacia atrás con la cámara
        if (u > 0 && u < 1) {
          let a = 0, b = TN.n; while (a < b) { const m = (a + b) >> 1; if (TN.s[m] < TN.cam) a = m + 1; else b = m; }
          const dia = Math.min(TN.v[Math.max(a - 1, 0)] & 1023, dias.length - 1);
          if (dia !== TN.diaAnt) {
            TN.diaAnt = dia;
            const e = (especiales.get(dias[dia].f) || []).find((x) => x.titulo !== 'Un 30 más');
            if (e) { TN.titulo = e.titulo; TN.tTitulo = ts; TN.fTitulo = dias[dia].f; }
            $('#fechaCorre').textContent = larga(dias[dia].f);
          }
          // las cuentas bajan también DENTRO del día (él, 5-dic: al llegar al primer mensaje decía 446, los del día entero):
          // lo de los días anteriores + la parte de ese día que todavía queda detrás de la cámara
          const prev = dia > 0 ? dias[dia - 1].ac : { ig: 0, wa: 0, tt: 0 }, dd = dias[dia];
          const fr = a > 0 && TN.cuenta[dia] ? (a - TN.ini[dia]) / TN.cuenta[dia] : 0;
          const c = { ig: prev.ig + Math.round(dd.ig * fr), wa: prev.wa + Math.round(dd.wa * fr), tt: prev.tt + Math.round(dd.tt * fr) };
          if (c.ig + c.wa + c.tt === 0) c.ig = 1;          // nunca menos que el primer mensaje
          cifrasTunel(c);
          if (TN.titulo && ts - TN.tTitulo < 1100) $('#fechaCorre').textContent = `${larga(TN.fTitulo)} · ${TN.titulo}`;   // la fecha de ESE día, no la que va pasando
        }
        if (tf != null) { requestAnimationFrame(paso); return; }
        if (u >= 1) {
          cifrasTunel({ ig: 1, wa: 0, tt: 0 });          // el primer mensaje de todos («Más respetico…», Instagram): 1
          $('#fechaCorre').textContent = `${TN.primero.fecha} · ${TN.primero.hora}`;
          ver(saltarBtn, false);
          const fin = () => {
            TN.llega = performance.now();
            setTimeout(() => { estadisticas = resumenTunel(); TN = null; ver(tablero, false); saltado = false; res(); }, reducido ? 0 : 950);
          };
          if (saltado || reducido) fin(); else setTimeout(fin, 1400);   // el primer mensaje se deja leer
          return;
        }
        requestAnimationFrame(paso);
      };
      requestAnimationFrame(paso);
    });
  }

  function cifrasTunel(c) {                    // en cada cuadro: solo se toca la página si la cifra cambió
    const k = `${c.ig}|${c.wa}|${c.tt}`;
    if (TN && TN.cifras === k) return;
    if (TN) TN.cifras = k;
    $('#nIg').textContent = fmt(c.ig); $('#nWa').textContent = fmt(c.wa); $('#nTt').textContent = fmt(c.tt);
    $('#nTotal').textContent = fmt(c.ig + c.wa + c.tt);
  }

  let estadisticas = null;
  function resumenTunel() {
    const d = TN.dts.slice(5).sort((a, b) => a - b), med = d[d.length >> 1] || 0, p95 = d[Math.floor(d.length * 0.95)] || 0;
    let pasaron = 0; for (let i = 0; i < TN.n; i++) pasaron += TN.visto[i];
    return { globos: TN.n, pasaron, paso: TN.paso, cuadros: TN.frames, ms_mediana: Math.round(med * 10) / 10,
      ms_p95: Math.round(p95 * 10) / 10, max_por_cuadro: TN.maxDib, legibles_vistos: TN.legVistos.size, legibles: TN.leg.length - 1 };
  }

  // ---------- el relato: la estrella cero, la primera estrella y el cielo que se llena ----------
  let relatoGen = 0;
  function callar() {                         // lo que dice el relato se desvanece (no se borra de golpe)
    const gen = ++relatoGen, ls = [...relato.children];
    if (!ls.length) return Promise.resolve();
    if (instante()) { relato.innerHTML = ''; return Promise.resolve(); }
    ls.forEach((p) => p.classList.add('sale'));
    return espera(700).then(() => { if (gen === relatoGen) relato.innerHTML = ''; });
  }

  function decir(lineas, conToque) {
    ++relatoGen; relato.innerHTML = '';
    lineas.forEach(([cls, txt], k) => {
      const p = document.createElement('p'); p.className = 'linea ' + cls; p.textContent = txt;
      relato.appendChild(p);
      setTimeout(() => p.classList.add('ve'), reducido ? 0 : 250 + k * 700);
    });
    if (!conToque) return Promise.resolve();
    const p = document.createElement('p'); p.className = 'linea toca'; p.textContent = 'Toca para seguir';
    relato.appendChild(p);
    setTimeout(() => p.classList.add('ve'), reducido ? 0 : 400 + lineas.length * 700);
    return new Promise((res) => {
      // «Saltar» también sirve de toque (en el llenado se ve; antes del llenado está escondido)
      const f = () => { cielo.removeEventListener('click', f); saltarBtn.removeEventListener('click', f); res(); };
      setTimeout(() => cielo.addEventListener('click', f), reducido ? 0 : 600);
      saltarBtn.addEventListener('click', f);
    });
  }

  // Los textos del relato viven en preparar.py (TEXTOS → D.textos, ya llenos y con las citas comprobadas).
  // Lo de aquí es solo el respaldo por si un datos viejo no los trae.
  const T = () => {
    const t = D.textos || {}, ig = D.primeras.ig, Q = quien;
    return {
      cero: t.cero || [['chica', '14 de diciembre de 2024'], ['grande', 'Los 15 de Crysthel'], ['dice', 'La primera vez que te vi']],
      primera: t.primera || [['chica', `${larga(ig.fecha)} · en Instagram`], ['dice', `${Q(ig.quien)}: «${ig.texto}»`], ['grande', 'Desde aquí empezó todo']],
      red: (r) => (t.red && t.red[r]) || [['chica', `${larga(D.primeras[r].fecha)} · La primera vez en ${RED[r]}`]],
    };
  };

  let llenando = false, saltado = false;

  async function llenar() {
    llenando = true; ver(tablero, true); ver(saltarBtn, true); relato.innerHTML = '';
    const ultimo = dias.findIndex((d) => d.f > hasta), fin = (ultimo < 0 ? dias.length : ultimo) - 1;
    const pausas = new Map();
    for (const r of ['wa', 'tt']) if (D.primeras[r]) { const d = porFecha.get(D.primeras[r].fecha); if (d) pausas.set(d.i, r); }
    const an = D.textos && D.textos.anio, dAn = an && porFecha.get(an.fecha);   // el año (26-mar-2026), también con toque
    if (dAn && dAn.i >= 0 && !pausas.has(dAn.i)) pausas.set(dAn.i, 'anio');
    const total = reducido ? 0 : 13000, paso = total / Math.max(fin, 1);
    let i = 0;
    while (i <= fin && !saltado) {
      const t = performance.now();
      for (let k = Math.max(visibleHasta + 1, 0); k <= i; k++) dias[k].tv = t;
      visibleHasta = i; contar(dias[i]);
      if (pausas.has(i) && !reducido) {
        const r = pausas.get(i); pausas.delete(i);
        const ls = r === 'anio' ? an.lineas : T().red(r);
        // en la primera vez de una red, las cifras van hasta ESE mensaje (su red dice 1), no el día entero (él, 5-dic, chat 16)
        const c = r !== 'anio' && D.primeras[r].cuenta;
        if (c) contar({ f: dias[i].f, ac: c });
        await decir(ls, true); await callar();   // espera el toque, como lo demás (él, 5-dic: antes pasaba sola)
        if (c) contar(dias[i]);
      }
      i++;
      if (paso) await espera(paso);
    }
    const t = performance.now();
    for (let k = Math.max(visibleHasta + 1, 0); k < dias.length; k++) dias[k].tv = t;
    visibleHasta = dias.length - 1; contar(dias[fin]);
    ver(saltarBtn, false); llenando = false;
    explorar();
  }

  function contar(d) {
    $('#fechaCorre').textContent = larga(d.f);
    $('#nIg').textContent = fmt(d.ac.ig); $('#nWa').textContent = fmt(d.ac.wa); $('#nTt').textContent = fmt(d.ac.tt);
    $('#nTotal').textContent = fmt(d.ac.ig + d.ac.wa + d.ac.tt);
  }

  saltarBtn.addEventListener('click', (e) => { e.stopPropagation(); saltado = true; });

  // ---------- explorar: tocar un mes, tocar una estrella ----------
  let explorando = false, vioFinal = false;
  // «Jugar» (él, 23-dic, chat 24; reemplaza el 🔒 único del 22-dic): ya no hay «Más ✦». Dentro de «Jugar» van, EN CADENA,
  // la historia → el hilo → el reloj → encuentra la estrella → ordena la historia → nuestras palabras → «¿Quién lo dijo?»: solo el primero abierto y, al TERMINAR uno, se abre el siguiente
  // (cada uno con su 🔒). Terminar: la historia, al llegar a su última estrella; el hilo, al tocar para seguir cuando acaba;
  // el reloj, al cerrarlo; el juego, al contestar la última. Lo terminado se puede repetir. Se recuerda en este teléfono
  // (localStorage, llave nueva: la de antes contaba con solo abrirlos).
  const LLAVE_HECHO = 'pmmc-cadena';
  const hecho = new Set((() => { try { return JSON.parse(localStorage.getItem(LLAVE_HECHO) || '[]'); } catch (er) { return []; } })());
  const PASOS = [['historia', 'Ver nuestra historia', 'De estrella especial en estrella especial'],
    ['hilo', 'El hilo', 'Los días que no hemos dejado de hablar'], ['reloj', 'Nuestro reloj', 'A qué hora hablamos'],
    ['buscar', 'Encuentra la estrella', 'Una pista, y la buscas en el cielo'],
    ['ordenar', 'Ordena la historia', 'Qué pasó primero y qué después'],
    ['palabras', 'Nuestras palabras', 'Los días en que las hemos dicho'],
    ['juego', '¿Quién lo dijo?', 'Preguntas de nuestras conversaciones']];
  const pasos = () => (D ? PASOS.filter(([k]) => (k !== 'hilo' || D.racha) && (k !== 'reloj' || D.reloj) && (!['buscar', 'ordenar', 'palabras'].includes(k) || (D[k] && D[k].length)) && (k !== 'juego' || (D.juego && D.juego.length))) : []);
  const abiertoPaso = (k) => { if (hecho.has(k)) return true; const ps = pasos(), i = ps.findIndex(([x]) => x === k); return i >= 0 && ps.slice(0, i).every(([x]) => hecho.has(x)); };
  const faltan = () => pasos().filter(([k]) => !hecho.has(k) && k !== 'juego');
  let recienHecho = false;                          // al salir de un paso recién terminado, «Jugar» se abre solo: se ve el siguiente
  function hacer(k) {
    if (hecho.has(k)) return;
    hecho.add(k); recienHecho = k !== 'juego';
    try { localStorage.setItem(LLAVE_HECHO, JSON.stringify([...hecho])); } catch (er) { /* sin almacenamiento: vale por esta visita */ }
  }
  // Lo avanzado en las preguntas y en la carta también se recuerda en este teléfono (25-dic): si sale a la mitad, sigue donde
  // iba, sin contestar todo otra vez. En las fotos de prueba (?saltar) no se guarda ni se lee nada.
  const recordar = !q.has('saltar');
  const leer = (k) => { try { return recordar ? JSON.parse(localStorage.getItem(k) || 'null') : null; } catch (er) { return null; } };
  const guardar = (k, v) => { try { if (recordar) { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } } catch (er) { /* sin almacenamiento */ } };
  const LLAVE_JUEGO = 'pmmc-juego', LLAVE_HOJA = 'pmmc-hoja';
  // la lista de preguntas puede cambiar: lo guardado solo vale para la misma lista
  const firmaJuego = () => { let h = 7; for (const c of D.juego.map((r) => r.texto).join('|')) h = (Math.imul(h, 31) + c.codePointAt(0)) | 0; return `${D.juego.length}.${h}`; };
  function mostrarSiguiente() { if (recienHecho) { recienHecho = false; if (!vioFinal || faltan().length) abrirMenu(); } }
  const alFinalBtn = $('#alFinal'), finalEl = $('#final');

  // qué botones se ven arriba, según dónde esté: un solo sitio para decidirlo. Si la barra ya se ve y cambia, se desvanece,
  // cambia y vuelve (así los botones no saltan de sitio de golpe).
  let barraReloj = 0;
  function nombreMes(gi) {
    if (grupos[gi].clave === 'antes') return 'Antes del primer mensaje';
    const f = fechaDe(grupos[gi].dias[0].f), m = MESES[f.m - 1];
    return `${m[0].toUpperCase()}${m.slice(1)} de ${f.a}`;
  }
  function botones() {
    const hayJuego = !!(D.juego && D.juego.length), enZoom = zoomG >= 0, jugando = !!(J && J.activo), enFinal = abierto(finalEl);
    // «Jugar» abre los pasos en cadena (23-dic). Después del final la pista se calla en pantallas angostas: Jugar + Final
    const angosta = innerWidth < 520;
    const e = { volver: enZoom && !(BU && BU.hallada), jugar: (hayJuego || pasos().length > 0) && !enZoom && !jugando && !BU,
      final: vioFinal && !enZoom && !jugando && !BU,
      pista: jugando || (BU && !enZoom) ? '' : enZoom ? nombreMes(zoomG) : vioFinal ? (angosta ? '' : 'Toca un mes') : 'Toca un mes para acercarte' };
    const aplicar = () => {
      volverBtn.hidden = !e.volver; jugarBtn.hidden = !e.jugar;
      pista.hidden = !e.pista; alFinalBtn.hidden = !e.final; pista.textContent = e.pista;
      barra.classList.remove('cambia');
    };
    const firma = JSON.stringify(e), estaba = abierto(barra);
    ver(barra, explorando && !enFinal && !TR && !HI && !OR && !PA);     // en el recorrido, arriba van sus controles; en el hilo, nada
    ver(tourEl, !!TR);
    ver(ayudaBtn, explorando && !!D.ayuda && !enFinal && !TR && !HI);
    // las cifras de abajo no aparecen ENCIMA de una ficha que se está yendo: esperan a que se vaya
    const conCifras = () => !(zoomG >= 0 || (J && J.activo) || abierto(finalEl) || HI || TR || BU || OR || PA || abierto(relojEl) || (GU && GU.k !== 2) || TP || abierto(ayudaEl));
    clearTimeout(tablero._tarde);
    if (conCifras() && !abierto(tablero) && ficha.classList.contains('sale') && !instante())
      tablero._tarde = setTimeout(() => ver(tablero, conCifras()), 420);
    else ver(tablero, conCifras());
    if (!estaba || instante()) { clearTimeout(barraReloj); aplicar(); barra._firma = firma; return; }
    if (barra._firma === firma) return;              // ya está así, o ya va para allá: no se cancela (23-dic: la guía llama dos veces seguidas)
    clearTimeout(barraReloj);
    barra._firma = firma;
    barra.classList.add('cambia');
    barraReloj = setTimeout(aplicar, 280);
  }

  function explorar() {
    explorando = true; ultimoToque = performance.now();
    if (recordar && hecho.has('juego')) vioFinal = true;      // ya llegó al final antes: «Final ✦» sigue ahí
    puerta(); setInterval(puerta, 250);
    cambiarTexto($('#fechaCorre'), `Desde el ${larga(dias[0].f)}`);
    if (D.ayuda && !vi.g && (!instante() || q.has('guia'))) guiar(0); else botones();
  }

  function acercar(gi) {
    zoomG = gi; cerrarFicha(); verMes(gi); if (GU && GU.k === 0) guiar(1);
    irA(objetivo(gi));
    if (BU && !BU.intentos && !BU.ayudas) diceF('¿Cuál será? Toca la que creas');
    botones();
  }

  function alejar() {
    if (zoomG < 0) return;
    zoomG = -1; cerrarFicha(); irA(base());
    if (GU && GU.k === 1) guiar(0);
    botones();
  }
  volverBtn.addEventListener('click', (e) => { e.stopPropagation(); alejar(); });

  function abrirFicha(d) {
    if (seleccion && seleccion !== d) { selVieja = seleccion; selViejaT = performance.now(); }
    if (seleccion !== d) { selT = performance.now(); tintineo(d.esp ? 7 : Math.round(Math.log2(1 + (d.n || 0)))); }
    seleccion = d;
    cambiarCaja(ficha, () => llenarFicha(d));
  }
  function llenarFicha(d) {
    verDia(d); if (GU && (GU.k === 1 || GU.k === 3)) guiar(2);
    fichaTip.hidden = !(GU && GU.k === 2); fichaTip.textContent = !GU ? '' : d.f > hasta && D.ayuda.guiaFalta ? D.ayuda.guiaFalta : D.ayuda.guia[2];   // un día que no ha llegado
    const esp = d.esp || [];
    const ftit = $('#fichaEspecial');
    ftit.hidden = !esp.length && !d.llega;
    ftit.textContent = d.llega ? D.enero.titulo : esp.map((e) => e.titulo).join(' · ');
    $('#fichaFecha').textContent = larga(d.f);
    const conCita = esp.find((e) => e.cita), cita = $('#fichaCita');
    cita.hidden = !conCita;
    if (conCita) cita.innerHTML = `«${esc(conCita.cita.texto)}»<small>${quien(conCita.cita.quien)}, ${conCita.cita.hora.slice(0, 10) === d.f ? '' : larga(conCita.cita.hora.slice(0, 10)) + ', '}${hb(conCita.cita.hora.slice(11))}</small>`;
    const gEl = $('#fichaGuino');
    const vacio = d.llega && D.enero.marco;
    gEl.hidden = !d.gu && !vacio;
    if (d.gu) { gEl.className = 'guino g-' + d.gu.tipo; gEl.innerHTML = guino(d.gu); }
    else if (vacio) { gEl.className = 'guino g-marco'; gEl.innerHTML = `<div class="polaroid"><i>♡</i></div><p>«${esc(D.enero.marco)}»<small>${esc(D.enero.marco_de)}</small></p>`; }
    const hb_ = $('#fichaHojas'); hb_.hidden = !(D.regalo && D.regalo.dia === d.f); if (!hb_.hidden) hb_.textContent = D.regalo.boton;
    const col = D.collages && D.collages.fecha === d.f ? D.collages : null, cEl = $('#fichaCollage');   // J
    cEl.hidden = !col;
    if (col) {
      cEl.innerHTML = col.partes.map((p, k) => `<button type="button" data-k="${k}"><img src="${p.img}" alt=""><span>` +
        `${p.quien === 'I' ? 'Cómo la ve Isaac' : 'Cómo lo ve Sara'}</span></button>`).join('') +
        `<p class="g-pie">Toca uno y luego cada cuadro</p>`;
      cEl.querySelectorAll('button').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); abrirCollage(Number(b.dataset.k)); }));
    }
    const fr = D.frase_del_dia[d.f], frase = $('#fichaFrase');
    const mostrar = fr && !d.gu && !col && !(conCita && fr.texto.includes(conCita.cita.texto));
    frase.hidden = !mostrar;
    if (mostrar) frase.innerHTML = `«${esc(fr.texto)}»<small>${quien(fr.quien)} · ${hb(fr.hora)}${fr.red ? ' · ' + RED[fr.red] : ''}</small>`;
    const cif = $('#fichaCifras');
    if (d.antes) cif.textContent = 'Antes de que habláramos por aquí';
    else if (d.llega) cif.textContent = faltan9(d.f);
    else if (d.tibia) cif.textContent = 'Este día todavía no llega… ✨';
    else if (d.f > hasta) cif.textContent = 'Este día todavía no llega';
    else if (!d.n && (D.llamadas || []).includes(d.f)) cif.textContent = 'Ese día hablamos por llamada';
    else if (!d.n) cif.textContent = 'Ese día no hablamos, pero el cielo era el mismo';
    else {
      const partes = ['ig', 'wa', 'tt'].filter((r) => d[r]).map((r) => `<span class="${r}">${RED[r]} ${fmt(d[r])}</span>`);
      const rec = esp.find((e) => e.mensajes) ? ' · el récord' : '';
      cif.innerHTML = `<b>${fmt(d.n)}</b> mensajes${rec}<br>${partes.join(' · ')}`;
    }
    const lu = $('#fichaLuna'), L = luna(d.f);
    // en las estrellas de las páginas la ficha ya trae su guiño: sin la luna, para que quepa sin scroll en 412×740
    lu.hidden = !!d.gu || !!col;
    lu.innerHTML = `${L.svg}<span>${d.f > hasta && !d.antes ? 'Esa noche habrá esta luna' : 'Esa noche, los dos tenían esta luna'}` +
      `<br><b>${L.nombre[0].toUpperCase()}${L.nombre.slice(1)}</b> · ${Math.round(L.luz * 100)} % iluminada</span>`;
    fichaSigue.hidden = !(BU && BU.hallada);
    if (!fichaSigue.hidden) fichaSigue.textContent = BU.k + 1 < D.buscar.length ? 'Siguiente pista ›' : 'Terminar ›';
    ver(ficha, true); ficha.scrollTop = 0;
    // que la estrella no quede debajo de la ficha ni pegada al borde: el cielo se corre lo justo
    if (zoomG >= 0) {
      const v = anim ? anim.a : vista, [px, py] = pos(d), x = px * v.s + v.x, y = py * v.s + v.y;
      const tope = ficha.getBoundingClientRect().top - 56;
      const dy = y > tope ? tope - y : 0, dx = x < 56 ? 56 - x : x > W - 56 ? W - 56 - x : 0;
      if (dx || dy) irA({ s: v.s, x: v.x + dx, y: v.y + dy }, 750);
    }
  }
  // L · la cuenta de la que late, por la fecha del teléfono
  function faltan9(f) {
    const h = new Date(), hoy = Date.UTC(h.getFullYear(), h.getMonth(), h.getDate());
    const n = Math.round((Date.parse(f + 'T00:00:00Z') - hoy) / 864e5);
    return n > 1 ? `Faltan ${fmt(n)} días` : n === 1 ? 'Es mañana ✨' : n === 0 ? 'Es hoy ✨' : 'Ya llegó ✨';
  }
  // una caja ya abierta (la ficha o la ronda del juego) que cambia de contenido: lo viejo se desvanece, la caja se estira o
  // se encoge hasta su alto nuevo y lo nuevo entra. Antes lo viejo se borraba en un cuadro y la caja saltaba de alto.
  function cambiarCaja(el, llenar) {
    const gen = el._gen = (el._gen || 0) + 1;
    clearTimeout(el._alto);
    if (!abierto(el) || instante()) { el.classList.remove('vacia', 'otra'); el.style.height = ''; llenar(); return; }
    el.classList.remove('otra'); el.classList.add('vacia');
    setTimeout(() => {
      if (el._gen !== gen) return;
      estirar(el, () => { llenar(); el.classList.remove('vacia'); el.classList.add('otra'); });
    }, 200);
  }
  // cambia algo dentro de una caja abierta y la caja va de su alto viejo al nuevo, sin salto
  function estirar(el, cambiar) {
    clearTimeout(el._alto);
    if (!abierto(el) || instante()) { el.style.height = ''; cambiar(); return; }
    const h0 = el.offsetHeight;
    el.style.height = ''; cambiar();
    const h1 = el.offsetHeight;
    if (Math.abs(h1 - h0) < 2) return;
    el.style.height = h0 + 'px'; void el.offsetWidth; el.style.height = h1 + 'px';
    el._alto = setTimeout(() => { el.style.height = ''; }, 480);
  }
  // A · el guiño de cada página: un pedacito de cada una, con lo que ella dijo ese día
  function guino(g) {
    const citas = (ls) => (!ls.length ? '' : `<blockquote class="cita">«${ls.map((l) => esc(l.texto)).join(' / ')}»<small>${quien(ls[0].quien)}, ${ls[0].hora}</small></blockquote>`) + (g.nota ? `<p class="g-pie">${esc(g.nota)}</p>` : '');
    const abrir = `<a class="g-abrir" href="${esc(g.url)}" target="_blank" rel="noopener">Volver a abrirla ›</a>`;
    if (g.tipo === 'flor') {
      const p = Array.from({ length: 8 }, (_, k) => `<g transform="rotate(${k * 45})"><ellipse cx="0" cy="-22" rx="9" ry="15" style="--k:${k}"/></g>`).join('');
      return `<svg class="g-vista" viewBox="-50 -50 100 100" aria-hidden="true"><path class="tallo" d="M0 8 C 4 30 -4 38 2 50"/>` +
        `<g class="petalos">${p}</g><circle class="centro" r="11"/></svg>${citas(g.lineas)}${abrir}`;
    }
    if (g.tipo === 'petalos') {
      const p = Array.from({ length: 6 }, (_, k) => `<g transform="rotate(${k * 60})"><ellipse cx="0" cy="-21" rx="10" ry="16" style="--k:${k}"/></g>`).join('');
      const caen = Array.from({ length: 9 }, (_, k) => `<i style="--k:${k};left:${6 + k * 11}%"></i>`).join('');
      return `<div class="g-vista"><div class="caen" aria-hidden="true">${caen}</div><svg viewBox="-50 -50 100 100" aria-hidden="true">` +
        `<g class="petalos">${p}</g><circle class="centro" r="10"/></svg></div>${citas(g.lineas)}${abrir}`;
    }
    if (g.tipo === 'globo') {
      const gl = g.lineas.map((l, k) => `<p class="wa-globo" style="--k:${k}">${esc(l.texto)}<small>${l.hora}</small></p>`).join('');
      return `<div class="g-vista wa-chat">${gl}</div><p class="g-pie">${quien(g.lineas[0].quien)}, esa noche, por WhatsApp</p>${abrir}`;
    }
    if (g.tipo === 'navidad') {
      return `<svg class="g-vista g-llama" viewBox="-50 -50 100 100" aria-hidden="true"><circle class="halo" r="34"/>` +
        `<path class="llama" d="M0 -34 Q 18 -4 0 16 Q -18 -4 0 -34Z"/></svg>${citas(g.lineas)}${abrir}`;
    }
    if (g.tipo === 'historia') {
      return `<div class="g-vista"><div class="historia"><div class="barras"><i></i><i></i><i></i></div>` +
        `<p class="h-tit">Felices tres meses</p><p class="h-num">${esc(g.cifra)}</p><p class="h-txt">${esc(g.cifra_txt)}</p></div>` +
        `<div class="vale"><span class="vale-e">${g.vale_e}</span><p>${esc(g.vale)}</p><span class="sello">${esc(g.vale_txt)}</span></div></div>` +
        `${citas(g.lineas)}${abrir}`;
    }
    return '';
  }
  function cerrarFicha() {
    const corrida = abierto(ficha) && zoomG >= 0;
    ficha._gen = (ficha._gen || 0) + 1;            // un cambio de estrella a medias ya no se aplica
    if (abierto(colEl)) ver(colEl, false);
    if (abierto(hojasEl)) ver(hojasEl, false);
    ficha.classList.remove('vacia'); ficha.style.height = '';
    ver(ficha, false);
    if (seleccion) { selVieja = seleccion; selViejaT = performance.now(); }
    seleccion = null;
    if (GU && GU.k === 2) guiar(3);
    if (corrida) irA(objetivo(zoomG), 750);     // el mes vuelve a su sitio
  }
  const fichaSigue = $('#fichaSigue'), fichaTip = $('#fichaTip');
  $('#cerrarFicha').addEventListener('click', (e) => { e.stopPropagation(); if (BU && BU.hallada) siguientePista(); else cerrarFicha(); });
  fichaSigue.addEventListener('click', (e) => { e.stopPropagation(); if (BU && BU.hallada) siguientePista(); });
  ficha.addEventListener('click', (e) => e.stopPropagation());
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---------- el juego: N frases de toda la historia (hoy 12; el 30-dic, más); cada respuesta enciende un punto del corazón ----------
  const juegoEl = $('#juego'), jugarBtn = $('#jugar'), opciones = $('#opciones'), resp = $('#respuesta'), sig = $('#siguiente');
  const PREG = { quien: '¿Quién lo dijo?', red: '¿En qué red fue?', cuando: '¿Antes o después de ser pétalos?' };
  let J = null;

  // 9-dic (chat 20): el 30-dic habrá MÁS rondas (él). Los puntos van repartidos por el LARGO del contorno (no por el ángulo,
  // que los amontonaba en la punta de abajo y en el hoyito de arriba), y se achican si quedan muy juntos: sirve para N rondas.
  let corCache = null;
  function corazonPuntos(n) {
    if (corCache && corCache.n === n && corCache.W === W && corCache.H === H) return corCache;
    const alto = H - 64 - 300, u = Math.min(W * 0.8 / 32, alto * 0.9 / 29), cy = 64 + (alto - 29 * u) / 2 + 12 * u;
    const f = (t) => [W / 2 + 16 * Math.pow(Math.sin(t), 3) * u,
      cy - (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * u];
    const M = 720, fino = [], acum = [0];
    for (let i = 0; i <= M; i++) {
      fino.push(f(2 * Math.PI * i / M));
      if (i) acum.push(acum[i - 1] + Math.hypot(fino[i][0] - fino[i - 1][0], fino[i][1] - fino[i - 1][1]));
    }
    // Siempre un punto en la punta de abajo: con un número impar de rondas caían dos a sus lados, casi pegados. Con impar, un lado
    // lleva un tramo más que el otro (con par queda igual que antes).
    const L = acum[M], p = [], der = Math.ceil(n / 2), izq = n - der;
    for (let k = 0, j = 0; k < n; k++) {
      const meta = k <= der ? L / 2 * k / der : L / 2 * (1 + (k - der) / izq);
      while (j < M - 1 && acum[j + 1] < meta) j++;
      const e = (meta - acum[j]) / ((acum[j + 1] - acum[j]) || 1);
      p.push([fino[j][0] + (fino[j + 1][0] - fino[j][0]) * e, fino[j][1] + (fino[j + 1][1] - fino[j][1]) * e]);
    }
    corCache = { n, W, H, p, paso: L / 2 / der, esc: Math.min(1, L / 2 / der / 34) };   // esc: los puntos se achican si quedan juntos
    return corCache;
  }
  function corazon(k, n) { return corazonPuntos(n).p[k]; }   // el punto k de n, en la mitad de arriba (abajo va la tarjeta)

  function dibujarCorazon(t) {
    const n = D.juego.length, P = J.puntos, base = luzCorazon, ahora = t + tiempo0, esc = corazonPuntos(n).esc;
    // cada línea nueva se dibuja de a poco desde el punto anterior (no aparece de golpe), y la que cierra el corazón también
    // (cada tramo va de su punto al siguiente por separado: si se responde rápido, no se tuerce el dibujo)
    const tramo = (tt) => (instante() ? 1 : sale(Math.max(0, Math.min((performance.now() - tt) / 800, 1))));
    const linea = (k0, k1, tt) => {
      const [x0, y0] = corazon(k0, n), [x, y] = corazon(k1, n), e = tramo(tt);
      if (e > 0) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x - x0) * e, y0 + (y - y0) * e); }
    };
    ctx.lineWidth = 1.4; ctx.lineCap = 'round'; ctx.strokeStyle = `rgba(255,224,138,${0.65 * base})`;
    ctx.beginPath();
    for (let k = 1; k < P.length; k++) linea(k - 1, k, P[k].t);
    if (J.terminado && P.length) linea(P.length - 1, 0, J.tCierre || 0);
    ctx.stroke();
    for (let k = 0; k < n; k++) {
      const [x, y] = corazon(k, n), p = P[k];
      // los sitios que faltan: a propósito (él, 9-dic: «déjalos, pero que se vean más tenues»), casi no se ven hasta encenderse
      if (!p) { ctx.lineWidth = 1; ctx.strokeStyle = `rgba(255,255,255,${0.09 * base})`; ctx.beginPath(); ctx.arc(x, y, 2.4 * esc, 0, 6.2832); ctx.stroke(); continue; }
      const brillo = instante() ? 1 : sale(Math.max(0, Math.min((performance.now() - p.t) / 700, 1))), r = (p.bien ? 5 : 4) * esc * (0.6 + 0.4 * brillo);
      const c = p.bien ? '255,224,138' : '214,214,236';
      const gr = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
      gr.addColorStop(0, `rgba(${c},${0.5 * base * brillo})`); gr.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, 6.2832); ctx.fill();
      ctx.fillStyle = `rgba(${c},${base})`; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
    }
  }

  function jugar() {
    terminarGuia(); quitarTip();
    ver(menuEl, false); cerrarReloj(); if (TR) salirRecorrido();
    alejar(); cerrarFicha();
    const g = leer(LLAVE_JUEGO), van = g && g.f === firmaJuego() && Array.isArray(g.p) ? g.p.slice(0, D.juego.length) : [];
    J = { k: Math.min(van.length, D.juego.length - 1), puntos: van.map((b) => ({ bien: !!b, t: -1e5 })), aciertos: van.filter(Boolean).length, activo: true, terminado: van.length >= D.juego.length };
    juegoEl._gen = (juegoEl._gen || 0) + 1; juegoEl.classList.remove('vacia', 'otra'); juegoEl.style.height = '';
    if (J.terminado) finJuego(); else llenarRonda();   // la ronda en que iba ya llena antes de aparecer (no se ve la vieja)
    ver(juegoEl, true); botones();
  }

  function ronda() { cambiarCaja(juegoEl, llenarRonda); }   // la ronda nueva entra suave (la caja va a su alto nuevo)
  function llenarRonda() {
    const r = D.juego[J.k];
    $('#ronda').textContent = `Ronda ${J.k + 1} de ${D.juego.length}`;
    $('#pregunta').textContent = PREG[r.tipo];
    const dicho = $('#dicho'); dicho.hidden = false; dicho.textContent = `«${r.texto}»`;
    const ops = r.tipo === 'quien' ? [['S', 'Sara'], ['I', 'Isaac']]
      : r.tipo === 'red' ? [['ig', 'Instagram'], ['wa', 'WhatsApp'], ['tt', 'TikTok']] : [['antes', 'Antes'], ['despues', 'Después']];
    const bien = r.tipo === 'quien' ? r.quien : r.tipo === 'red' ? r.red : (r.antes ? 'antes' : 'despues');
    opciones.innerHTML = ''; opciones.hidden = false;
    for (const [v, txt] of ops) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.dataset.v = v;
      b.addEventListener('click', (e) => { e.stopPropagation(); responder(v, bien); });
      opciones.appendChild(b);
    }
    resp.hidden = true; sig.hidden = true;
  }

  function responder(v, bien) {
    const r = D.juego[J.k], ok = v === bien;
    for (const b of opciones.children) {
      b.disabled = true;
      if (b.dataset.v === bien) b.classList.add('bien'); else if (b.dataset.v === v) b.classList.add('mal');
    }
    J.puntos.push({ bien: ok, t: performance.now() }); if (ok) J.aciertos++;
    guardar(LLAVE_JUEGO, { f: firmaJuego(), p: J.puntos.map((p) => (p.bien ? 1 : 0)) });
    if (ok) { vib([25, 40, 25]); acorde(); } else grave();
    seleccion = porFecha.get(r.fecha) || null; selT = performance.now();
    resp.innerHTML = `${ok ? '¡Sí!' : 'No…'} Lo dijo ${quien(r.quien)}, el ${larga(r.fecha)}, por ${RED[r.red]}` +
      `${r.tipo === 'cuando' ? (r.antes ? ' (antes de ser pétalos)' : ' (ya éramos pétalos)') : ''}.` +
      (r.pista ? `<br><span>${esc(r.pista)}</span>` : '');
    estirar(juegoEl, () => {                          // la respuesta aparece y la caja crece despacio, no de golpe
      resp.hidden = false; sig.hidden = false;
      sig.textContent = J.k + 1 < D.juego.length ? 'Siguiente ›' : 'Ver la constelación';
    });
  }

  sig.addEventListener('click', (e) => {
    e.stopPropagation();
    if (juegoEl.classList.contains('vacia')) return;   // ya está cambiando de ronda: un 2.º toque no se salta una
    if (J.terminado) { salirDelJuego(); return; }
    J.k++;
    if (J.k < D.juego.length) { ronda(); return; }
    J.terminado = true; J.tCierre = performance.now(); seleccion = null;
    cambiarCaja(juegoEl, finJuego);
  });
  function finJuego() {
    $('#ronda').textContent = 'La constelación';
    $('#pregunta').textContent = `Acertaste ${J.aciertos} de ${D.juego.length}`;
    $('#dicho').hidden = true; opciones.hidden = true;
    resp.textContent = 'Cada frase encendió una estrella'; sig.textContent = 'Seguir ›';
    resp.hidden = false; sig.hidden = false;
  }
  function pausarJuego() {             // «atrás» a la mitad: vuelve al cielo y la próxima vez sigue en esa ronda
    if (J.terminado) { salirDelJuego(); return; }
    J.activo = false; ver(juegoEl, false); seleccion = null; botones();
  }

  function salirDelJuego() {           // el juego termina en el final
    J.activo = false; ver(juegoEl, false);
    hacer('juego'); guardar(LLAVE_JUEGO, null);          // si lo repite, empieza de nuevo
    irAlFinal();
  }
  jugarBtn.addEventListener('click', (e) => { e.stopPropagation(); if (abierto(menuEl)) ver(menuEl, false); else abrirMenu(); });
  juegoEl.addEventListener('click', (e) => e.stopPropagation());

  // ---------- «Jugar»: los pasos en cadena (el juego, el último, sigue siendo el único camino al final) ----------
  const menuEl = $('#menu'), relojEl = $('#reloj'), tourEl = $('#recorrido');
  let HI = null, TR = null;                          // D · el hilo que se está dibujando · E · el recorrido en curso
  function abrirMenu() {
    cerrarFicha(); cerrarReloj(); terminarGuia(); quitarTip();
    const ops = pasos(), cont = $("#menuOps"), n = faltan().length; cont.innerHTML = "";
    if (n) {                                         // mientras quede algo cerrado, dice cómo se abre
      const nota = document.createElement('p'); nota.className = 'menu-nota';
      nota.textContent = n === ops.length - 1 ? 'Uno a la vez: al terminar cada uno, se abre el siguiente' : 'Al terminar este, se abre el siguiente';
      cont.appendChild(nota);
    }
    const sigue = ops.find(([k]) => !hecho.has(k) && abiertoPaso(k));
    for (const [k, t, s] of ops) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k;
      const listo = hecho.has(k), puede = abiertoPaso(k);
      if (listo) b.classList.add('hecho');
      if (sigue && sigue[0] === k) b.classList.add('sigue');
      b.disabled = !puede;
      const vaJ = k === 'juego' && leer(LLAVE_JUEGO), nJ = vaJ && vaJ.f === firmaJuego() && vaJ.p ? vaJ.p.length : 0;
      const sub = k !== 'juego' ? s : nJ && nJ < D.juego.length ? `Vas en la ronda ${nJ + 1} de ${D.juego.length}` : `${D.juego.length} preguntas de nuestras conversaciones`;
      b.innerHTML = `<b>${t}${listo ? ' <i>✓</i>' : puede ? '' : ' <em>🔒</em>'}</b><small>${sub}</small>`;
      b.addEventListener('click', (e) => { e.stopPropagation(); if (!abiertoPaso(k)) return; ver(menuEl, false); ({ historia: recorrido, hilo, reloj: abrirReloj, buscar, ordenar, palabras, juego: jugar })[k](); });
      cont.appendChild(b);
    }
    ver(menuEl, true);
  }
  $('#cerrarMenu').addEventListener('click', (e) => { e.stopPropagation(); ver(menuEl, false); });
  menuEl.addEventListener('click', (e) => e.stopPropagation());

  // ---------- D · el hilo: una línea de luz une, una por una, las estrellas desde el 17 de febrero ----------
  function hilo() {
    const r = D.racha; if (!r) return;
    alejar(); cerrarFicha();
    const ds = dias.filter((d) => d.f >= r.desde && d.f <= r.hasta);
    // de qué estrella sale el tramo de cada día: dentro del mes, de la ya encendida más cercana (queda una constelación por
    // mes, no un garabato: en la espiral, dos días seguidos quedan en lados opuestos); el 1.º de cada mes, del último del
    // anterior (el hilo que pasa de un mes al otro)
    const de = ds.map((d, i) => {
      if (!i) return -1;
      if (d.g !== ds[i - 1].g) return i - 1;
      let mejor = i - 1, md = Infinity;
      for (let j = i - 1; j >= 0 && ds[j].g === d.g; j--) { const dd = Math.hypot(d.ux - ds[j].ux, d.uy - ds[j].uy); if (dd < md) { md = dd; mejor = j; } }
      return mejor;
    });
    // L · después del último día, el hilo sigue punteado y cada vez más tenue por los días que vienen, y se apaga en la tibia
    const ex = D.enero && D.enero.tibia ? dias.filter((d) => d.f > r.hasta && d.f <= D.enero.tibia) : [];
    const exs = ds.length ? [ds[ds.length - 1], ...ex] : [], exde = exs.map((d, i) => {   // como arriba: del más cercano del mes
      if (!i || d.g !== exs[i - 1].g) return i - 1;
      let mejor = i - 1, md = Infinity;
      for (let j = i - 1; j >= 0 && exs[j].g === d.g; j--) { const dd = Math.hypot(d.ux - exs[j].ux, d.uy - exs[j].uy); if (dd < md) { md = dd; mejor = j; } }
      return mejor;
    });
    HI = { t0: performance.now(), dur: instante() ? 1 : 9000, ds, de, ex: exs, exde, sale: 0, n: -1 };
    botones();
    relato.classList.add('arriba');                  // los meses del hilo están abajo: el texto va donde está 2025
    decir([['chica', `Desde el ${larga(r.desde)}`], ['grande', 'No hemos dejado de hablar ni un solo día'], ['dice', '1 día seguido']], true)
      .then(() => {
        callar();
        if (!HI) return;
        hacer('hilo');
        HI.sale = performance.now();
        setTimeout(() => { HI = null; relato.classList.remove('arriba'); botones(); mostrarSiguiente(); }, instante() ? 0 : 900);
      });
    HI.cuenta = relato.querySelector('.dice');
  }
  function dibujarHilo() {
    const ahora = performance.now(), k = sale(Math.min((ahora - HI.t0) / HI.dur, 1)), ds = HI.ds;
    const fuera = HI.sale ? Math.min((ahora - HI.sale) / 800, 1) : 0, a = 1 - fuera;
    if (!ds.length || a <= 0) return;
    const m = k * (ds.length - 1), hastaK = Math.floor(m);
    const P = (d) => { const [px, py] = pos(d); return [px * vista.s + vista.x, py * vista.s + vista.y]; };
    // el tramo que salta del último mes de una fila al primero de la siguiente cruzaba el cielo en diagonal: va aparte,
    // punteado y tenue (él, 9-dic, chat 19)
    const linea = new Path2D(), salto = new Path2D();
    for (let i = 1; i <= Math.min(hastaK + 1, ds.length - 1); i++) {
      const [x0, y0] = P(ds[HI.de[i]]), [x1, y1] = P(ds[i]), e = i <= hastaK ? 1 : m - hastaK;   // el último, a medias
      const camino = ds[i].g !== ds[i - 1].g && x1 < x0 - 20 ? salto : linea;
      camino.moveTo(x0, y0); camino.lineTo(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e);
    }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = `rgba(255,224,138,${0.16 * a})`; ctx.lineWidth = 6; ctx.stroke(linea);
    ctx.strokeStyle = `rgba(255,236,170,${0.85 * a})`; ctx.lineWidth = 1.3; ctx.stroke(linea);
    ctx.setLineDash([2, 7]); ctx.strokeStyle = `rgba(255,236,170,${0.3 * a})`; ctx.lineWidth = 1.2; ctx.stroke(salto);
    if (k >= 1 && HI.ex.length > 1) {                // lo que sigue: aparece despacio después de la línea
      const e = instante() ? 1 : Math.min((ahora - HI.t0 - HI.dur) / 2600, 1), ex = HI.ex;
      for (let i = 1; i < ex.length; i++) {
        const p = Math.min(Math.max(e * (ex.length - 1) - (i - 1), 0), 1);
        if (p <= 0) break;
        const [x0, y0] = P(ex[HI.exde[i]]), [x1, y1] = P(ex[i]);
        ctx.strokeStyle = `rgba(255,236,170,${(0.55 - 0.4 * i / ex.length) * a})`; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * p, y0 + (y1 - y0) * p); ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    const n = Math.min(hastaK + 1, ds.length);       // la cuenta sube con la línea (solo se toca la página si cambia)
    if (n !== HI.n && HI.cuenta) { HI.n = n; HI.cuenta.textContent = `${fmt(n)} ${n === 1 ? 'día seguido' : 'días seguidos'}`; }
  }

  // ---------- E · «Ver nuestra historia»: la cámara va de estrella especial en estrella especial ----------
  const PASO_MS = 8000;
  function recorrido() {
    cerrarFicha(); cerrarReloj();
    const lista = [...grupos[0].dias, ...dias].filter((d) => d.esp && (d.antes || d.f <= hasta)).sort((a, b) => (a.f < b.f ? -1 : 1));
    TR = { lista, k: -1, pausa: false, reloj: 0 };
    $('#trPausa').textContent = '❚❚'; $('#trPausa').setAttribute('aria-label', 'Pausa');
    botones(); paso(0);
  }
  function paso(k) {
    if (!TR) return;
    clearTimeout(TR.reloj); clearTimeout(TR.abre);
    TR.k = Math.max(0, Math.min(k, TR.lista.length - 1));
    const d = TR.lista[TR.k], mismo = zoomG === d.g;
    $('#trNum').textContent = `${TR.k + 1} de ${TR.lista.length}`;
    if (TR.k === TR.lista.length - 1) hacer('historia');   // terminó: llegó a la última estrella
    if (!mismo) { cerrarFicha(); zoomG = d.g; irA(objetivo(d.g), 1300); }
    TR.abre = setTimeout(() => { if (TR) abrirFicha(d); }, mismo || instante() ? 0 : 1250);
    seguir();
  }
  function seguir() {                                 // el siguiente, solo, si no está en pausa (el último se queda)
    clearTimeout(TR.reloj);
    if (abierto(colEl) || abierto(hojasEl) || document.hidden) return;    // mirando un collage o fuera de la página (una llamada, otra página): espera
    if (!TR.pausa && TR.k < TR.lista.length - 1) TR.reloj = setTimeout(() => paso(TR.k + 1), PASO_MS);
  }
  document.addEventListener('visibilitychange', () => { if (TR) seguir(); });      // al irse se detiene; al volver, 8 s completos
  function salirRecorrido() {
    if (!TR) return;
    clearTimeout(TR.reloj); clearTimeout(TR.abre); TR = null;
    ver(tourEl, false); alejar(); botones(); mostrarSiguiente();
  }
  $('#trAtras').addEventListener('click', (e) => { e.stopPropagation(); paso(TR.k - 1); });
  $('#trAdelante').addEventListener('click', (e) => { e.stopPropagation(); paso(TR.k + 1); });
  $('#trPausa').addEventListener('click', (e) => {
    e.stopPropagation(); TR.pausa = !TR.pausa;
    e.currentTarget.textContent = TR.pausa ? '▶' : '❚❚'; e.currentTarget.setAttribute('aria-label', TR.pausa ? 'Seguir' : 'Pausa');
    seguir();
  });
  $('#trSalir').addEventListener('click', (e) => { e.stopPropagation(); salirRecorrido(); });

  // ---------- I · «Nuestro reloj»: una esfera de 24 horas; la manecilla se gira con el dedo ----------
  const NS = 'http://www.w3.org/2000/svg';
  let RL = null;
  const horaBonita = (h) => `${h % 12 || 12} ${h < 12 ? 'a. m.' : 'p. m.'}`;
  const angulo = (h) => (h / 24) * 2 * Math.PI - Math.PI / 2;   // medianoche arriba, mediodía abajo
  function abrirReloj() {
    const R0 = D.reloj; if (!R0) return;
    cerrarFicha(); ver(menuEl, false);
    const max = Math.max(...R0.horas), svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '-120 -120 240 240'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Mensajes por hora');
    let html = '<circle r="40" fill="none" stroke="#ffffff22"/>';
    R0.horas.forEach((c, h) => {
      const a = angulo(h), l = 4 + 58 * Math.sqrt(c / max), r0 = 46;
      html += `<line data-h="${h}" x1="${Math.cos(a) * r0}" y1="${Math.sin(a) * r0}" x2="${Math.cos(a) * (r0 + l)}" y2="${Math.sin(a) * (r0 + l)}"` +
        ` stroke="${h === R0.nuestra ? '#ffe08a' : '#b9b3d6'}" stroke-opacity="${h === R0.nuestra ? 1 : 0.55}" stroke-width="7" stroke-linecap="round"/>`;
    });
    [[0, '12 a. m.'], [6, '6 a. m.'], [12, '12 p. m.'], [18, '6 p. m.']].forEach(([h, t]) => {
      const a = angulo(h); html += `<text x="${Math.cos(a) * 132}" y="${Math.sin(a) * 117}">${t}</text>`;   // más afuera: la letra es más grande
    });
    html += '<g id="aguja"><line x1="0" y1="0" x2="0" y2="-100" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' +
      '<circle cy="-100" r="5" fill="#fff"/><circle r="4" fill="#fff"/></g>';
    svg.innerHTML = html;
    const esf = $('#esfera'); esf.innerHTML = ''; esf.appendChild(svg);
    RL = { h: -1, ang: 0, gira: null };
    ponerHora(0, true);
    ver(relojEl, true); botones();
    // al abrir, la manecilla da la vuelta despacio hasta «nuestra hora» y se detiene sola
    const meta = R0.nuestra, t0 = performance.now(), dur = instante() ? 1 : 2400;
    const giro = (t) => {
      if (!RL || RL.gira !== giro) return;
      const e = suave(Math.min((t - t0) / dur, 1)); ponerAng(e * meta * 15, true);
      if (e < 1) requestAnimationFrame(giro); else RL.gira = null;
    };
    RL.gira = giro; requestAnimationFrame(giro);
    const deDedo = (ev) => {
      const b = svg.getBoundingClientRect(), x = ev.clientX - b.left - b.width / 2, y = ev.clientY - b.top - b.height / 2;
      RL.gira = null; ponerAng(((Math.atan2(y, x) + Math.PI / 2) * 180 / Math.PI + 360) % 360, false);
    };
    let dedo = false;
    svg.addEventListener('pointerdown', (ev) => { dedo = true; deDedo(ev); try { svg.setPointerCapture(ev.pointerId); } catch (er) { /* sin captura */ } });
    svg.addEventListener('pointermove', (ev) => { if (dedo) deDedo(ev); });
    for (const t of ['pointerup', 'pointercancel']) svg.addEventListener(t, () => { dedo = false; });
  }
  function ponerAng(g, animando) {                  // g: grados desde la medianoche, 15 por hora
    $('#aguja').setAttribute('transform', `rotate(${g})`);
    const h = Math.round(g / 15) % 24;
    if (h !== RL.h) ponerHora(h, animando);
  }
  function ponerHora(h, animando) {
    const R0 = D.reloj, c = R0.horas[h], tot = R0.horas.reduce((a, b) => a + b, 0);
    RL.h = h;
    $('#esfera').querySelectorAll('line[data-h]').forEach((l) => l.setAttribute('stroke-width', Number(l.dataset.h) === h ? 10 : 7));
    $('#rHora').innerHTML = `${horaBonita(h)}${h === R0.nuestra ? '<span>Nuestra hora</span>' : ''}`;
    $('#rCifra').innerHTML = c ? `<b>${fmt(c)}</b> mensajes a esta hora · ${(100 * c / tot).toLocaleString('es-CO', { maximumFractionDigits: 1 })} % de todos`
      : 'A esta hora no hay ni un mensaje';
    const fr = $('#rFrase');
    if (animando && h !== R0.nuestra) { fr.hidden = true; return; }   // mientras gira sola, la frase espera a que pare
    const ls = (D.tunel && D.tunel.legibles || []).filter((x) => x.hm && Number(x.hm.slice(0, 2)) === h);
    if (!ls.length) { fr.hidden = true; return; }
    const x = ls[Math.floor(Math.random() * ls.length)], d = dias[x.dia];
    fr.innerHTML = `«${esc(x.t)}»<small>${quien(x.q)} · ${d ? larga(d.f) : ''} · ${hb(x.hm)} · ${RED[x.r]}</small>`;
    fr.hidden = false;
  }
  function cerrarReloj() {
    if (!abierto(relojEl)) return;
    if (RL) RL.gira = null;
    RL = null; ver(relojEl, false); hacer('reloj'); botones(); mostrarSiguiente();
  }
  $('#cerrarReloj').addEventListener('click', (e) => { e.stopPropagation(); cerrarReloj(); });
  relojEl.addEventListener('click', (e) => e.stopPropagation());

  // ---------- F, G y H (él aprobó las listas el 23-dic): los tres usan el mismo panel de abajo, #reto ----------
  const reto = $('#reto'), rTitulo = $('#retoTit'), rCuerpo = $('#retoCuerpo'), rSigue = $('#retoSigue');
  let BU = null, OR = null, PA = null, buscarK = 0;      // buscarK: si sale a la mitad, vuelve a la pista en que iba
  const HALO = {};
  for (const [k, c] of [['oro', '255,224,138'], ['fuego', '255,176,110']]) {     // el halo ya dibujado: H enciende cientos a la vez
    const l = document.createElement('canvas'); l.width = l.height = 64;
    const x = l.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, `rgba(${c},.95)`); g.addColorStop(0.25, `rgba(${c},.5)`); g.addColorStop(1, `rgba(${c},0)`);
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); HALO[k] = l;
  }
  const lejos = (d) => (d.antes ? 999 : Math.abs(d.i - BU.meta.i));                // días de distancia a la que busca
  // cuánto se ve cada estrella (mm) y cuánto halo lleva (mk), según el juego que esté abierto; van de a poco
  let habiaBrillo = false;
  function brillos(dt, ya) {
    const activo = enReto();
    if (!activo && !habiaBrillo) return;
    let queda = false;
    for (const g of grupos) for (const d of g.dias) {
      let mm = 1, mk = 0;
      if (BU && !BU.hallada) {                       // F · las de cerca brillan más; suave al principio y más con cada intento
        const l = lejos(d), c = 0.45 * Math.exp(-l / 45) + 0.55 * Math.exp(-l / 5), f = Math.min(1, 0.4 + 0.2 * BU.intentos);
        mm = 0.45 + 0.55 * Math.min(1, c * 1.6); mk = d.f > hasta ? 0 : c * f * 0.75;
      } else if (OR && OR.camino) mm = OR.camino.ds.includes(d) ? 1 : 0.3;
      else if (PA && PA.p) { const n = PA.cada.get(d.i) || 0; mm = n ? 1 : 0.22; mk = n ? 0.25 + 0.6 * Math.log(1 + n) / Math.log(1 + PA.max) : 0; }
      const m0 = d.mm == null ? 1 : d.mm, k0 = d.mk || 0;
      d.mm = ya ? mm : hacia(m0, mm, dt, 320); d.mk = ya ? mk : hacia(k0, mk, dt, 320);
      if (Math.abs(d.mm - 1) > 0.01 || d.mk > 0.01) queda = true;
    }
    habiaBrillo = activo || queda;
  }
  const enPantalla = (d) => { const [px, py] = pos(d); return [px * vista.s + vista.x, py * vista.s + vista.y]; };
  function latido(d, ahora) {
    const [x, y] = enPantalla(d), k = instante() ? 0.4 : (ahora / 1400) % 1;
    ctx.strokeStyle = `rgba(255,236,170,${0.95 * (1 - k)})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 7 + 18 * k, 0, 6.2832); ctx.stroke();
  }
  function abrirReto(titulo, llenar, clase) {
    rTitulo.textContent = titulo; reto.className = 'ficha reto ' + clase;
    reto._gen = (reto._gen || 0) + 1; clearTimeout(reto._alto); reto.style.height = '';
    llenar(); ver(reto, true);
    if (zoomG >= 0) alejar(); else irA(base());
    botones();
  }
  function salirReto(k) {                            // k: el paso que terminó; sin k, se sale a la mitad
    clearTimeout(rCuerpo._t); BU = OR = PA = null; ver(reto, false);
    if (k) hacer(k);
    if (zoomG >= 0) alejar(); else { cerrarFicha(); irA(base()); }
    botones(); mostrarSiguiente();
  }
  $('#cerrarReto').addEventListener('click', (e) => { e.stopPropagation(); salirReto(); });
  reto.addEventListener('click', (e) => e.stopPropagation());
  rSigue.addEventListener('click', (e) => { e.stopPropagation(); if (reto.classList.contains('vacia')) return; if (BU) ayudar(); else if (OR) revisarOrden(); else if (PA) salirReto('palabras'); });

  // ---------- F · «Encuentra la estrella» ----------
  function buscar() { cerrarFicha(); pistaNueva(buscarK < D.buscar.length ? buscarK : 0); }
  function pistaNueva(k) {
    buscarK = k; BU = { k, meta: porFecha.get(D.buscar[k].fecha), intentos: 0, ayudas: 0, senala: false, hallada: false };
    abrirReto(`Encuentra la estrella · ${k + 1} de ${D.buscar.length}`, () => {
      rCuerpo.innerHTML = `<p class="b-pista">${esc(D.buscar[k].pista)}</p><p class="b-dice">Toca un mes y busca su estrella</p>`;
      rSigue.textContent = 'Ayúdame'; rSigue.className = 'siguiente suave'; rSigue.hidden = false;
    }, 'buscar');
  }
  const diceF = (t) => { const el = rCuerpo.querySelector('.b-dice'); if (el) cambiarTexto(el, t); };
  function probarEstrella(d) {
    if (seleccion !== d) { selVieja = seleccion; selViejaT = selT = performance.now(); seleccion = d; }
    if (d === BU.meta) {
      BU.hallada = true; BU.senala = false; vib([25, 40, 25]); acorde();
      ver(reto, false); abrirFicha(d); botones(); return;
    }
    BU.intentos++; grave();
    const l = lejos(d);
    diceF(`${larga(d.f)}: ${l <= 3 ? '¡te quemas! 🔥' : l <= 10 ? 'caliente' : l <= 35 ? 'tibio' : l <= 120 ? 'frío' : 'helado ❄️'}`);
  }
  function ayudar() {                                // 1.º dice el mes; 2.º la lleva y la estrella late: nunca se queda atascada
    if (BU.hallada) return;
    const g = BU.meta.g;
    if (!BU.ayudas++) { diceF(`Está en ${nombreMes(g).toLowerCase()}`); rSigue.textContent = 'Muéstramela'; return; }
    BU.senala = true; diceF('Es la que late: tócala');
    if (zoomG < 0) acercar(g); else if (zoomG !== g) { zoomG = g; irA(objetivo(g)); botones(); }
  }
  function siguientePista() {
    if (BU.k + 1 < D.buscar.length) { ver(ficha, false); pistaNueva(BU.k + 1); } else { buscarK = 0; salirReto('buscar'); }
  }

  // ---------- G · «Ordena la historia»: seis tarjetas que se arrastran ----------
  function ordenar() {
    const n = D.ordenar.length; let orden;
    do { orden = [...Array(n).keys()].sort(() => Math.random() - 0.5); } while (orden.filter((v, i) => v === i).length > 1);
    OR = { orden, fallos: 0, camino: null, bien: false };
    abrirReto('Ordena la historia', () => {
      rCuerpo.innerHTML = '<p class="b-dice">Arrastra cada una a su lugar: arriba, lo que pasó primero</p><ol class="o-lista"></ol>';
      orden.forEach((v) => rCuerpo.lastChild.appendChild(tarjetaO(v)));
      rSigue.textContent = 'Así fue'; rSigue.className = 'siguiente'; rSigue.hidden = false;
    }, 'ordenar');
  }
  function tarjetaO(v) {
    const li = document.createElement('li'); li.dataset.v = v;
    li.innerHTML = `<i aria-hidden="true">⠿</i><span>${esc(D.ordenar[v].texto)}</span><small></small>`;
    let y0 = 0, de = 0, a = 0, paso = 0, dedo = null;
    li.addEventListener('pointerdown', (e) => {
      if (!OR || OR.bien || rCuerpo.querySelector('.lleva') || e.button > 0) return;
      const ls = [...li.parentNode.children];
      de = a = ls.indexOf(li); y0 = e.clientY; dedo = e.pointerId;
      paso = ls[1].offsetTop - ls[0].offsetTop;
      ls.forEach((x) => x.classList.remove('si', 'no'));
      li.classList.add('lleva'); try { li.setPointerCapture(dedo); } catch (er) { /* sin captura */ }
      e.preventDefault();
    });
    li.addEventListener('pointermove', (e) => {
      if (e.pointerId !== dedo) return;
      const ls = [...li.parentNode.children];
      const dy = Math.max(-de * paso, Math.min((ls.length - 1 - de) * paso, e.clientY - y0));
      li.style.transform = `translateY(${dy}px) scale(1.02)`; a = de + Math.round(dy / paso);
      ls.forEach((x, i) => { if (x !== li) x.style.transform = i > de && i <= a ? `translateY(${-paso}px)` : i < de && i >= a ? `translateY(${paso}px)` : ''; });
    });
    const suelta = (e) => {
      if (e.pointerId !== dedo) return;
      dedo = null;
      const ol = li.parentNode; if (!ol) return;
      const ls = [...ol.children];
      // todas quedan donde ya se ven: se cambia el orden de verdad y se quitan los corrimientos sin animar; la suelta baja a su sitio
      const yVe = li.getBoundingClientRect().top;
      ol.classList.add('quieta'); ls.forEach((x) => { x.style.transform = ''; });
      if (a !== de) ol.insertBefore(li, a > de ? ls[a].nextSibling : ls[a]);
      const falta = yVe - li.getBoundingClientRect().top;
      li.style.transform = `translateY(${falta}px)`; void ol.offsetWidth;
      ol.classList.remove('quieta'); li.classList.remove('lleva'); li.style.transform = '';
      if (OR) OR.orden = [...ol.children].map((x) => Number(x.dataset.v));
    };
    li.addEventListener('pointerup', suelta); li.addEventListener('pointercancel', suelta);
    return li;
  }
  function revisarOrden() {
    if (OR.camino) { salirReto('ordenar'); return; }
    if (OR.bien) { verCamino(); return; }
    if (rCuerpo.querySelector('.lleva')) return;
    const ol = rCuerpo.querySelector('.o-lista');
    if (OR.fallos >= 3) {                            // tres intentos: se le muestra el orden (tampoco aquí se queda atascada)
      [...ol.children].sort((x, y) => x.dataset.v - y.dataset.v).forEach((x) => ol.appendChild(x));
      OR.orden = [...OR.orden].sort((x, y) => x - y);
    }
    const ls = [...ol.children], van = ls.filter((x, i) => Number(x.dataset.v) === i).length, dice = rCuerpo.querySelector('.b-dice');
    ls.forEach((x, i) => { const ok = Number(x.dataset.v) === i; x.classList.toggle('si', ok); x.classList.toggle('no', !ok); });
    if (van < ls.length) {
      OR.fallos++; grave();
      cambiarTexto(dice, `${van === 0 ? 'Ninguna está' : van === 1 ? 'Una está' : `${van} están`} en su lugar`);
      if (OR.fallos >= 3) rSigue.textContent = 'Ver cómo fue';
      return;
    }
    const sola = OR.fallos < 3; OR.bien = true; ol.classList.add('lista');
    if (sola) { vib([25, 40, 25]); acorde(); }
    ls.forEach((x, i) => { x.lastChild.textContent = larga(D.ordenar[i].fecha); });
    cambiarTexto(dice, sola ? '¡Así fue!' : 'Así fue'); rSigue.textContent = 'Ver el camino ›';
  }
  function verCamino() {
    const ds = D.ordenar.map((o) => porFecha.get(o.fecha));
    cambiarCaja(reto, () => {
      if (!OR) return;
      OR.camino = { ds, t0: performance.now() + (instante() ? -1e5 : 1300) };
      rCuerpo.innerHTML = `<p class="b-pista">${esc(D.ordenar_cierre || '')}</p>` +
        `<p class="b-dice">${fmt(ds[ds.length - 1].i - ds[0].i)} días de camino</p>`;
      rSigue.textContent = 'Seguir ›';
      setTimeout(() => irA(base()), 0);              // ya con el alto nuevo del panel
    });
  }
  function dibujarCamino() {
    const { ds, t0 } = OR.camino, m = Math.max(0, Math.min((performance.now() - t0) / 1100, ds.length - 1));
    const P = ds.map(enPantalla), hastaK = Math.floor(m);
    const camino = new Path2D(); camino.moveTo(...P[0]);
    for (let i = 1; i <= Math.min(hastaK + 1, ds.length - 1); i++) {
      const e = i <= hastaK ? 1 : suave(m - hastaK), [x0, y0] = P[i - 1], [x1, y1] = P[i];
      camino.lineTo(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e);
    }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255,224,138,.18)'; ctx.lineWidth = 7; ctx.stroke(camino);
    ctx.strokeStyle = 'rgba(255,236,170,.9)'; ctx.lineWidth = 1.6; ctx.stroke(camino);
    ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    P.forEach(([x, y], i) => {                       // el número de cada momento, al lado de su estrella
      const a = Math.max(0, Math.min(1, (m - i) * 3 + 1)); if (a <= 0) return;
      ctx.globalAlpha = a; ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(x + 13, y - 13, 9, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#1a1430'; ctx.fillText(i + 1, x + 13, y - 12.5);
    });
    ctx.globalAlpha = 1; ctx.textBaseline = 'alphabetic';
  }

  // ---------- H · «Nuestras palabras»: al tocar una, se encienden los días en que se dijo ----------
  function palabras() {
    PA = { p: null, cada: new Map(), max: 1, vistas: new Set() };
    abrirReto('Nuestras palabras', () => {
      rCuerpo.innerHTML = '<div class="p-ops"></div><div class="p-det"><p class="b-dice">Toca una y mira en el cielo los días en que la hemos dicho</p></div>';
      D.palabras.forEach((p) => {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = p.t;
        b.addEventListener('click', (e) => { e.stopPropagation(); encender(p, b); });
        rCuerpo.firstChild.appendChild(b);
      });
      rSigue.className = 'siguiente'; rSigue.textContent = 'Seguir ›'; rSigue.hidden = !hecho.has('palabras');
    }, 'palabras');
  }
  function encender(p, b) {
    if (PA.p === p) return;
    PA.p = p; PA.cada = new Map(p.dias); PA.max = Math.max(...p.dias.map((x) => x[1])); PA.vistas.add(p.t); tintineo(PA.vistas.size);
    rCuerpo.querySelectorAll('.p-ops button').forEach((x) => x.classList.toggle('esta', x === b)); b.classList.add('vista');
    const det = rCuerpo.querySelector('.p-det'), f = p.primera, gen = det._gen = (det._gen || 0) + 1;
    const mas = p.S > p.I ? ['Sara', p.S, 'Isaac', p.I] : ['Isaac', p.I, 'Sara', p.S], faltanP = D.palabras.length - PA.vistas.size;
    const poner = () => {
      if (!PA || det._gen !== gen) return;
      estirar(reto, () => {
        det.innerHTML = `<p class="p-cifra"><b>${fmt(p.n)}</b> mensajes en <b>${fmt(p.dias.length)}</b> días</p>` +
          `<p class="cifras">Quien más la dice: ${mas[0]}, ${fmt(mas[1])} · ${mas[2]}, ${fmt(mas[3])}</p>` +
          `<blockquote class="frase">${f.texto ? `«${esc(f.texto)}»` : 'La primera vez'}<small>${f.texto ? 'La primera vez: ' : ''}${quien(f.quien)} · ${larga(f.fecha)} · ${f.hora}</small></blockquote>` +
          (faltanP && !hecho.has('palabras') ? `<p class="b-dice">Te ${faltanP === 1 ? 'falta una' : `faltan ${faltanP}`}</p>` : '');
        if (!faltanP) rSigue.hidden = false;
        det.classList.remove('muda');
      });
      irA(base(), 700);
    };
    if (instante()) { poner(); return; }
    det.classList.add('muda'); setTimeout(poner, 220);
  }

  // ---------- el final: «el mismo cielo», las cifras, su mensaje y C · «Nuestras páginas» ----------
  function armarFinal() {
    const f = (D.textos && D.textos.final) || {}, tot = D.totales;
    const parte = (c) => (c ? `«${c.texto.split(' / ').map(esc).join('<br>')}»<small>${quien(c.quien)}${c.fecha ? ', ' + c.fecha : ''}</small>` : '');
    $('#fAntes').innerHTML = parte(f.antes); $('#fAntes').hidden = !f.antes;
    $('#fCita').innerHTML = parte(f.cita); $('#fCita').hidden = !f.cita;
    $('#fTitulo').textContent = (f.titulo || 'El mismo cielo') + ' ✦';
    $('#fCuenta').textContent = f.cuenta || `${fmt(tot.total)} mensajes`;
    carta = (f.mensaje || []).filter(Boolean);
    $('#fMensaje').hidden = carta.length > 0;                        // sin carta: el espacio marcado
    const h = leer(LLAVE_HOJA), sigue = h && h.k > 0 && h.k < carta.length;           // la dejó a la mitad
    $('#fLeer').textContent = sigue ? `Seguir en la hoja ${h.k + 1} ›` : carta.length ? f.leer || 'Seguir ›' : 'Seguir ›';
    $('#fDesde').hidden = !sigue;
    $('#fFirma').textContent = f.firma ? '— ' + f.firma : '';
    $('#fPosdata').innerHTML = (f.posdatas || (f.posdata ? [f.posdata] : [])).map((x) => `<span>${esc(x)}</span>`).join('');  // una o varias
    $('#fReleer').hidden = !carta.length;
    $('#fPaginas').textContent = f.paginas || 'Nuestras páginas';
    $('#tarjetas').innerHTML = (D.paginas || []).map((p) =>
      `<a class="tarjeta" href="${esc(p.url)}" target="_blank" rel="noopener"><span class="t-simb" aria-hidden="true">${p.simbolo}</span>` +
      `<b>${esc(p.nombre)}</b><small>${esc(p.fecha)}</small></a>`).join('');
    $('#tarjetas').hidden = !(D.paginas && D.paginas.length); $('#fPaginas').hidden = $('#tarjetas').hidden;
    $('#volverFinal').textContent = f.volver || 'Volver al cielo';
    const es = D.escribir, eEl = $('#fEscribir');                    // M · lo que ella escriba le llega a él por WhatsApp
    eEl.hidden = !(es && es.numero);
    if (es && es.numero) {
      $('#eTitulo').textContent = es.titulo; $('#eTexto').placeholder = es.ayuda; $('#eEnviar').textContent = es.boton;
    }
  }
  $('#eTexto').addEventListener('input', () => { $('#eEnviar').disabled = !$('#eTexto').value.trim(); });
  $('#eEnviar').addEventListener('click', (e) => {
    e.stopPropagation();
    const t = $('#eTexto').value.trim();
    if (!t || !D.escribir) return;
    vib(30);
    window.open(`https://wa.me/${D.escribir.numero}?text=${encodeURIComponent(t)}`, '_blank', 'noopener');
  });

  // ---------- J · los collages «cómo te veo»: el collage en grande; al tocar un cuadro, lo que dijo quien lo hizo ----------
  const colEl = $('#collage');
  let colK = 0;
  function abrirCollage(k) {
    colK = k; if (!vi.c.includes(k)) { vi.c.push(k); guardarVisto(); }
    const p = D.collages.partes[k], img = $('#cImg');
    img.src = p.img; img.style.aspectRatio = `${p.ancho} / ${p.alto}`;
    $('#cTit').textContent = p.quien === 'I' ? 'Cómo la ve Isaac' : 'Cómo lo ve Sara';
    $('#cOtro').textContent = p.quien === 'I' ? 'Ver cómo lo ve Sara ›' : '‹ Ver cómo la ve Isaac';
    $('#cRejilla').innerHTML = p.cuadros.map((c, i) => `<button type="button" data-i="${i}" aria-label="${esc(c.nombre)}"></button>`).join('');
    $('#cRejilla').querySelectorAll('button').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); cuadro(Number(b.dataset.i)); }));
    cuadro(-1);
    ver(colEl, true); if (TR) seguir();
  }
  function cerrarCollage() { ver(colEl, false); if (TR) seguir(); }
  function cuadro(i) {
    const p = D.collages.partes[colK], t = $('#cTexto');
    $('#cRejilla').querySelectorAll('button').forEach((b, j) => b.classList.toggle('sel', j === i));
    const c = p.cuadros[i], html = i < 0 ? '<span class="c-ayuda">Toca un cuadro</span>'
      : `<b>${esc(c.nombre)}</b>«${c.texto.split(' / ').map(esc).join('<br>')}»<small>${quien(p.quien)}, ${c.hora}</small>`;
    clearTimeout(t._muda);
    if (instante() || !abierto(colEl)) { t.innerHTML = html; t.scrollTop = 0; return; }
    t.classList.add('muda');                          // lo viejo se desvanece y entra lo nuevo
    t._muda = setTimeout(() => { t.innerHTML = html; t.scrollTop = 0; t.classList.remove('muda'); }, 260);
  }
  $('#cOtro').addEventListener('click', (e) => { e.stopPropagation(); abrirCollage(1 - colK); });
  $('#cCerrar').addEventListener('click', (e) => { e.stopPropagation(); cerrarCollage(); });
  colEl.addEventListener('click', (e) => e.stopPropagation());

  // ---------- las hojas (D.regalo): una por una, con ‹ ›, deslizando o con las flechas; «atrás» y la × vuelven a la ficha ----------
  const hojasEl = $('#hojas'), hCaja = $('#hCaja');
  let hK = 0, hDedo = null;
  function abrirHojas() { $('#hTit').textContent = D.regalo.titulo; ver(hojasEl, true); hojaN(0, true); if (TR) seguir(); }
  function cerrarHojas() { ver(hojasEl, false); if (TR) seguir(); }
  function hojaN(k, ya) {
    const hs = D.regalo.hojas; if (k < 0 || k >= hs.length) return;
    hK = k; $('#hNum').textContent = `${k + 1} / ${hs.length}`; $('#hAtras').disabled = !k; $('#hAdelante').disabled = k === hs.length - 1;
    const poner = () => {
      const h = hs[hK], im = $('#hImg'), t = $('#hTexto'); im.width = h.ancho; im.height = h.alto; im.src = h.img;
      t.innerHTML = h.lineas.map((x) => `<p>${esc(x)}</p>`).join(''); t.classList.toggle('corto', h.lineas.every((x) => x.length < 130));
      hCaja.scrollTop = 0; hCaja.classList.remove('muda');
    };
    clearTimeout(hCaja._muda);
    if (ya || instante()) { poner(); return; }
    hCaja.classList.add('muda'); hCaja._muda = setTimeout(poner, 260);      // lo viejo se desvanece y entra lo nuevo
  }
  $('#fichaHojas').addEventListener('click', (e) => { e.stopPropagation(); abrirHojas(); });
  $('#hAtras').addEventListener('click', (e) => { e.stopPropagation(); hojaN(hK - 1); });
  $('#hAdelante').addEventListener('click', (e) => { e.stopPropagation(); hojaN(hK + 1); });
  $('#hCerrar').addEventListener('click', (e) => { e.stopPropagation(); cerrarHojas(); });
  hojasEl.addEventListener('click', (e) => e.stopPropagation());
  hojasEl.addEventListener('touchstart', (e) => { hDedo = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
  hojasEl.addEventListener('touchend', (e) => {
    if (!hDedo) return;
    const x = e.changedTouches[0].clientX - hDedo[0], y = e.changedTouches[0].clientY - hDedo[1]; hDedo = null;
    if (Math.abs(x) > 50 && Math.abs(x) > 1.6 * Math.abs(y)) hojaN(hK + (x < 0 ? 1 : -1));
  }, { passive: true });
  addEventListener('keydown', (e) => { if (abierto(hojasEl)) { if (e.key === 'ArrowRight') hojaN(hK + 1); else if (e.key === 'ArrowLeft') hojaN(hK - 1); } });

  // el final tiene tres partes: fInicio («el mismo cielo» + cifras) → fCarta (su carta, hoja por hoja) → fFin (las páginas)
  let carta = [], hoja = -1, relojes = [];
  const fCarta = $('#fCarta'), fArriba = $('#fArriba'), fAbajo = $('#fAbajo'), fHoja = $('#fHoja');
  const sinAnim = instante;

  // una de las tres partes; la que estaba se desvanece y entra la otra, y sus líneas aparecen una tras otra.
  // luego(): lo que hay que hacer ya con la parte a la vista (la carta mide su sitio para la letra)
  function mostrarParte(id, luego) {
    const partes = ['fInicio', 'fCarta', 'fPila', 'fFin'].map((x) => $('#' + x)), nueva = $('#' + id);
    const vieja = partes.find((x) => x !== nueva && abierto(x));
    relojes.forEach(clearTimeout); relojes = [];
    const entrar = () => {
      partes.forEach((x) => { if (x !== nueva) { x.hidden = true; x.classList.remove('sale'); } });
      nueva.classList.remove('sale'); nueva.hidden = false;
      finalEl.classList.toggle('en-carta', id === 'fCarta');
      finalEl.classList.toggle('en-pila', id === 'fPila');
      finalEl.scrollTop = 0;
      if (luego) luego();
      if (id === 'fCarta' || id === 'fPila') return;
      const ls = [...nueva.querySelectorAll('.linea')].filter((x) => !x.hidden);
      ls.forEach((x) => x.classList.remove('ve'));
      ls.forEach((x, k) => relojes.push(setTimeout(() => x.classList.add('ve'), sinAnim() ? 0 : 250 + k * (id === 'fFin' ? 300 : 600))));
    };
    if (vieja && !sinAnim()) { vieja.classList.add('sale'); relojes.push(setTimeout(entrar, 420)); } else entrar();
  }

  function irAlFinal() {
    terminarGuia(); quitarTip();
    alejar(); cerrarFicha(); armarFinal();
    ver(finalEl, true); vioFinal = true; botones();
    mostrarParte('fInicio');
  }

  // un globo de chat de fondo: el mensaje real, a la izquierda si es de ella y a la derecha si es de él, con el color de su red
  function globoFondo(g) {
    const el = document.createElement('div');
    el.className = 'f-globo ' + (g.quien === 'S' ? 's' : 'i');
    el.style.setProperty('--c', COLOR[g.red].join(', '));
    el.innerHTML = `${g.texto.map(esc).join('<br>')}<small>${quien(g.quien)} · ${esc(g.fecha)} · ${RED[g.red]}</small>`;
    return el;
  }

  // la letra del párrafo, lo más grande que deje sitio para los mensajes (~2 globos arriba y ~2 abajo; 48 = botones,
  // 54 = márgenes y separaciones)
  function ajustarLetra() {
    const p = $('#fParrafo'), alto = fCarta.clientHeight, base = innerWidth >= 700 ? 20 : 19;
    for (let fs = base; fs >= 15; fs--) {
      p.style.setProperty('--fs', fs + 'px');
      if (alto - fHoja.offsetHeight - 48 - 54 >= 250) return fs;
    }
    return 15;
  }

  // pasar de hoja: la hoja y sus mensajes se desvanecen y entra la otra (nada cambia de golpe)
  let pasando = 0;
  function verHoja(k) {
    if (!carta.length || k >= carta.length) { guardar(LLAVE_HOJA, { fin: 1 }); escena(0); return; }     // después de la carta: los nombres y los «te amo»
    if (k < 0) { armarFinal(); mostrarParte('fInicio'); return; }
    const gen = ++pasando, pintar = () => { if (gen === pasando) pintarHoja(k); };
    if (!abierto(fCarta)) { mostrarParte('fCarta', pintar); return; }
    relojes.forEach(clearTimeout); relojes = [];
    if (sinAnim()) { pintar(); return; }
    fCarta.classList.add('pasa');
    relojes.push(setTimeout(() => { fCarta.classList.remove('pasa'); pintar(); }, 400));
  }

  // un globo nuevo entra desde abajo y los que ya estaban suben deslizándose (como en un chat), sin saltos
  function ponerGlobo(cont, el) {
    if (sinAnim() || !el.animate) { cont.appendChild(el); return; }
    const antes = [...cont.children].map((c) => [c, c.getBoundingClientRect().top]);
    cont.appendChild(el);
    const curva = { duration: 900, easing: 'cubic-bezier(.22,.75,.25,1)' };
    for (const [c, y0] of antes) {
      const dy = y0 - c.getBoundingClientRect().top;
      if (Math.abs(dy) > 0.5) c.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], curva);
    }
    el.animate([{ opacity: 0, transform: 'translateY(18px) scale(.96)' }, { opacity: 1, transform: 'none' }], { ...curva, fill: 'backwards' });
  }

  function pintarHoja(k) {
    hoja = k;
    if (!(leer(LLAVE_HOJA) || {}).fin) guardar(LLAVE_HOJA, { k });      // terminada una vez, ya no ofrece «seguir en…»
    relojes.forEach(clearTimeout); relojes = [];
    const P = carta[k], ultima = k === carta.length - 1;
    fHoja.classList.add('cambia');
    $('#fParrafo').textContent = P.texto; $('#fParrafo').hidden = !P.texto;      // la última hoja lleva solo las posdatas
    const cierra = P.texto && (ultima || !carta[k + 1].texto);                   // la firma, al pie de la carta
    $('#fFirma').hidden = !(cierra && $('#fFirma').textContent);
    $('#fPosdata').hidden = !(ultima && $('#fPosdata').childElementCount);
    $('#fNum').textContent = `${k + 1} / ${carta.length}`;
    $('#fAdelante').setAttribute('aria-label', ultima ? 'Seguir' : 'Siguiente');
    $('#fAdelante').textContent = ultima ? 'Seguir ›' : '›'; $('#fAdelante').classList.toggle('largo', ultima);
    fArriba.replaceChildren(); fAbajo.replaceChildren();
    ajustarLetra();
    void fHoja.offsetWidth; fHoja.classList.remove('cambia');
    // en orden de fecha: los primeros arriba (encima del párrafo), los demás abajo, según el sitio de cada lado
    const F = P.fondo || [], aA = fArriba.clientHeight, aB = fAbajo.clientHeight;
    const nA = aA + aB > 0 ? Math.round(F.length * aA / (aA + aB)) : 0;
    F.forEach((g, i) => {
      const poner = () => ponerGlobo(i < nA ? fArriba : fAbajo, globoFondo(g));
      if (sinAnim()) poner(); else relojes.push(setTimeout(poner, 700 + i * 1600));
    });
  }

  // ---------- después de la carta (él, 21-dic): «cómo te he llamado» y «cómo te he dicho que te amo» ----------
  // Arranca con uno o dos globos de chat reales; luego cada nombre (o cada «te amo») cae y se apila encima del anterior, en
  // el orden en que él los fue diciendo, cada vez más rápido; los de abajo se van apagando. Tocar la pantalla apura.
  // En el «te amo» de los idiomas (2-dic) caen de golpe todos los idiomas de ese mensaje, chiquitos.
  let PL = null;                                         // la escena que corre (el arnés la mira)
  const corta = (s) => { const f = fechaDe(s); return `${f.d} ${MES3[f.m - 1]} ${f.a}`; };
  const deGolpe = () => q.has('saltar') || document.body.classList.contains('sin-anim');   // solo las fotos: todo ya puesto
  const pilaEl = $('#fPila'), monton = $('#pMonton'), pGlobos = $('#pGlobos'), pCierre = $('#pCierre'), pSeguir = $('#pSeguir');

  function escena(k) {
    const t = D.textos || {}, E = k === 0 ? t.llamado : t.teamo;
    if (!E || !(E.lista || []).length) { if (k === 0) escena(1); else { PL = null; mostrarParte('fFin'); } return; }
    if (!abierto(pilaEl)) { mostrarParte('fPila', () => armarEscena(k, E)); return; }
    relojes.forEach(clearTimeout); relojes = [];
    if (sinAnim()) { armarEscena(k, E); return; }
    pilaEl.classList.add('sale');                        // la pila de antes se desvanece y entra la otra escena
    relojes.push(setTimeout(() => armarEscena(k, E), 460));
  }

  function armarEscena(k, E) {
    relojes.forEach(clearTimeout); relojes = [];
    const S = PL = { k, puestos: 0, total: E.lista.length, listo: false, rapido: 1, z: 0, orden: [] };
    const golpe = deGolpe(), amo = k === 1;
    pilaEl.classList.remove('sale');
    monton.replaceChildren(); pGlobos.replaceChildren(); pGlobos.classList.remove('va');
    pCierre.textContent = E.cierre || ''; pCierre.classList.remove('ve'); pSeguir.hidden = true;
    $('#pTitulo').textContent = E.titulo || '';
    const arriba = $('#pArriba');
    arriba.textContent = amo ? E.globo_txt || '' : E.arriba || ''; arriba.style.opacity = '';
    const luego = (fn, ms) => { if (golpe) fn(); else relojes.push(setTimeout(() => { if (PL === S) fn(); }, ms)); };
    const globo = (g) => ponerGlobo(pGlobos, globoFondo({ quien: g.quien, red: g.red, texto: [g.texto], fecha: g.fecha }));

    // 1 · el arranque: sus palabras de ese día (y en «te amo», después, el primero de verdad)
    let t = 500;
    luego(() => globo(E.globo), t);
    if (!amo && E.respuesta) luego(() => globo(E.respuesta), t += 1800);
    if (amo && E.primero) {
      luego(() => { const p = document.createElement('p'); p.className = 'p-nota'; p.textContent = E.primero_txt || ''; pGlobos.appendChild(p); }, t += 2800);
      luego(() => globo(E.primero), t += 900);
    }
    // 2 · la conversación se queda quieta hasta que ella toque (él, 22-dic, chat 22: «que se quede quieto hasta que no se le dé a
    // la pantalla para continuar, lo mismo como cuando al principio»); al tocar, los globos se recogen y caen los papelitos
    S.espera = true;
    const arrancar = () => {
      S.espera = false; S.tocable = false;
      pGlobos.classList.add('va'); arriba.style.opacity = '0';
      luego(siguiente, 900);
    };
    if (golpe) S.espera = false;
    else luego(() => {
      const p = document.createElement('p'); p.className = 'p-toca'; p.textContent = 'Toca para seguir';
      pGlobos.appendChild(p); requestAnimationFrame(() => p.classList.add('ve'));
      S.tocable = true; S.arrancar = arrancar;
    }, t += 1600);

    const colocar = (el, f) => {
      el.style.zIndex = ++S.z;
      monton.appendChild(el);
      const W = monton.clientWidth, H = monton.clientHeight, w = el.offsetWidth, h = el.offsetHeight;
      const x = (Math.random() * 2 - 1) * Math.max(0, (W - w) / 2) * 0.7 * f;
      const y = (Math.random() * 2 - 1) * Math.max(0, (H - h) / 2) * 0.7 * f;
      const r = (Math.random() * 2 - 1) * 7, fin = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) rotate(${r}deg)`;
      el.style.transform = fin;
      if (!sinAnim() && el.animate) {
        el.animate([{ opacity: 0, transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y - H * 0.55 - 90}px)) rotate(${r * 3}deg) scale(1.12)` },
          { opacity: 1, transform: fin }], { duration: 850 / Math.min(S.rapido, 2), easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
      }
    };
    const envejecer = (grupo) => {                       // el de abajo se apaga un poco; seis más abajo, del todo
      S.orden.push(grupo); const n = S.orden.length;
      if (n >= 2) S.orden[n - 2].forEach((el) => el.classList.add('viejo'));
      if (n >= 7) S.orden[n - 7].forEach((el) => el.classList.add('muy'));
    };
    const papel = (it) => {
      const el = document.createElement('div'), n = it.t.length;
      el.className = 'papel' + (amo ? ' amo' : '');
      el.style.setProperty('--c', COLOR[it.red].join(', '));
      el.style.setProperty('--fs', Math.round((n > 60 ? 17 : n > 34 ? 20 : n > 18 ? 24 : 30) * (innerWidth < 380 ? 0.9 : 1)) + 'px');
      el.innerHTML = `${esc(it.t)}<small>${corta(it.fecha)} · ${RED[it.red]}</small>`;
      colocar(el, 1); envejecer([el]);
    };
    const lluvia = (it) => {                             // los idiomas: todos a la vez, chiquitos y repartidos
      const grupo = it.idiomas.map((txt, j) => {
        const el = document.createElement('div');
        el.className = 'papel amo idioma'; el.textContent = txt;
        if (golpe) colocar(el, 1.35); else relojes.push(setTimeout(() => { if (PL === S) colocar(el, 1.35); }, j * 45 / S.rapido));
        return el;
      });
      envejecer(grupo);
      luego(() => papel({ t: `te amo en ${it.idiomas.length} idiomas`, fecha: it.fecha, red: it.red }), it.idiomas.length * 45 / S.rapido + 500);
    };
    let i = 0;
    const terminar = () => {
      S.listo = true; pCierre.classList.add('ve');
      luego(() => { pSeguir.hidden = false; }, 1300);
    };
    const siguiente = () => {
      if (PL !== S) return;
      if (i >= E.lista.length) { terminar(); return; }
      const it = E.lista[i++]; S.puestos = i;
      if (it.idiomas) lluvia(it); else papel(it);
      if (golpe) { siguiente(); return; }
      const ms = (Math.max(170, 950 * Math.pow(0.94, i)) + (it.idiomas ? it.idiomas.length * 45 + 1400 : 0)) / S.rapido;
      relojes.push(setTimeout(siguiente, ms));
    };
    if (golpe) { pGlobos.classList.add('va'); arriba.style.opacity = '0'; siguiente(); }
  }
  pilaEl.addEventListener('click', (e) => {              // tocar: primero sigue (si la conversación espera), luego apura
    if (!PL || e.target === pSeguir) return;
    if (PL.espera) { if (PL.tocable) PL.arrancar(); return; }
    if (!PL.listo) PL.rapido = 4;                        // apura (no salta: se ve igual, pero más rápido)
  });
  pSeguir.addEventListener('click', (e) => {
    e.stopPropagation();
    if (PL && PL.k === 0) escena(1); else { PL = null; mostrarParte('fFin'); }
  });

  $('#fLeer').addEventListener('click', (e) => { e.stopPropagation(); const h = leer(LLAVE_HOJA); verHoja(h && h.k > 0 && h.k < carta.length ? h.k : 0); });
  $('#fDesde').addEventListener('click', (e) => { e.stopPropagation(); verHoja(0); });
  $('#fAtras').addEventListener('click', (e) => { e.stopPropagation(); verHoja(hoja - 1); });
  $('#fAdelante').addEventListener('click', (e) => { e.stopPropagation(); verHoja(hoja + 1); });
  $('#fReleer').addEventListener('click', (e) => { e.stopPropagation(); verHoja(carta.length - 1); });
  let dedo = null;                              // en el teléfono también se pasa la hoja deslizando
  fCarta.addEventListener('touchstart', (e) => { dedo = [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
  fCarta.addEventListener('touchend', (e) => {
    if (!dedo) return;
    const dx = e.changedTouches[0].clientX - dedo[0], dy = e.changedTouches[0].clientY - dedo[1]; dedo = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) verHoja(hoja + (dx < 0 ? 1 : -1));
  }, { passive: true });
  addEventListener('keydown', (e) => {
    if (!abierto(finalEl) || !abierto(fCarta)) return;
    if (e.key === 'ArrowRight') verHoja(hoja + 1); else if (e.key === 'ArrowLeft') verHoja(hoja - 1);
  });
  addEventListener('resize', () => { if (abierto(finalEl) && abierto(fCarta)) ajustarLetra(); });
  function cerrarFinal() { relojes.forEach(clearTimeout); PL = null; ver(finalEl, false); botones(); }
  $('#volverFinal').addEventListener('click', (e) => { e.stopPropagation(); cerrarFinal(); });

  // ---------- el «atrás» del teléfono vuelve un paso; nunca saca de la página desde adentro (25-dic) ----------
  // Con CloseWatcher (Chrome de Android 126 o más nuevo). Probado en un teléfono: volver a guardar un paso en el historial al
  // recibir el «atrás» no sirve, porque Chrome se salta los que se guardan sin un toque. En el cielo entero, sin nada abierto,
  // «atrás» sale como en cualquier página. En el PC, la tecla Esc hace lo mismo.
  // Si el navegador no lo tiene: con cada toque se guardan de una vez varios pasos en el historial, y cada «atrás» gasta uno.
  let CW = null;
  const RESERVA = 6, sinCW = !('CloseWatcher' in window);
  const adentro = () => explorando && (zoomG >= 0 || !!(TR || HI || BU || OR || PA || (J && J.activo)) || [hojasEl, colEl, ayudaEl, finalEl, menuEl, relojEl, ficha].some(abierto));
  function puerta() {
    if (sinCW) return;
    if (!adentro()) { if (CW) { const c = CW; CW = null; c.destroy(); } return; }
    if (CW) return;
    try { CW = new CloseWatcher(); } catch (er) { return; }
    CW.onclose = () => { if (!CW) return; CW = null; atras(); puerta(); };
  }
  if (sinCW) {
    const van = () => (history.state && history.state.paso) || 0;
    addEventListener('click', () => setTimeout(() => { if (adentro()) for (let k = van() + 1; k <= RESERVA; k++) history.pushState({ paso: k }, ''); }), true);
    addEventListener('popstate', () => { if (adentro()) atras(); else if (van()) history.back(); });      // los que sobran no estorban al salir
  }
  function atras() {
    if (abierto(hojasEl)) { cerrarHojas(); return; }
    if (abierto(colEl)) { cerrarCollage(); return; }
    if (abierto(ayudaEl)) { cerrarAyuda(); return; }
    if (abierto(finalEl)) {
      if (abierto(fCarta)) verHoja(hoja - 1);
      else if (abierto(pilaEl) || abierto($('#fFin'))) { PL = null; if (carta.length) verHoja(carta.length - 1); else mostrarParte('fInicio'); }
      else if (abierto($('#fInicio'))) cerrarFinal();
      return;
    }
    if (abierto(menuEl)) { ver(menuEl, false); return; }
    if (abierto(relojEl)) { cerrarReloj(); return; }
    if (J && J.activo) { pausarJuego(); return; }
    if (HI) { cielo.click(); return; }
    if (TR) { salirRecorrido(); return; }
    if (BU && BU.hallada) { siguientePista(); return; }
    if ((BU && zoomG < 0) || OR || PA) { salirReto(); return; }
    if (abierto(ficha)) { cerrarFicha(); return; }
    if (zoomG >= 0) alejar();
  }
  alFinalBtn.addEventListener('click', (e) => { e.stopPropagation(); irAlFinal(); });
  finalEl.addEventListener('click', (e) => e.stopPropagation());

  lienzo.addEventListener('click', (ev) => {
    if (abierto(ayudaEl)) { cerrarAyuda(); return; }
    SE = null;
    if (!explorando || (J && J.activo) || HI || OR || PA) return;
    if (BU && BU.hallada) { siguientePista(); return; }
    if (abierto(menuEl)) { ver(menuEl, false); return; }       // tocar el cielo cierra el menú o el reloj
    if (abierto(relojEl)) { cerrarReloj(); return; }
    const r = lienzo.getBoundingClientRect(), x = ev.clientX - r.left - par.x, y = ev.clientY - r.top - par.y;
    const mx = (x - vista.x) / vista.s, my = (y - vista.y) / vista.s;
    if (zoomG < 0) {
      let mejor = -1, md = Infinity;
      grupos.forEach((g, i) => { const dd = Math.hypot(mx - g.cx, my - g.cy); if (dd < md && g.dias.length) { md = dd; mejor = i; } });
      if (mejor >= 0 && md < R * 1.5) acercar(mejor);
      return;
    }
    let mejor = null, md = Infinity;
    for (const d of grupos[zoomG].dias) {
      const [px, py] = pos(d), dd = Math.hypot(px * vista.s + vista.x - x, py * vista.s + vista.y - y);
      if (dd < md) { md = dd; mejor = d; }
    }
    if (BU) { if (mejor && md < 30) probarEstrella(mejor); return; }
    if (mejor && md < 30) abrirFicha(mejor); else cerrarFicha();
  });

  addEventListener('resize', () => { if (grupos.length) medir(); });

  // ---------- la ayuda para ella (él, 23-dic, chat 25): la guía de la primera vez, el «?», lo que le falta por ver y los tips.
  // Los textos viven en preparar.py (AYUDA). Lo que ya vio se recuerda en este teléfono. ----------
  const VISTO = 'pmmc-visto';
  let vi = { m: [], e: [], c: [], a: 0, g: 0, t: [] };    // meses, días especiales, collages, una apagada, la guía, tips dichos
  let GU = null, TP = null, SE = null, ultimoToque = 0, ultimoTip = 0;     // la guía en curso, el tip a la vista, lo que se señala
  const ayudaBtn = $('#ayudaBtn'), ayudaEl = $('#ayuda'), guiaEl = $('#guia'), guiaSi = $('#guiaSi'), guiaNo = $('#guiaNo');
  function leerVisto() { try { vi = { ...vi, ...JSON.parse(localStorage.getItem(VISTO) || '{}') }; } catch (er) { /* desde cero */ } }
  function guardarVisto() { try { localStorage.setItem(VISTO, JSON.stringify(vi)); } catch (er) { /* sin almacenamiento */ } }
  function verMes(gi) { const c = grupos[gi].clave; if (c !== 'antes' && !vi.m.includes(c)) { vi.m.push(c); guardarVisto(); } }
  function verDia(d) {
    if (d.esp && !vi.e.includes(d.f)) { vi.e.push(d.f); guardarVisto(); }
    if (!d.n && !d.antes && !d.llega && !vi.a) { vi.a = 1; guardarVisto(); }
  }
  // lo que hay por ver, solo hasta el último día con mensajes
  const PORVER = {
    mes: () => grupos.filter((g) => g.clave !== 'antes' && g.dias.length && g.dias[0].f <= hasta).map((g) => [g, vi.m.includes(g.clave)]),
    especial: () => [...grupos[0].dias, ...dias].filter((d) => d.esp && (d.antes || d.f <= hasta)).map((d) => [d, vi.e.includes(d.f)]),
    pagina: () => dias.filter((d) => d.gu && d.f <= hasta).map((d) => [d, vi.e.includes(d.f)]),
    collage: () => (D.collages ? D.collages.partes.map((p, k) => [porFecha.get(D.collages.fecha), vi.c.includes(k)]) : []),
    apagada: () => { const d = dias.find((x) => !x.n && !x.esp && x.f <= hasta); return d ? [[d, !!vi.a]] : []; },
  };
  const loSiguiente = (k) => { const l = PORVER[k](); return (l.find(([, ya]) => !ya) || l[0] || [])[0]; };

  // señalar: el cielo va hasta allá y el mes o la estrella late hasta que ella toque
  function dibujarSenal(ahora) {
    if (ahora - SE.t0 > 20000) { SE = null; return; }
    if (SE.d) { latido(SE.d, ahora); return; }
    const g = SE.g, k = instante() ? 0.4 : (ahora / 1600) % 1, x = g.cx * vista.s + vista.x, y = g.cy * vista.s + vista.y;
    ctx.strokeStyle = `rgba(255,236,170,${0.9 * (1 - k)})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, g.r * vista.s * (0.85 + 0.45 * k), 0, 6.2832); ctx.stroke();
  }
  function senalarDia(d) {
    if (!d) return;
    cerrarFicha();
    if (zoomG < 0) acercar(d.g); else if (zoomG !== d.g) { zoomG = d.g; verMes(d.g); irA(objetivo(d.g)); botones(); }
    SE = { d, t0: performance.now() };
  }
  function mostrar(k) {
    cerrarAyuda(); quitarTip();
    if (k === 'jugar') { alejar(); abrirMenu(); return; }
    if (k === 'mes') { const g = loSiguiente('mes'); alejar(); cerrarFicha(); SE = { g, t0: performance.now() }; return; }
    if (k === 'estrella') {                              // una con frase, del mes en que está o del último
      const g = zoomG >= 0 ? grupos[zoomG] : grupos[dias.find((d) => d.f === hasta).g];
      senalarDia(g.dias.find((d) => d.n && !d.esp && D.frase_del_dia[d.f]) || g.dias.find((d) => d.n) || g.dias[0]); return;
    }
    senalarDia(loSiguiente(k));
  }

  // el panel del «?»: en el cielo, todo; en un juego o en la carta, lo de ese lugar
  function abrirAyuda() {
    const A = D.ayuda, cont = $('#ayudaCuerpo'), donde = abierto(finalEl) ? 'carta' : J && J.activo ? 'juego' : BU ? 'buscar' : OR ? 'ordenar' : PA ? 'palabras' : '';
    terminarGuia(); quitarTip(); SE = null;
    if (!donde) { ver(menuEl, false); cerrarReloj(); cerrarFicha(); }
    const L = donde && A.lugares[donde];
    $('#ayudaTit').textContent = L ? L[0] : A.titulo;
    if (L) cont.innerHTML = L.slice(1).map((x) => `<p class="a-lugar">${esc(x)}</p>`).join('');
    else {
      const ks = Object.keys(A.cuentas).filter((k) => PORVER[k]().length);
      cont.innerHTML = `<p class="a-sub">${esc(A.falta)}</p><div class="a-falta">` + ks.map((k) => {
        const l = PORVER[k](), n = l.filter(([, ya]) => ya).length, listo = n === l.length;
        return `<button type="button" data-k="${k}"${listo ? ' class="hecho"' : ''}><span>${esc(A.cuentas[k])}</span><b>${listo ? '✓' : `${n} de ${l.length}`}</b></button>`;
      }).join('') + '</div><ul class="a-lineas">' + A.lineas.map((x) => `<li><div><b>${esc(x.t)}</b><small>${esc(x.s)}</small></div>` +
        (x.k ? `<button type="button" data-k="${x.k}">Muéstrame</button>` : '') + '</li>').join('') + '</ul>';
      cont.querySelectorAll('button').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); mostrar(b.dataset.k); }));
    }
    const p = $('#ayudaIsaac'), o = $('#ayudaOtra');
    p.hidden = !(D.escribir && D.escribir.numero); p.textContent = A.preguntar + ' ›';
    o.hidden = !!donde; o.textContent = A.otra;
    ver(ayudaEl, true); ayudaEl.scrollTop = 0; botones();
  }
  function cerrarAyuda() { if (!abierto(ayudaEl)) return; ver(ayudaEl, false); botones(); }
  ayudaBtn.addEventListener('click', (e) => { e.stopPropagation(); if (abierto(ayudaEl)) cerrarAyuda(); else abrirAyuda(); });
  $('#fAyuda').addEventListener('click', (e) => { e.stopPropagation(); if (D.ayuda) abrirAyuda(); });
  $('#cerrarAyuda').addEventListener('click', (e) => { e.stopPropagation(); cerrarAyuda(); });
  ayudaEl.addEventListener('click', (e) => e.stopPropagation());
  $('#ayudaOtra').addEventListener('click', (e) => { e.stopPropagation(); cerrarAyuda(); alejar(); guiar(0); });
  $('#ayudaIsaac').addEventListener('click', (e) => {
    e.stopPropagation();
    window.open(`https://wa.me/${D.escribir.numero}?text=${encodeURIComponent(D.ayuda.mensaje)}`, '_blank', 'noopener');
  });

  // la guía de la primera vez: avanza cuando ELLA lo hace (toca un mes → toca una estrella → la cierra), no leyendo
  function guiar(k) {
    const nueva = !GU || GU.k !== k; GU = { k };
    if (!nueva) return;
    if (k === 2) ver(guiaEl, false);                     // ese paso va escrito dentro de la ficha
    else globoGuia(D.ayuda.guia[k], k === 3 ? 'Listo' : '', k === 3 ? '' : 'Saltar');
    botones();
  }
  function terminarGuia() {
    if (!GU) return;
    GU = null; vi.g = 1; guardarVisto(); ultimoToque = performance.now();
    ver(guiaEl, false); fichaTip.hidden = true;
    if (zoomG >= 0 && !abierto(ficha)) irA(objetivo(zoomG), 600);
    botones();
  }
  function globoGuia(txt, si, no) {
    const poner = () => { $('#guiaTxt').textContent = txt; guiaSi.hidden = !si; guiaSi.textContent = si; guiaNo.hidden = !no; guiaNo.textContent = no; };
    if (abierto(guiaEl)) cambiarCaja(guiaEl, poner); else { guiaEl.classList.remove('vacia', 'otra'); guiaEl.style.height = ''; poner(); ver(guiaEl, true); }
  }
  guiaEl.addEventListener('click', (e) => e.stopPropagation());
  guiaSi.addEventListener('click', (e) => { e.stopPropagation(); if (TP) { const d = TP.d, k = TP.k; quitarTip(); if (d) senalarDia(d); else mostrar(k); } else terminarGuia(); });
  guiaNo.addEventListener('click', (e) => { e.stopPropagation(); if (TP) quitarTip(); else terminarGuia(); });

  // un tip, si lleva un rato quieta en el cielo: solo de lo que NO ha visto, y cada uno una sola vez
  function buscarTip() {
    const T_ = D.ayuda.tips, falta = (k) => PORVER[k]().filter(([, ya]) => !ya).map(([x]) => x), l = [];
    const pags = falta('pagina').reverse().filter((d) => T_[d.f]).map((d) => ({ id: d.f, d, txt: T_[d.f] }));
    if (pags.length) l.push(pags.shift());
    if (falta('apagada').length) l.push({ id: 'apagada', k: 'apagada', txt: T_.apagada });
    if (falta('collage').length) l.push({ id: 'collage', k: 'collage', txt: T_.collage });
    l.push(...pags);
    if (falta('mes').length) l.push({ id: 'mes', k: 'mes', txt: T_.mes });
    l.push(...falta('especial').filter((d) => !d.gu).map((d) => ({ id: d.f, d, txt: T_.especial.replace('{titulo}', d.esp[0].titulo) })));
    return l.find((x) => !vi.t.includes(x.id));
  }
  const enCalma = () => explorando && D.ayuda && vi.g && !GU && !TP && !SE && !(J && J.activo) && !BU && !OR && !PA && !HI && !TR && !document.hidden &&
    ![menuEl, relojEl, ficha, ayudaEl, finalEl, colEl, hojasEl].some(abierto);
  function darTip() {
    const t = buscarTip(); if (!t) return;
    TP = t; vi.t.push(t.id); guardarVisto();
    globoGuia(t.txt, 'Ver ›', '×'); botones();
    t.reloj = setTimeout(quitarTip, 14000);
  }
  function quitarTip() {
    if (!TP) return;
    clearTimeout(TP.reloj); TP = null; ultimoTip = performance.now();
    ver(guiaEl, false); botones();
  }
  for (const ev of ['pointerdown', 'keydown', 'wheel']) addEventListener(ev, (e) => {
    ultimoToque = performance.now();
    if (TP && !guiaEl.contains(e.target)) quitarTip();
  }, { capture: true, passive: true });
  setInterval(() => {
    const t = performance.now();
    if (D && !instante() && t - ultimoToque > 15000 && (!ultimoTip || t - ultimoTip > 45000) && enCalma()) darTip();
  }, 1000);

  // ---------- empezar ----------
  async function empezar(datos) {
    preparar(datos);
    cielo.hidden = false; ver(entrada, false);   // la clave se desvanece encima del cielo (estilo.css)
    medir(); requestAnimationFrame(bucle);
    window.__cielo = { D, dias, grupos, porFecha, acercar, alejar, abrirFicha, jugar, vista: () => ({ ...vista }), juego: () => J,
      estado: () => ({ llenando, explorando, zoomG, visibleHasta, vioFinal }), tunel: () => estadisticas,
      corazon: () => luzCorazon + velo, corPuntos: (n) => corazonPuntos(n), par: () => ({ x: par.x, y: par.y, fuente: par.fuente, n: par.n, mx: par.mx, my: par.my }), musica: () => Musica.estado, musicaSaltar: (s) => Musica.saltar(s),
      hilo: () => HI && { n: HI.n, de: HI.ds.length }, pila: () => PL && { k: PL.k, espera: !!PL.espera, tocable: !!PL.tocable, puestos: PL.puestos, total: PL.total, listo: PL.listo }, reto: () => (BU ? { tipo: 'buscar', k: BU.k, meta: BU.meta.f, hallada: BU.hallada, ayudas: BU.ayudas } : OR ? { tipo: 'ordenar', camino: !!OR.camino, orden: OR.orden.slice() } : PA ? { tipo: 'palabras', t: PA.p && PA.p.t, vistas: PA.vistas.size } : null),
      ayuda: () => ({ guia: GU && GU.k, tip: TP && TP.id, senal: SE && (SE.d ? SE.d.f : SE.g.clave), visto: JSON.parse(JSON.stringify(vi)) }), quieta: (ms) => { ultimoToque = performance.now() - ms; ultimoTip = 0; },     // el arnés, sin esperar 15 s
      reto_: { buscar, ordenar, palabras }, brillo: (d) => [d.mm, d.mk], tour: () => TR && { k: TR.k, n: TR.lista.length }, ficha: (d) => { seleccion = d; llenarFicha(d); }, adentro, golpe: () => { if (!CW) return false; CW.close(); return true; }, reloj: () => RL && RL.h };     // el arnés mira que el corazón y su velo se vayan al salir del juego
    if (q.has('saltar')) {          // solo para probar: el cielo ya lleno (y ?mes=AAAA-MM, ?dia=AAAA-MM-DD)
      document.body.classList.add('sin-anim');   // Chrome sin ventana no avanza las animaciones CSS en la foto
      visibleHasta = dias.length - 1; contar(dias[Math.max(0, dias.findIndex((d) => d.f > hasta) - 1)]);
      tablero.hidden = false; explorar();
      const m = q.get('mes'), gi = grupos.findIndex((g) => g.clave === m);
      if (gi >= 0) { acercar(gi); vista.s = objetivo(gi).s; Object.assign(vista, objetivo(gi)); anim = null; }
      if (q.get('dia') && porFecha.get(q.get('dia'))) abrirFicha(porFecha.get(q.get('dia')));
      if (q.has('collage') && D.collages) { abrirCollage(Number(q.get('collage')) || 0); if (q.has('cuadro')) cuadro(Number(q.get('cuadro'))); }   // foto
      if (q.has('hoja') && D.regalo) { abrirHojas(); hojaN(Number(q.get('hoja')) - 1, true); }   // foto
      const rin = { hilo, historia: recorrido, reloj: abrirReloj, menu: abrirMenu, buscar, ordenar, palabras, ayuda: abrirAyuda, tip: darTip }[q.get('rincon')];   // ?rincon=…: para la foto
      if (rin) rin();
      if (q.has('juego')) {         // ?juego=N: N rondas respondidas (la primera opción) para la foto
        jugar();
        for (let k = 0; k < Number(q.get('juego')); k++) { opciones.firstChild.click(); if (k + 1 < Number(q.get('juego'))) sig.click(); }
      }
      if (q.has('final')) {         // ?final: el juego completo y el final abierto, ya del todo visible (para la foto)
        jugar();
        for (let k = 0; k < D.juego.length; k++) { opciones.firstChild.click(); sig.click(); }
        sig.click();
        document.body.classList.add('sin-anim'); finalEl.querySelectorAll('.linea').forEach((x) => x.classList.add('ve'));
        if (q.get('final')) { mostrarParte('fFin'); finalEl.querySelectorAll('.linea').forEach((x) => x.classList.add('ve')); }  // ?final=abajo: las tarjetas
        if (q.get('carta')) verHoja(Number(q.get('carta')) - 1);       // ?carta=N: la hoja N de su carta, con todos sus globos
        if (q.get('pila')) escena(Number(q.get('pila')) - 1);          // ?pila=1|2: la escena de los nombres o la de los «te amo», ya entera
      }
      return;
    }
    if (DEV && q.has('ya')) { visibleHasta = dias.length - 1; contar(dias[dias.findIndex((d) => d.f > hasta) - 1]); ver(tablero, true); explorar(); return; }
    // clave → el túnel (del más reciente al primero) → la primera estrella + el título → «pero antes de eso…» la estrella cero → se llena
    visibleHasta = -2;
    if (D.tunel) await tunel();
    if (q.has('tunel')) return;                                      // ?tunel=…: solo la foto del túnel
    const sonar = Musica.empezar();                                  // su canción: desde la primera estrella, entrando en 7 s
    visibleHasta = 0; foco = { d: dias[0] };                         // el primer mensaje, ya estrella
    dias[0].tv = performance.now();
    grupos[0].dias.forEach((d) => { d.tv = 1e15; });                  // las de «antes» nacen cuando les toque (no de golpe)
    if (q.has('medir') && estadisticas) {    // ?medir: cómo le fue al teléfono con el túnel (para probarlo en el suyo)
      const e = estadisticas;
      await Promise.race([sonar, espera(2500)]);                    // que Chrome conteste antes de decir si suena
      const m = Musica.estado;
      await decir([['chica', `Túnel: ${fmt(e.pasaron)} de ${fmt(e.globos)} globos · 1 de cada ${e.paso} · cuadro ${e.ms_mediana} ms (p95 ${e.ms_p95}) · cielo: ${par.fuente || 'sin sensor'} (${par.n}) · canción: ${m.sonando ? 'suena' : m.lista ? 'lista, sin sonar' : 'todavía no llega'}${m.falla ? ' (' + m.falla + ')' : ''}`]], true);
    }
    vib(60);                                                         // N · la cuenta llegó a 1: el primer mensaje
    await decir(T().primera, true);
    foco.vuela = performance.now(); callar();
    await espera(reducido ? 0 : 1700);                               // lo que tarda en volar a su sitio
    const cero = grupos[0].dias.find((d) => d.f === '2024-12-14') || grupos[0].dias[0];
    foco = cero ? { d: cero } : null;
    const tc = performance.now();
    grupos[0].dias.forEach((d) => { d.tv = d === cero ? tc : tc + 1600; });   // la otra de «antes», cuando la cero ya llegó
    vib([40, 70, 40]);                                               // N · la primera vez que él la vio
    await decir(T().cero, true);
    if (foco) foco.vuela = performance.now();
    callar();
    await espera(reducido ? 0 : 1700);
    llenar();
  }

  // ?dev&auto&ya: directo a explorar, con todas las animaciones (para probar F, G y H sin esperar el túnel)
  if (DEV && q.has('auto')) { campo.value = '0'; form.requestSubmit(); }
})();
