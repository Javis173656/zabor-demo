// Калькулятор ниш «Ворота», «Навесы», «Сварка»: считает цену и рисует схему (SVG). Заборы — calc.js.
(() => {
  const cfg = JSON.parse(document.getElementById('site-config').textContent);
  const form = document.getElementById('calc');
  const svg = document.getElementById('fence');
  const totalEl = document.getElementById('total');
  const breakEl = document.getElementById('break');
  const mtotal = document.getElementById('mtotal');
  const gates = cfg.niche === 'gates';
  const svarka = cfg.niche === 'svarka';

  const fmt = (n) => new Intl.NumberFormat('ru-RU').format(Math.round(n));
  const ru = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
  const itemById = (id) => cfg.items.find((x) => x.id === id) || cfg.items[0];
  form.addEventListener('submit', (e) => e.preventDefault());

  // ползунок + число (как «Длина забора» в calc.js)
  function size(id, s) {
    const r = document.getElementById(id + 'Range');
    const n = document.getElementById(id);
    const clamp = (v) => Math.max(s.min, Math.min(s.max, Math.round((Number(String(v).replace(',', '.')) || s.min) / s.step) * s.step));
    r.addEventListener('input', () => { n.value = r.value; update(); });
    n.addEventListener('input', () => { if (n.value) { r.value = clamp(n.value); update(); } });
    n.addEventListener('blur', () => { n.value = clamp(n.value); update(); });
    return { get: () => clamp(n.value), set: (v) => { n.value = r.value = clamp(v); } };
  }
  const W = svarka ? null : size('w', cfg.sizes.width);
  const L = gates || svarka ? null : size('l', cfg.sizes.length);
  const Hr = svarka ? size('h', cfg.sizes.hours) : null;

  function read() {
    const it = itemById((form.querySelector('[name=type]:checked') || {}).value);
    const opts = [...form.querySelectorAll('[name=opt]:checked')].map((i) => cfg.options.find((o) => o.id === i.value)).filter(Boolean);
    return { it, opts, w: W ? W.get() : 0, l: L ? L.get() : 0, h: Hr ? Hr.get() : 0 };
  }

  function update() {
    const s = read();
    let total, br;
    if (svarka) {
      total = s.it.price * s.h;
      br = `${s.it.title}, ${ru(s.h)} ч`;
    } else if (gates) {
      total = s.it.price * s.w / (s.it.base || 4);
      br = `${s.it.title}, проём ${ru(s.w)} м`;
    } else {
      const area = s.w * s.l;
      total = s.it.price * area;
      br = `${s.it.title}, ${ru(s.l)} × ${ru(s.w)} м = ${ru(area)} м²`;
    }
    const area = s.w * s.l;
    total += s.opts.reduce((a, o) => a + (o.unit === 'm2' ? o.price * area : o.price), 0);
    total = Math.round(total / 100) * 100;
    if (s.opts.length) br += ` + ${s.opts.map((o) => o.title.replace(/\s*\(.*\)$/, '').toLowerCase()).join(', ')}`;
    totalEl.innerHTML = `от ${fmt(total)} <span class="rub">₽</span>`;
    if (mtotal) mtotal.textContent = `от ${fmt(total)} ₽`;
    breakEl.textContent = br;
    svg.innerHTML = svarka ? drawWeld(s) : gates ? drawGate(s) : drawCanopy(s);
  }

  // ---------- общее для схем ----------
  const G = 252;
  const css = getComputedStyle(svg);
  const v = (name, d) => css.getPropertyValue(name).trim() || d;
  const C = {
    post: v('--f-post', '#2b3035'), ground: v('--f-ground', '#8d8a83'), hatch: v('--f-hatch', '#bdb8ae'),
    dim: v('--f-dim', '#4b5158'), text: v('--f-text', '#1b1f23'), labelBg: v('--f-label-bg', '#eef0ea'),
    picket: v('--f-picket', '#3b4148'), rail: v('--f-rail', '#24282c'), mesh: v('--f-mesh', '#2f6b3f'), rab: v('--f-rab', '#6f777e'),
  };
  const has = (s, re) => s.opts.some((o) => re.test(`${o.id} ${o.title.toLowerCase()}`));
  const kindOf = (it, pairs, d) => { const t = `${it.id} ${it.title}`.toLowerCase(); return (pairs.find(([, re]) => re.test(t)) || [d])[0]; };
  const DEFS = `<defs>
    <pattern id="pn" width="16" height="10" patternUnits="userSpaceOnUse"><rect width="16" height="10" fill="#2f6b3f"/><rect x="2" width="6" height="10" fill="#3d8150"/><rect x="9" width="1.5" height="10" fill="#22502d"/></pattern>
    <pattern id="brick" width="24" height="12" patternUnits="userSpaceOnUse"><rect width="24" height="12" fill="${C.labelBg}"/><path d="M0 0H24M0 6H24M6 0V6M18 6V12" stroke="${C.hatch}" stroke-width="1"/></pattern>
    <pattern id="tile" width="18" height="10" patternUnits="userSpaceOnUse"><rect width="18" height="10" fill="#7a3b2a"/><path d="M0 9Q4.5 3 9 9Q13.5 3 18 9" stroke="#5c2a1e" stroke-width="1.5" fill="none"/></pattern>
  </defs>`;
  function ground() {
    let o = `<line x1="16" y1="${G}" x2="626" y2="${G}" stroke="${C.ground}" stroke-width="2"/>`;
    for (let x = 22; x < 626; x += 14) o += `<line x1="${x}" y1="${G + 2}" x2="${x - 8}" y2="${G + 10}" stroke="${C.hatch}" stroke-width="1"/>`;
    return o;
  }
  function dimH(x0, x1, label) {
    const ly = G + 26, mid = (x0 + x1) / 2;
    return `<g stroke="${C.dim}" stroke-width="1.2"><line x1="${x0}" y1="${ly}" x2="${x1}" y2="${ly}"/><line x1="${x0}" y1="${ly - 6}" x2="${x0}" y2="${ly + 6}"/><line x1="${x1}" y1="${ly - 6}" x2="${x1}" y2="${ly + 6}"/></g>` +
      `<rect x="${mid - 40}" y="${ly - 11}" width="80" height="22" fill="${C.labelBg}"/><text x="${mid}" y="${ly + 5}" text-anchor="middle" font-size="15" font-weight="600" fill="${C.text}">${label}</text>`;
  }
  const note = (x, y, t, anchor = 'middle') => `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="12" fill="${C.dim}">${t}</text>`;
  const post = (x, top) => `<rect x="${x - 5}" y="${top}" width="10" height="${G - top}" fill="${C.post}"/><rect x="${x - 7}" y="${top - 4}" width="14" height="4" rx="1" fill="${C.post}"/>`;

  // ---------- ворота ----------
  function drawGate(s) {
    const kind = kindOf(s.it, [['slide', /otkat|откат/], ['swing', /raspash|распаш/], ['sect', /sekc|секцион|гараж/], ['roll', /rol|рол/]], 'swing');
    const kal = (kind === 'slide' || kind === 'swing') && has(s, /kalit|калит/);
    // ширина кадра 600: проём + консоль откатных (0,4 проёма) слева + калитка справа
    const leftK = kind === 'slide' ? 0.4 : 0;
    const rightPx = kal ? 80 : 0;
    const pw = Math.min(52 * s.w, (560 - rightPx) / (1 + leftK), kind === 'sect' || kind === 'roll' ? 440 : 600);
    const x0 = 20 + leftK * pw + (600 - pw * (1 + leftK) - rightPx) / 2, x1 = x0 + pw;
    const top = G - (kind === 'sect' || kind === 'roll' ? 170 : 150);
    let o = DEFS + ground();
    const auto = has(s, /avtomat|автомат|привод/);
    if (kind === 'sect' || kind === 'roll') {
      // стена гаража с проёмом
      o += `<rect x="${x0 - 60}" y="${top - 40}" width="${pw + 120}" height="${G - top + 40}" fill="url(#brick)" stroke="${C.post}" stroke-width="2"/>`;
      o += `<rect x="${x0}" y="${top}" width="${pw}" height="${G - top}" fill="${C.labelBg}" stroke="${C.post}" stroke-width="3"/>`;
      if (kind === 'sect') {
        const n = 4, h = (G - top) / n;
        for (let i = 0; i < n; i++) {
          o += `<rect x="${x0 + 3}" y="${top + i * h + 2}" width="${pw - 6}" height="${h - 3}" fill="${C.picket}"/>`;
          for (let x = x0 + 10; x < x1 - 10; x += 14) o += `<line x1="${x}" y1="${top + i * h + 6}" x2="${x}" y2="${top + (i + 1) * h - 5}" stroke="${C.rail}" stroke-width="1" opacity=".5"/>`;
        }
        o += `<rect x="${(x0 + x1) / 2 - 14}" y="${G - 26}" width="28" height="5" rx="2" fill="${C.labelBg}"/>`;
        if (auto) o += `<rect x="${(x0 + x1) / 2 - 22}" y="${top - 30}" width="44" height="18" rx="3" fill="${C.post}"/>` + note((x0 + x1) / 2 + 28, top - 17, 'привод', 'start');
      } else {
        o += `<rect x="${x0 - 6}" y="${top - 22}" width="${pw + 12}" height="24" rx="3" fill="${C.post}"/>`;
        for (let y = top + 4; y < G - 2; y += 7) o += `<rect x="${x0 + 3}" y="${y}" width="${pw - 6}" height="5" fill="${C.picket}"/>`;
        if (auto) o += note((x0 + x1) / 2, top - 28, 'электропривод');
      }
    } else {
      // забор по бокам — намёком, ворота в проёме между столбами
      o += `<rect x="20" y="${top + 10}" width="${x0 - 26}" height="${G - top - 16}" fill="url(#pn)" opacity=".35"/>`;
      o += `<rect x="${x1 + 6}" y="${top + 10}" width="${620 - x1 - 6}" height="${G - top - 16}" fill="url(#pn)" opacity=".35"/>`;
      const y = top + 6, h = G - top - 20;
      const leaf = (x, w) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#pn)" stroke="${C.post}" stroke-width="3"/><line x1="${x}" y1="${y + h}" x2="${x + w}" y2="${y}" stroke="${C.post}" stroke-width="2" opacity=".55"/>`;
      if (kind === 'slide') {
        o += leaf(x0 + 6, pw - 12);
        // консоль (противовес) уходит за левый столб, ролики на балке
        const tail = pw * 0.4;
        o += `<rect x="${x0 - tail}" y="${y + h - 14}" width="${tail}" height="10" fill="none" stroke="${C.post}" stroke-width="2" stroke-dasharray="6 4"/>`;
        o += `<rect x="${x0 - tail}" y="${G - 4}" width="${tail}" height="4" fill="${C.post}"/>`;
        [x0 - tail * 0.75, x0 - tail * 0.25].forEach((x) => { o += `<circle cx="${x}" cy="${G - 8}" r="5" fill="${C.post}"/>`; });
        if (auto) o += `<rect x="${x0 - 38}" y="${G - 54}" width="28" height="20" rx="3" fill="${C.post}"/>` + note(x0 - 12, G - 60, 'привод', 'end');
      } else {
        const hw = (pw - 18) / 2;
        o += leaf(x0 + 6, hw) + leaf(x0 + 12 + hw, hw);
        // рычажные приводы на обеих створках
        if (auto) o += `<rect x="${x0 + 14}" y="${y + h * 0.55}" width="40" height="7" rx="3" fill="${C.post}"/><rect x="${x1 - 54}" y="${y + h * 0.55}" width="40" height="7" rx="3" fill="${C.post}"/>` + note((x0 + x1) / 2, top - 8, 'приводы');
      }
      o += post(x0, top) + post(x1, top);
      if (kal) {
        const kx = x1 + 22;
        o += `<rect x="${kx}" y="${y}" width="44" height="${h}" fill="url(#pn)" stroke="${C.post}" stroke-width="3"/><circle cx="${kx + 36}" cy="${y + h / 2}" r="2.5" fill="${C.post}"/>` + post(kx + 52, top);
        o += note(kx + 22, top - 8, 'калитка');
      }
    }
    o += dimH(x0, x1, `${ru(s.w)} м`);
    return o;
  }

  // ---------- навес ----------
  // Объёмная схема (косоугольная проекция): длина — вправо, ширина (вглубь) — вправо-вверх, высота — вверх.
  // Крыша всегда лежит на балках, балки — на стойках: у односкатной задние стойки выше передних.
  function drawCanopy(s) {
    const kind = kindOf(s.it, [['arch', /polikarb|поликарб/], ['gable', /cherep|черепиц/]], 'slope');
    const L = s.l, W = s.w, H = 2.5; // высота передних стоек, м
    const rise = kind === 'slope' ? Math.max(0.5, W * 0.12) : kind === 'arch' ? Math.max(0.6, W * 0.22) : Math.max(0.8, W * 0.3);
    const DX = 0.5, DY = 0.32; // сдвиг на метр глубины
    const k = Math.min(48, 560 / (L + W * DX + 0.8), 205 / (H + rise + W * DY + 0.3));
    const ox = 320 - ((L + W * DX) * k) / 2;
    const P = (x, y, z) => [ox + x * k + y * k * DX, G - z * k - y * k * DY];
    const pt = (q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`;
    const poly = (pts, attrs) => `<polygon points="${pts.map(pt).join(' ')}" ${attrs}/>`;
    const line = (a, b, attrs) => `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" ${attrs}/>`;
    const o0 = 0.3; // свес кровли, м
    const Hb = kind === 'slope' ? H + rise : H; // высота задних стоек
    // высота низа кровли над точкой глубины y (по оси балки)
    const zAt = (y) => (kind === 'slope' ? H + (rise * y) / W : H);
    let o = DEFS + ground();
    // площадка и «след» навеса на земле
    const foot = [P(-o0, -o0, 0), P(L + o0, -o0, 0), P(L + o0, W + o0, 0), P(-o0, W + o0, 0)];
    o += has(s, /ploshch|площад|бетон/) ? poly(foot, `fill="${C.hatch}" stroke="${C.ground}" stroke-width="1"`) : poly(foot, `fill="none" stroke="${C.hatch}" stroke-width="1" stroke-dasharray="5 4"`);
    const n = Math.max(1, Math.round(L / 3));
    const xs = Array.from({ length: n + 1 }, (_, i) => (L * i) / n);
    const postW = Math.max(5, k * 0.12);
    const postAt = (x, y, z, back) => line(P(x, y, 0), P(x, y, z), `stroke="${C.post}" stroke-width="${back ? postW * 0.8 : postW}" opacity="${back ? 0.75 : 1}"`);
    // задние стойки и задняя балка
    xs.forEach((x) => { o += postAt(x, W, Hb, true); });
    o += line(P(-0.1, W, Hb), P(L + 0.1, W, Hb), `stroke="${C.rail}" stroke-width="${postW}" opacity=".85"`);
    // поперечные балки (на них лежит кровля) — видны у торцов
    xs.forEach((x) => { o += line(P(x, 0, H), P(x, W, Hb), `stroke="${C.rail}" stroke-width="${postW * 0.7}" opacity=".8"`); });
    // передняя балка и стойки: под сплошной кровлей рисуем до неё (кровля закрывает их верх), под поликарбонатом — после (видны сквозь)
    let frontFrame = line(P(-0.1, 0, H), P(L + 0.1, 0, H), `stroke="${C.rail}" stroke-width="${postW}"`);
    xs.forEach((x) => { frontFrame += postAt(x, 0, H, false); });
    if (kind !== 'arch') o += frontFrame;
    // кровля
    if (kind === 'slope') {
      // односкатная: скат к фронту, лист профнастила с рёбрами вдоль ската
      const zf = zAt(-o0), zb = zAt(W + o0);
      o += poly([P(-o0, -o0, zf), P(L + o0, -o0, zf), P(L + o0, W + o0, zb), P(-o0, W + o0, zb)], `fill="#2f6b3f" stroke="#22502d" stroke-width="1.5"`);
      for (let x = -o0 + 0.25; x < L + o0; x += 0.25) o += line(P(x, -o0, zf), P(x, W + o0, zb), `stroke="#3d8150" stroke-width="${Math.max(1, k * 0.05)}"`);
      // торец листа (толщина) спереди
      o += poly([P(-o0, -o0, zf), P(L + o0, -o0, zf), P(L + o0, -o0, zf - 0.08), P(-o0, -o0, zf - 0.08)], `fill="#22502d"`);
    } else if (kind === 'arch') {
      // арка поперёк навеса: профиль по ширине, вытянут по длине. Полосами от задней к передней — передние перекрывают задние.
      const N = 16;
      const at = (i) => { const t = i / N; return [-o0 + (W + 2 * o0) * t, H + rise * 4 * t * (1 - t)]; };
      for (let i = N - 1; i >= 0; i--) {
        const [ya, za] = at(i), [yb, zb] = at(i + 1);
        o += poly([P(-o0, ya, za), P(L + o0, ya, za), P(L + o0, yb, zb), P(-o0, yb, zb)], `fill="${i < N / 2 ? '#b4dbe9' : '#8fc3d6'}" fill-opacity=".9" stroke="#8fc3d6" stroke-width=".6"`);
      }
      // дуги каркаса над стойками (видны сквозь поликарбонат) и торцевая дуга
      const arc = (x) => Array.from({ length: N + 1 }, (_, i) => { const [y, z] = at(i); return pt(P(x, y, z)); }).join(' ');
      xs.forEach((x) => { o += `<polyline points="${arc(x)}" fill="none" stroke="${C.rail}" stroke-width="${postW * 0.6}" stroke-opacity=".8"/>`; });
      o += `<polyline points="${arc(-o0)}" fill="none" stroke="${C.rail}" stroke-width="2"/><polyline points="${arc(L + o0)}" fill="none" stroke="${C.rail}" stroke-width="2"/>`;
    } else {
      // двускатная: конёк посередине ширины; видны передний скат и фронтон справа
      const ridge = H + rise, ym = W / 2;
      const zEdge = H - (rise * o0) / ym;
      // задний скат (виден над коньком)
      o += poly([P(-o0, ym, ridge), P(L + o0, ym, ridge), P(L + o0, W + o0, zEdge), P(-o0, W + o0, zEdge)], `fill="#5c2a1e"`);
      // фронтон справа: ферма-треугольник
      const g = [P(L, 0, H), P(L, ym, ridge), P(L, W, H)];
      o += poly(g, `fill="${C.labelBg}" fill-opacity=".6" stroke="${C.rail}" stroke-width="${postW * 0.6}"`);
      o += line(P(L, ym, H), P(L, ym, ridge), `stroke="${C.rail}" stroke-width="${postW * 0.5}"`);
      // передний скат с рядами черепицы
      const front = [P(-o0, -o0, zEdge), P(L + o0, -o0, zEdge), P(L + o0, ym, ridge), P(-o0, ym, ridge)];
      o += poly(front, `fill="#7a3b2a" stroke="#5c2a1e" stroke-width="1.5"`);
      for (let i = 1; i < 6; i++) { const t = i / 6, y = -o0 + (ym + o0) * t, z = zEdge + (ridge - zEdge) * t; o += line(P(-o0, y, z), P(L + o0, y, z), `stroke="#5c2a1e" stroke-width="1.5"`); }
      o += line(P(-o0, ym, ridge), P(L + o0, ym, ridge), `stroke="${C.rail}" stroke-width="3"`);
    }
    if (kind === 'arch') o += frontFrame;
    // водосток — желоб по нижнему переднему краю кровли и труба на углу, отведённая от стойки
    if (has(s, /vodostok|водосток/)) {
      const ze = (kind === 'slope' ? zAt(-o0) : kind === 'gable' ? H - (rise * o0) / (W / 2) : H) - 0.12;
      const gw = Math.max(5, k * 0.16), pw2 = Math.max(4, k * 0.12);
      const GUT = '#b8c0c7', GUT_D = '#6f7880';
      const yG = -o0 - 0.12, xP = L + o0 + 0.05;
      o += line(P(-o0, yG, ze), P(L + o0, yG, ze), `stroke="${GUT_D}" stroke-width="${gw + 2}" stroke-linecap="round"`);
      o += line(P(-o0, yG, ze), P(L + o0, yG, ze), `stroke="${GUT}" stroke-width="${gw}" stroke-linecap="round"`);
      const elbow = P(xP + 0.25, yG, ze - 0.35);
      for (const [c, w] of [[GUT_D, pw2 + 2], [GUT, pw2]]) {
        o += `<polyline points="${pt(P(xP, yG, ze))} ${pt(elbow)} ${pt(P(xP + 0.25, yG, 0.25))} ${pt(P(xP + 0.45, yG, 0.05))}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
      }
    }
    // размеры: длина — внизу, ширина — вдоль правого края следа
    const a = P(0, 0, 0), b = P(L, 0, 0);
    o += dimH(a[0], b[0], `${ru(L)} м`);
    const c1 = P(L + o0 + 0.25, 0, 0), c2 = P(L + o0 + 0.25, W, 0);
    o += line(c1, c2, `stroke="${C.dim}" stroke-width="1.2"`);
    const mid = [(c1[0] + c2[0]) / 2, (c1[1] + c2[1]) / 2];
    o += `<text x="${(mid[0] + 8).toFixed(1)}" y="${(mid[1] + 5).toFixed(1)}" font-size="14" font-weight="600" fill="${C.text}">${ru(W)} м</text>`;
    return o;
  }

  // ---------- сварка ----------
  // Схема в стиле чертежа (как у заборов, ворот и навесов): что варим, где швы, выноски с подписями; внизу — шкала часов.
  const SEAM = '#d9772b';
  const f1 = (n) => n.toFixed(1);
  // сварной шов как на чертеже: ряд полукругов вдоль отрезка
  function seam(x1, y1, x2, y2, side = 1) {
    const len = Math.hypot(x2 - x1, y2 - y1), n = Math.max(2, Math.round(len / 7));
    const ux = (x2 - x1) / len, uy = (y2 - y1) / len, nx = -uy * side, ny = ux * side;
    let d = `M${f1(x1)} ${f1(y1)}`;
    for (let i = 1; i <= n; i++) {
      const t = (len * i) / n, x = x1 + ux * t, y = y1 + uy * t, m = (len * (i - 0.5)) / n;
      d += ` Q${f1(x1 + ux * m + nx * 9)} ${f1(y1 + uy * m + ny * 9)} ${f1(x)} ${f1(y)}`;
    }
    return `<path d="${d}" fill="none" stroke="${SEAM}" stroke-width="2.6" stroke-linejoin="round"/>`;
  }
  // выноска: точка на детали → полка с подписью
  function callout(x, y, tx, ty, text, anchor = 'start') {
    const shelf = anchor === 'start' ? tx + text.length * 6.6 : tx - text.length * 6.6;
    return `<circle cx="${x}" cy="${y}" r="3" fill="${C.dim}"/><polyline points="${x},${y} ${tx},${ty} ${f1(shelf)},${ty}" fill="none" stroke="${C.dim}" stroke-width="1.2"/>` +
      `<text x="${tx + (anchor === 'start' ? 2 : -2)}" y="${ty - 5}" text-anchor="${anchor}" font-size="12" fill="${C.text}">${text}</text>`;
  }
  const bar = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${C.picket}" stroke="${C.post}" stroke-width="1.5"/>`;

  function drawWeld(s) {
    const kind = kindOf(s.it, [['argon', /argon|аргон|алюмин/], ['gate', /vorot|ворот|забор/], ['pipe', /trub|труб|отоплен/], ['shop', /master|мастерск/]], 'joint');
    let o = DEFS;
    if (kind === 'joint') {
      // на выезде: каркас из профтрубы на участке, швы в узлах; генератор — электричество не нужно
      o += ground();
      o += bar(300, 70, 22, G - 70) + bar(548, 70, 22, G - 70) + bar(300, 56, 270, 18);
      o += `<line x1="322" y1="160" x2="548" y2="160" stroke="${C.post}" stroke-width="10"/><line x1="322" y1="160" x2="548" y2="160" stroke="${C.picket}" stroke-width="7"/>`;
      o += seam(322, 74, 322, 92, -1) + seam(548, 74, 548, 92) + seam(322, 154, 322, 166, -1) + seam(548, 154, 548, 166);
      o += `<rect x="70" y="${G - 50}" width="90" height="50" rx="4" fill="none" stroke="${C.post}" stroke-width="2"/><rect x="82" y="${G - 40}" width="30" height="16" fill="none" stroke="${C.dim}" stroke-width="1.2"/><circle cx="138" cy="${G - 30}" r="7" fill="none" stroke="${C.dim}" stroke-width="1.2"/>`;
      o += `<path d="M160 ${G - 14} C220 ${G - 10} 260 ${G - 40} 300 ${G - 60}" fill="none" stroke="${C.dim}" stroke-width="1.5" stroke-dasharray="5 4"/>`;
      o += callout(322, 84, 230, 40, 'шов в узле', 'end') + callout(115, G - 50, 70, G - 82, 'свой генератор');
    } else if (kind === 'argon') {
      // аргон: тонкий металл — алюминиевые листы встык и труба из нержавейки
      o += ground();
      o += `<rect x="70" y="190" width="500" height="10" fill="${C.labelBg}" stroke="${C.post}" stroke-width="1.5"/><line x1="90" y1="200" x2="90" y2="${G}" stroke="${C.post}" stroke-width="6"/><line x1="550" y1="200" x2="550" y2="${G}" stroke="${C.post}" stroke-width="6"/>`;
      o += `<rect x="100" y="176" width="150" height="14" fill="${C.labelBg}" stroke="${C.dim}" stroke-width="1.5"/><rect x="254" y="176" width="150" height="14" fill="${C.labelBg}" stroke="${C.dim}" stroke-width="1.5"/>`;
      o += seam(186, 176, 318, 176, -1);
      // труба из нержавейки на стыке
      o += `<rect x="420" y="146" width="62" height="30" fill="${C.labelBg}" stroke="${C.dim}" stroke-width="1.5"/><rect x="486" y="146" width="62" height="30" fill="${C.labelBg}" stroke="${C.dim}" stroke-width="1.5"/>`;
      o += `<ellipse cx="484" cy="161" rx="6" ry="17" fill="none" stroke="${SEAM}" stroke-width="2.2"/>`;
      o += `<line x1="430" y1="152" x2="476" y2="152" stroke="#fff" stroke-opacity=".5" stroke-width="2"/><line x1="492" y1="152" x2="540" y2="152" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>`;
      o += callout(252, 172, 200, 110, 'алюминий, шов встык', 'end') + callout(484, 144, 520, 100, 'нержавейка');
    } else if (kind === 'gate') {
      // ремонт ворот: столб, створка, петли — приварить петлю, заварить трещину рамы
      o += ground();
      o += bar(130, 40, 26, G - 40);
      const X0 = 186, Y0 = 62, X1 = 548, Y1 = 226;
      o += `<rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}" fill="url(#pn)" opacity=".5"/>`;
      o += `<rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}" fill="none" stroke="${C.post}" stroke-width="10"/>`;
      o += `<line x1="${X0 + 5}" y1="${Y1 - 5}" x2="${X1 - 5}" y2="${Y0 + 5}" stroke="${C.post}" stroke-width="6"/>`;
      [88, 198].forEach((y) => { o += `<rect x="158" y="${y - 15}" width="20" height="30" rx="7" fill="${C.labelBg}" stroke="${C.post}" stroke-width="2"/>`; });
      o += seam(178, 184, 178, 212, -1) + seam(156, 186, 156, 210, 1);
      // трещина на раме и шов поверх
      o += `<path d="M430 ${Y0 - 3} l6 5 l-4 4 l6 4" fill="none" stroke="${C.text}" stroke-width="1.5"/>` + seam(418, Y0 + 5, 454, Y0 + 5, -1);
      o += callout(166, 212, 118, 160, 'приварить петлю', 'end') + callout(440, Y0 - 2, 470, 34, 'трещина в раме');
    } else if (kind === 'pipe') {
      // отопление: труба по стене, отвод к радиатору, стыки
      o += ground();
      o += `<rect x="30" y="80" width="580" height="24" fill="${C.labelBg}" stroke="${C.post}" stroke-width="1.5"/>`;
      [100, 440, 570].forEach((x) => { o += `<rect x="${x}" y="74" width="10" height="36" fill="${C.post}"/>`; });
      o += `<rect x="236" y="104" width="22" height="48" fill="${C.labelBg}" stroke="${C.post}" stroke-width="1.5"/>`;
      o += `<rect x="150" y="150" width="200" height="84" rx="6" fill="none" stroke="${C.post}" stroke-width="2"/>`;
      for (let x = 170; x < 340; x += 20) o += `<line x1="${x}" y1="156" x2="${x}" y2="228" stroke="${C.dim}" stroke-width="1.2"/>`;
      o += `<ellipse cx="330" cy="92" rx="5" ry="13" fill="none" stroke="${SEAM}" stroke-width="2.2"/>` + seam(236, 104, 258, 104, 1);
      o += `<ellipse cx="247" cy="150" rx="12" ry="4" fill="none" stroke="${SEAM}" stroke-width="2.2"/>`;
      o += callout(258, 106, 420, 150, 'врезка отвода') + callout(330, 80, 380, 40, 'стык трубы');
    } else {
      // мастерская: деталь привозите — варим на столе в цеху
      o += ground();
      const T = 150;
      o += `<rect x="90" y="${T}" width="460" height="12" fill="${C.labelBg}" stroke="${C.post}" stroke-width="1.5"/>`;
      o += `<line x1="112" y1="${T + 12}" x2="112" y2="${G}" stroke="${C.post}" stroke-width="7"/><line x1="528" y1="${T + 12}" x2="528" y2="${G}" stroke="${C.post}" stroke-width="7"/><line x1="112" y1="${G - 26}" x2="528" y2="${G - 26}" stroke="${C.post}" stroke-width="4"/>`;
      // тиски
      o += `<rect x="120" y="${T - 22}" width="56" height="22" fill="${C.picket}" stroke="${C.post}" stroke-width="1.5"/><rect x="128" y="${T - 46}" width="12" height="24" fill="${C.picket}"/><rect x="156" y="${T - 46}" width="12" height="24" fill="${C.picket}"/><line x1="176" y1="${T - 11}" x2="196" y2="${T - 11}" stroke="${C.post}" stroke-width="3"/>`;
      // деталь: рама из уголка
      o += bar(230, T - 16, 220, 16) + bar(434, T - 92, 16, 76) + bar(230, T - 92, 16, 76);
      o += seam(246, T - 16, 246, T - 34, 1) + seam(434, T - 16, 434, T - 34, -1);
      o += `<line x1="246" y1="${T - 84}" x2="434" y2="${T - 84}" stroke="${C.dim}" stroke-width="1.2" stroke-dasharray="6 4"/>`;
      o += callout(434, T - 26, 500, 70, 'шов', 'start') + callout(148, T - 46, 110, 70, 'тиски', 'end');
    }
    // шкала часов работы
    const max = cfg.sizes.hours.max, y = G + 26, cw = 44;
    const x0 = 320 - (max * cw) / 2 + 24;
    o += `<text x="${x0 - 12}" y="${y + 4}" text-anchor="end" font-size="14" font-weight="600" fill="${C.text}">≈ ${ru(s.h)} ч</text>`;
    for (let i = 0; i < max; i++) {
      const fill = Math.max(0, Math.min(1, s.h - i));
      o += `<rect x="${x0 + i * cw + 2}" y="${y - 6}" width="${cw - 4}" height="10" fill="none" stroke="${C.dim}" stroke-width="1"/>`;
      if (fill) o += `<rect x="${x0 + i * cw + 2}" y="${y - 6}" width="${f1((cw - 4) * fill)}" height="10" fill="${C.mesh}"/>`;
    }
    return o;
  }

  form.addEventListener('change', (e) => {
    // у ворот при смене типа — типовая ширина проёма этого типа
    if (gates && e.target.name === 'type') W.set(itemById(e.target.value).base || 4);
    update();
  });
  update();
})();
