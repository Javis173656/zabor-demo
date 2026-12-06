// Калькулятор «Профиль»: считает цену и рисует схему забора (SVG) по выбору.
(() => {
  const cfg = JSON.parse(document.getElementById('site-config').textContent);
  const form = document.getElementById('calc');
  const svg = document.getElementById('fence');
  const lenR = document.getElementById('lenRange');
  const lenN = document.getElementById('len');
  const heightsBox = document.getElementById('heights');
  const totalEl = document.getElementById('total');
  const breakEl = document.getElementById('break');
  const mtotal = document.getElementById('mtotal');
  const dem = document.getElementById('dem');
  const demPrice = (cfg.extras.find((e) => e.id === 'demontazh') || {}).price || 0;

  const fmt = (n) => new Intl.NumberFormat('ru-RU').format(Math.round(n));
  const ru = (n) => String(n).replace('.', ',');
  const fenceById = (id) => cfg.fences.find((f) => f.id === id) || cfg.fences[0];

  form.addEventListener('submit', (e) => e.preventDefault());

  function kindOf(f) {
    const s = `${f.id} ${f.title}`.toLowerCase();
    if (/profnastil|профнаст/.test(s)) return 'pn';
    if (/shtak|штакет/.test(s)) return 'shtak';
    if (/3d|3д/.test(s)) return 'mesh';
    if (/rabic|рабиц/.test(s)) return 'rab';
    return 'pick';
  }

  function rebuildHeights(f) {
    const prev = Number((form.querySelector('[name=height]:checked') || {}).value || 1.8);
    let best = f.heights[0];
    for (const h of f.heights) if (Math.abs(h.value - prev) < Math.abs(best.value - prev)) best = h;
    heightsBox.replaceChildren(
      ...f.heights.map((h) => {
        const l = document.createElement('label');
        l.className = 'chip';
        const i = document.createElement('input');
        i.type = 'radio'; i.name = 'height'; i.value = h.value; i.checked = h === best;
        const s = document.createElement('span');
        s.textContent = `${ru(h.value)} м`;
        l.append(i, s);
        return l;
      }),
    );
  }

  function read() {
    const f = fenceById((form.querySelector('[name=type]:checked') || {}).value);
    const hv = Number((form.querySelector('[name=height]:checked') || {}).value);
    const h = f.heights.find((x) => x.value === hv) || f.heights[0];
    const len = Math.max(1, Math.min(2000, Math.round(Number(lenN.value) || 1)));
    const gates = [...form.querySelectorAll('[name=gate]:checked')].map((i) => cfg.gates.find((g) => g.id === i.value)).filter(Boolean);
    return { f, h, len, gates, dem: !!(dem && dem.checked) };
  }

  function update() {
    const s = read();
    const fenceCost = s.len * s.f.pricePerMeter * s.h.factor;
    const gatesCost = s.gates.reduce((a, g) => a + g.priceFrom, 0);
    const demCost = s.dem ? s.len * demPrice : 0;
    const total = fenceCost + gatesCost + demCost;
    totalEl.innerHTML = `от ${fmt(total)} <span class="rub">₽</span>`;
    if (mtotal) mtotal.textContent = `от ${fmt(total)} ₽`;
    let br = `${s.f.title}, ${ru(s.h.value)} м × ${s.len} м`;
    if (s.gates.length) br += ` + ${s.gates.map((g) => g.title.toLowerCase()).join(', ')}`;
    if (s.dem) br += ' + демонтаж';
    breakEl.textContent = br;
    draw(s);
    if (mode === '3d' && viewer) show3d(s);
  }

  // ---------- схема ----------
  const G = 252, X0 = 78, X1 = 618;
  // цвета чертежа берутся из CSS-переменных темы (--f-*), иначе — светлые по умолчанию
  const css = getComputedStyle(svg);
  const v = (name, d) => css.getPropertyValue(name).trim() || d;
  const C = {
    post: v('--f-post', '#2b3035'), ground: v('--f-ground', '#8d8a83'), hatch: v('--f-hatch', '#bdb8ae'),
    dim: v('--f-dim', '#4b5158'), text: v('--f-text', '#1b1f23'), labelBg: v('--f-label-bg', '#eef0ea'),
    picket: v('--f-picket', '#3b4148'), rail: v('--f-rail', '#24282c'), mesh: v('--f-mesh', '#2f6b3f'), rab: v('--f-rab', '#6f777e'),
  };

  function draw(s) {
    const maxH = Math.max(...cfg.fences.flatMap((f) => f.heights.map((h) => h.value)), 2);
    const S = Math.min(88, 190 / maxH);
    const top = G - s.h.value * S;
    const bottom = G - 7;
    const kind = kindOf(s.f);
    const ids = s.gates.map((g) => g.id + ' ' + g.title.toLowerCase());
    const has = (re) => ids.some((x) => re.test(x));

    let xEnd = X1;
    const openings = [];
    if (has(/otkat|откат/)) { openings.push({ t: 'slide', x: xEnd - 150, w: 150, label: 'откатные ворота' }); xEnd -= 150; }
    else if (has(/raspash|распаш/)) { openings.push({ t: 'swing', x: xEnd - 140, w: 140, label: 'распашные ворота' }); xEnd -= 140; }
    if (has(/kalit|калит/)) { openings.push({ t: 'door', x: xEnd - 50, w: 50, label: 'калитка' }); xEnd -= 50; }

    let out = `<defs>
      <pattern id="pn" width="16" height="10" patternUnits="userSpaceOnUse"><rect width="16" height="10" fill="#2f6b3f"/><rect x="2" width="6" height="10" fill="#3d8150"/><rect x="9" width="1.5" height="10" fill="#22502d"/></pattern>
      <pattern id="rab" width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0H13M0 0V13" stroke="${C.rab}" stroke-width="1.3" fill="none"/></pattern>
    </defs>`;

    // земля
    out += `<line x1="16" y1="${G}" x2="626" y2="${G}" stroke="${C.ground}" stroke-width="2"/>`;
    for (let x = 22; x < 626; x += 14) out += `<line x1="${x}" y1="${G + 2}" x2="${x - 8}" y2="${G + 10}" stroke="${C.hatch}" stroke-width="1"/>`;

    // пролёты
    const span = xEnd - X0;
    const n = Math.max(1, Math.round(span / 108));
    const step = span / n;
    for (let i = 0; i < n; i++) out += panel(kind, X0 + i * step + 4, step - 8, top, bottom);
    openings.forEach((o) => { out += gate(o, kind, top, bottom); });

    // столбы
    const posts = [];
    for (let i = 0; i <= n; i++) posts.push(X0 + i * step);
    openings.forEach((o) => posts.push(o.x, o.x + o.w));
    [...new Set(posts.map(Math.round))].forEach((x) => {
      out += `<rect x="${x - 4}" y="${top - 6}" width="8" height="${G - top + 6}" fill="${C.post}"/><rect x="${x - 6}" y="${top - 9}" width="12" height="4" rx="1" fill="${C.post}"/>`;
    });

    // размеры
    out += `<g stroke="${C.dim}" stroke-width="1.2"><line x1="58" y1="${top}" x2="58" y2="${G}"/><line x1="52" y1="${top}" x2="64" y2="${top}"/><line x1="52" y1="${G}" x2="64" y2="${G}"/></g>`;
    out += `<text x="50" y="${(top + G) / 2 + 5}" text-anchor="end" font-size="15" font-weight="600" fill="${C.text}">${ru(s.h.value)} м</text>`;
    const ly = G + 26, mid = (X0 + xEnd) / 2;
    out += `<g stroke="${C.dim}" stroke-width="1.2"><line x1="${X0}" y1="${ly}" x2="${xEnd}" y2="${ly}"/><line x1="${X0}" y1="${ly - 6}" x2="${X0}" y2="${ly + 6}"/><line x1="${xEnd}" y1="${ly - 6}" x2="${xEnd}" y2="${ly + 6}"/></g>`;
    out += `<rect x="${mid - 34}" y="${ly - 11}" width="68" height="22" fill="${C.labelBg}"/><text x="${mid}" y="${ly + 5}" text-anchor="middle" font-size="15" font-weight="600" fill="${C.text}">${s.len} м</text>`;
    openings.forEach((o) => { out += `<text x="${o.x + o.w / 2}" y="${top - 18}" text-anchor="middle" font-size="12" fill="${C.dim}">${o.label}</text>`; });

    svg.innerHTML = out;
  }

  function panel(kind, x, w, top, bottom) {
    const h = bottom - top;
    if (kind === 'pn') return `<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="url(#pn)"/><rect x="${x}" y="${top}" width="${w}" height="3" fill="#22502d"/>`;
    if (kind === 'rab') return `<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="url(#rab)"/><line x1="${x}" y1="${top + 1}" x2="${x + w}" y2="${top + 1}" stroke="${C.rab}" stroke-width="2"/>`;
    if (kind === 'mesh') {
      let o = '';
      for (let i = x + 3; i < x + w; i += 9) o += `<line x1="${i}" y1="${top}" x2="${i}" y2="${bottom}" stroke="${C.mesh}" stroke-width="2"/>`;
      for (let y = top; y <= bottom; y += Math.max(36, h / 4)) o += `<line x1="${x}" y1="${y}" x2="${x + w}" y2="${y}" stroke="${C.mesh}" stroke-width="2"/>`;
      [1 / 3, 2 / 3].forEach((k) => { const y = top + h * k; o += `<rect x="${x}" y="${y - 3}" width="${w}" height="6" fill="none" stroke="${C.mesh}" stroke-width="2"/>`; });
      return o;
    }
    // штакетник / по умолчанию
    const fill = kind === 'shtak' ? '#7a5234' : C.picket;
    const rail = kind === 'shtak' ? '#4a3324' : C.rail;
    let o = `<rect x="${x}" y="${top + h * 0.2}" width="${w}" height="5" fill="${rail}"/><rect x="${x}" y="${top + h * 0.74}" width="${w}" height="5" fill="${rail}"/>`;
    const pw = 10, gap = 6;
    for (let px = x + 3; px + pw <= x + w; px += pw + gap) {
      o += `<path d="M${px} ${bottom}V${top + 6}Q${px + pw / 2} ${top - 3} ${px + pw} ${top + 6}V${bottom}Z" fill="${fill}"/><rect x="${px + 2}" y="${top + 8}" width="2" height="${h - 10}" fill="#fff" opacity=".12"/>`;
    }
    return o;
  }

  function frame(x, y, w, h, kind) {
    const fill = kind === 'pn' ? 'url(#pn)' : 'none';
    let o = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${C.post}" stroke-width="3"/>`;
    if (kind !== 'pn') for (let i = x + 10; i < x + w - 4; i += 12) o += `<line x1="${i}" y1="${y}" x2="${i}" y2="${y + h}" stroke="${kind === 'shtak' ? '#7a5234' : C.picket}" stroke-width="5"/>`;
    return o;
  }

  function gate(o, kind, top, bottom) {
    const y = top + 4, h = bottom - top - 8;
    if (o.t === 'slide') return frame(o.x + 8, y, o.w - 16, h, kind) + `<line x1="${o.x + 8}" y1="${y + h}" x2="${o.x + o.w - 8}" y2="${y}" stroke="${C.post}" stroke-width="2" opacity=".55"/>`;
    if (o.t === 'swing') { const hw = (o.w - 18) / 2; return frame(o.x + 7, y, hw, h, kind) + frame(o.x + 11 + hw, y, hw, h, kind); }
    return frame(o.x + 7, y, o.w - 14, h, kind) + `<circle cx="${o.x + o.w - 15}" cy="${y + h / 2}" r="2.5" fill="${C.post}"/>`;
  }

  // ---------- 3D ----------
  // Просмотрщик грузится только по кнопке «3D»: three.js и модели — assets/3d/ (≈160 КБ + 25–390 КБ на модель).
  const ASSETS = (document.currentScript && document.currentScript.src || '').replace(/calc\.js(\?.*)?$/, '');
  const drawBox = document.getElementById('draw');
  const v3dEl = document.getElementById('v3d');
  const bar = document.getElementById('v3dbar');
  const sw = document.getElementById('swatches');
  const openBtn = document.getElementById('v3dopen');
  const MODEL = { pn: 'fence-profnastil', shtak: 'fence-evroshtaketnik', mesh: 'fence-3d-setka', rab: 'fence-setka-rabica', pick: 'fence-profnastil' };
  let viewer = null, mod = null, mode = '2d', color = '#114232', swModel = '';

  function state3d(s) {
    const ids = s.gates.map((g) => g.id + ' ' + g.title.toLowerCase());
    const has = (re) => ids.some((x) => re.test(x));
    const gates = [];
    if (has(/otkat|откат/)) gates.push('otkatnye');
    else if (has(/raspash|распаш/)) gates.push('raspashnye');
    if (has(/kalit|калит/)) gates.push('kalitka');
    return { model: MODEL[kindOf(s.f)], height: s.h.value, length: s.len, gates, auto: has(/avtomat|автомат|привод/) };
  }

  function swatches(model) {
    if (model === swModel) return;
    swModel = model;
    const list = mod.colorsFor(model);
    if (list.length && !list.some((c) => c[2] === color)) color = list[0][2];
    sw.replaceChildren(...list.map(([ral, name, hex]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'swatch' + (hex === color ? ' is-on' : '');
      b.style.setProperty('--c', hex);
      b.title = `RAL ${ral} · ${name}`;
      b.setAttribute('aria-label', b.title);
      b.addEventListener('click', () => {
        color = hex;
        sw.querySelectorAll('.swatch').forEach((x) => x.classList.toggle('is-on', x === b));
        viewer.setColor(hex);
      });
      return b;
    }));
    sw.hidden = !list.length;
  }

  function show3d(s) {
    const st = state3d(s);
    swatches(st.model);
    viewer.setColor(color);
    openBtn.hidden = !st.gates.length;
    viewer.resetOpen();
    openBtn.dataset.label = st.gates.length === 1 && st.gates[0] === 'kalitka' ? 'Открыть калитку' : 'Открыть ворота';
    openBtn.textContent = openBtn.dataset.label;
    viewer.set(st).catch(() => { v3dEl.querySelector('.v3d__msg').textContent = 'Не удалось загрузить 3D. Проверьте интернет.'; });
  }

  async function setMode(m) {
    mode = m;
    drawBox.querySelectorAll('.view__btn').forEach((b) => b.classList.toggle('is-on', b.dataset.view === m));
    svg.style.display = m === '3d' ? 'none' : '';
    v3dEl.hidden = bar.hidden = m !== '3d';
    if (m !== '3d') return;
    try {
      if (!mod) mod = await import(ASSETS + '3d/viewer3d.js');
      if (!viewer) {
        // фон 3D: переменная темы --v3d-bg, иначе фон чертежа
        const cs = getComputedStyle(drawBox);
        const bg = cs.getPropertyValue('--v3d-bg').trim() || cs.backgroundColor || '#eef0ea';
        viewer = mod.mount(v3dEl, { modelsUrl: ASSETS + '3d', background: bg });
        v3dEl.viewer = viewer;
      }
      show3d(read());
    } catch (e) {
      v3dEl.querySelector('.v3d__msg').textContent = 'На этом устройстве 3D не работает — смотрите схему.';
      setTimeout(() => setMode('2d'), 2500);
    }
  }
  drawBox.addEventListener('click', (e) => {
    const b = e.target.closest('.view__btn');
    if (b && b.dataset.view !== mode) setMode(b.dataset.view);
  });
  openBtn.addEventListener('click', () => {
    const open = viewer.toggleOpen();
    openBtn.textContent = open ? 'Закрыть' : openBtn.dataset.label;
  });

  // ---------- события ----------
  form.addEventListener('change', (e) => {
    if (e.target.name === 'type') rebuildHeights(fenceById(e.target.value));
    update();
  });
  lenR.addEventListener('input', () => { lenN.value = lenR.value; update(); });
  lenN.addEventListener('input', () => { if (lenN.value) { lenR.value = Math.min(200, Number(lenN.value)); update(); } });
  lenN.addEventListener('blur', () => { lenN.value = read().len; update(); });

  update();
})();
