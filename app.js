'use strict';
// ---------- numbers ----------
const PLANS = [12000, 25000, 50000];
const RATE = 1000;        // toman per point
const PCT = 0.05;         // network commission
const MONTHS = 11;
let plan = 12000;

const FA = '۰۱۲۳۴۵۶۷۸۹';
const fa = s => String(s).replace(/\d/g, d => FA[d]);
const num = n => fa(Math.round(n).toLocaleString('en-US').replace(/,/g, '٬'));
function words(n) { // toman in words, e.g. ۴۲۲ میلیون و ۱۰۰ هزار
  n = Math.round(n);
  if (n === 0) return '۰';
  const b = Math.floor(n / 1e9), m = Math.floor((n % 1e9) / 1e6), k = Math.round((n % 1e6) / 1e3);
  const p = [];
  if (b) p.push(num(b) + ' میلیارد');
  if (m) p.push(num(m) + ' میلیون');
  if (k && !b) p.push(num(k) + ' هزار');
  return p.join(' و ');
}
function short(n) { // for chart labels: number + unit on two lines
  if (n >= 1e9) return `<b>${fa((n / 1e9).toFixed(2).replace(/\.?0+$/, '')).replace('.', '٫')}</b><small>میلیارد</small>`;
  if (n >= 1e6) return `<b>${n < 1e7 ? fa((n / 1e6).toFixed(2).replace(/\.?0+$/, '')).replace('.', '٫') : num(n / 1e6)}</b><small>میلیون</small>`;
  return `<b>${num(n / 1e3)}</b><small>هزار</small>`;
}

// ---------- network simulation ----------
// Each member: joins in month j, buys the full plan that month, half every month after.
// From month j+1 each member brings 1 new member a month until they have 5.
const nodes = [{ id: 0, parent: -1, depth: 0, month: 1, kids: [] }];
for (let t = 2; t <= MONTHS; t++) {
  const before = nodes.length;
  for (let i = 0; i < before; i++) {
    const p = nodes[i];
    if (p.month < t && p.kids.length < 5) {
      const c = { id: nodes.length, parent: i, depth: p.depth + 1, month: t, kids: [] };
      p.kids.push(c.id); nodes.push(c);
    }
  }
}
const NEW = [0, 1], ALL = [0, 1]; // ALL[m] = everyone incl. you at end of month m
for (let m = 2; m <= MONTHS; m++) { NEW[m] = nodes.filter(n => n.month === m).length; ALL[m] = ALL[m - 1] + NEW[m]; }
console.assert(ALL[MONTHS] === 944 && NEW[11] === 464 && ALL[10] === 480, 'network counts', NEW, ALL);

function stat(m, P) {
  const fresh = m >= 2 ? NEW[m] : 0, old = m >= 2 ? ALL[m - 1] - 1 : 0; // network excludes you
  const sales = fresh * P + old * P / 2;
  return { fresh, old, net: ALL[m] - 1, sales, com: sales * PCT * RATE };
}
const totalCom = P => { let s = 0; for (let m = 2; m <= MONTHS; m++) s += stat(m, P).com; return s; };
console.assert(totalCom(12000) === 855e6 && totalCom(50000) === 3562.5e6, 'totals');

// ---------- radial layout (angles by final subtree size) ----------
const size = new Array(nodes.length).fill(1);
for (let i = nodes.length - 1; i > 0; i--) size[nodes[i].parent] += size[i];
(function place(i, a0, a1) {
  const n = nodes[i], r = n.depth === 0 ? 0 : 120 + (n.depth - 1) * 44;
  const a = (a0 + a1) / 2; n.x = r * Math.cos(a); n.y = r * Math.sin(a); n.r = r;
  let s = a0; const tot = n.kids.reduce((q, k) => q + size[k], 0);
  for (const k of n.kids) { const w = (a1 - a0) * size[k] / tot; place(k, s, s + w); s += w; }
})(0, -Math.PI / 2 - Math.PI, Math.PI / 2 + 0);
nodes.forEach(n => { n.order = 0; });
for (let m = 2; m <= MONTHS; m++) { let k = 0; nodes.filter(n => n.month === m).sort((a, b) => Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x)).forEach(n => n.order = k++); }

const MCOL = ['#1C2333', '#1C2333', '#2F6BDB', '#2C8BD6', '#1E9A63', '#5AA33A', '#A7A22A', '#D9971C', '#E07A22', '#D8433B', '#B8326E', '#7B3FB0'];

// ---------- timeline ----------
const LINES = []; SCRIPT.forEach(([key, ls], si) => ls.forEach(text => LINES.push({ key, si, text })));
(function times() {
  if (TIMES && TIMES.length === LINES.length) { LINES.forEach((l, i) => l.t = TIMES[i]); return; }
  let t = 0.4; LINES.forEach((l, i) => { if (i && LINES[i - 1].si !== l.si) t += 0.8; l.t = t; t += Math.max(1.8, l.text.length / 11 + 0.45); });
})();
const SCN = SCRIPT.map(([key], si) => ({ key, t: LINES.find(l => l.si === si).t }));
let TOTAL = DURATION || (LINES[LINES.length - 1].t + 6);
SCN.forEach((s, i) => s.end = i + 1 < SCN.length ? SCN[i + 1].t : TOTAL);

// ---------- dom ----------
const $ = s => document.querySelector(s);
const stage = $('#stage'), frame = $('#frame'), audio = $('#voice');
function fit() {
  const s = Math.min(innerWidth / 1080, innerHeight / 1920);
  stage.style.transform = `scale(${s})`; frame.style.width = 1080 * s + 'px'; frame.style.height = 1920 * s + 'px';
}
addEventListener('resize', fit); fit();

function chips(box) {
  box.innerHTML = PLANS.map(P => `<button class="chip" role="radio" data-p="${P}">${num(P)}<small>امتیاز</small></button>`).join('');
  box.addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) setPlan(+b.dataset.p); });
}
chips($('#plans')); chips($('#startPlans'));
function setPlan(P) {
  plan = P;
  document.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-checked', +c.dataset.p === P));
  $('#rFull').textContent = `مثلاً ${num(P)} امتیاز`;
  $('#rHalf').textContent = `یعنی ${num(P / 2)} امتیاز`;
  if (curKey) { renderMonth(curMonth, true); renderEnd(); }
}

const monthsNav = $('#months');
monthsNav.innerHTML = '<button data-s="0">شروع</button>' + Array.from({ length: MONTHS }, (_, i) => `<button data-s="${i + 2}">${fa(i + 1)}</button>`).join('') + '<button data-s="13">جمع</button>';
monthsNav.addEventListener('click', e => { const b = e.target.closest('button'); if (b) seek(SCN[+b.dataset.s].t + 0.01); });

$('#legendBar').style.background = `linear-gradient(to left, ${MCOL.slice(2).join(',')})`;

// ---------- scenes ----------
let curKey = null, curMonth = 0, monthStart = 0, curLine = -1;
const sceneEl = key => key === 'intro' ? $('#sc-intro') : key === 'rules' ? $('#sc-rules') : key === 'end' ? $('#sc-end') : $('#sc-net');

function enter(si) {
  const key = SCN[si].key;
  if (key !== curKey) {
    document.querySelectorAll('.scene').forEach(s => s.classList.remove('on'));
    sceneEl(key).classList.add('on');
    curKey = key;
  }
  const navS = si === 1 ? 0 : si;
  monthsNav.querySelectorAll('button').forEach(b => { const s = +b.dataset.s; b.classList.toggle('cur', s === navS); b.classList.toggle('done', s < navS); });
  if (key[0] === 'm') { curMonth = +key.slice(1); monthStart = clock; renderMonth(curMonth); }
  else curMonth = key === 'end' ? MONTHS : 0;
  if (key === 'intro') { $('#sc-intro').className = 'scene on'; $('#introNum').textContent = '۱'; }
  if (key === 'rules') document.querySelectorAll('.rule').forEach(r => r.classList.remove('on'));
  if (key === 'end') renderEnd(true);
}

const TAG = { 1: 'فقط خودت', 2: 'اولین نفرت', 6: '۵ نفرِ خودت کامل شد', 7: 'از اینجا فقط شبکه کار می‌کنه', 10: 'ببین چقدر شد!', 11: 'هر ۵ نفرت هم ۵ نفر شدن' };
const tw = {};
function tween(id, to, fmt) {
  const el = document.getElementById(id), from = tw[id] ? tw[id].v : 0, t0 = performance.now();
  tw[id] = { v: from, to };
  (function step(now) {
    const k = Math.min(1, (now - t0) / 1100), e = 1 - Math.pow(1 - k, 3), v = from + (to - from) * e;
    tw[id].v = v; el.textContent = fmt(v);
    if (k < 1 && tw[id].to === to) requestAnimationFrame(step);
  })(t0);
}
function renderMonth(m, quick) {
  $('#mNum').textContent = fa(m); $('#mTag').textContent = TAG[m] || '';
  const s = stat(m, plan);
  tween('sNew', m === 1 ? 0 : s.fresh, num); tween('sAll', s.net, num); tween('sSales', s.sales, num); tween('sCom', s.com, num);
  const c = $('#sCom'); c.style.fontSize = (num(s.com).length > 11 ? 36 : num(s.com).length > 9 ? 42 : 48) + 'px';
  const P = plan, d = $('#detail');
  let h = `<div class="head">حسابِ ماه ${fa(m)} — طرح ${num(P)} امتیاز</div>`;
  const row = (a, b, cls = '', i = 0) => `<div class="row ${cls}" style="animation-delay:${(quick ? 0 : 0.25 + i * 0.35)}s"><span>${a}</span><b>${b}</b></div>`;
  if (m === 1) {
    h += row('<span class="dot" style="background:#1C2333"></span>خرید خودت (ماه اولت، کامل)', `${num(P)} امتیاز`, '', 0);
    h += row('فروش شبکه‌ت (هنوز کسی نیست)', '۰', 'sum', 1);
    h += row('پورسانت تو', '۰ تومان', 'com', 2);
  } else {
    h += row(`<span class="dot" style="background:${MCOL[m]}"></span>${num(s.fresh)} نفر تازه × ${num(P)} امتیاز (خرید کامل)`, `${num(s.fresh * P)} امتیاز`, '', 0);
    if (s.old) h += row(`<span class="dot" style="background:#9AA6B8"></span>${num(s.old)} نفر قبلی × ${num(P / 2)} امتیاز (نصف)`, `${num(s.old * P / 2)} امتیاز`, '', 1);
    h += row('فروش کل شبکه‌ت', `${num(s.sales)} امتیاز`, 'sum', 2);
    h += row(`پورسانت تو: ۵٪ × ${num(s.sales)} × ۱٬۰۰۰ تومان`, `${words(s.com)} تومان`, 'com', 3);
  }
  d.innerHTML = h;
}

function renderEnd(animate) {
  const vals = []; for (let m = 2; m <= MONTHS; m++) vals.push(stat(m, plan).com);
  const max = Math.max(...vals);
  $('#chart').innerHTML = vals.map((v, i) => `<div class="col"><div class="v">${short(v)}</div><div class="b" data-h="${(v / max * 92).toFixed(1)}"></div><div class="m">ماه ${fa(i + 2)}</div></div>`).join('');
  const go = () => document.querySelectorAll('#chart .col').forEach((c, i) => setTimeout(() => { c.querySelector('.b').style.height = c.querySelector('.b').dataset.h + '%'; c.querySelector('.v').style.opacity = 1; }, animate ? 150 + i * 160 : 0));
  animate ? setTimeout(go, 50) : go();
  const col = P => P === plan ? ' class="sel"' : '';
  $('#totals').innerHTML =
    `<tr><th></th>${PLANS.map(P => `<th${col(P)}>طرح ${num(P)}</th>`).join('')}</tr>` +
    `<tr><td>کل پورسانتِ ۱۱ ماه</td>${PLANS.map(P => `<td${col(P)}>${words(totalCom(P))} تومان</td>`).join('')}</tr>` +
    `<tr><td>پورسانتِ ماه ۱۱ به‌تنهایی</td>${PLANS.map(P => `<td${col(P)}>${words(stat(11, P).com)} تومان</td>`).join('')}</tr>` +
    `<tr><td>خرید خودت در ۱۱ ماه</td>${PLANS.map(P => `<td${col(P)}>${num(P + 10 * P / 2)} امتیاز</td>`).join('')}</tr>`;
}

// per-frame scene details that depend on time inside the scene
function sceneTick(si, local, dur) {
  const key = SCN[si].key;
  if (key === 'intro') {
    const el = $('#sc-intro'), li = LINES.filter(l => l.si === si);
    if (clock >= li[2].t) el.classList.add('q2');
    if (clock >= li[3].t && !el.classList.contains('q3')) {
      el.classList.add('q3'); const t0 = performance.now();
      (function up(now) { const k = Math.min(1, (now - t0) / 1600); $('#introNum').textContent = fa(Math.round(1 + 942 * k * k * k)); if (k < 1) requestAnimationFrame(up); })(t0);
    }
  }
  if (key === 'rules') document.querySelectorAll('.rule').forEach(r => { if (local / dur >= +r.dataset.at) r.classList.add('on'); });
}

// ---------- canvas ----------
const cv = $('#net'), ctx = cv.getContext('2d');
let cam = 3, camT = 3;
function appearAt(n) { // seconds after the month scene starts
  if (n.month < curMonth) return -99;
  const cnt = NEW[n.month], span = Math.min(3.2, 0.7 + cnt * 0.012);
  return 0.5 + span * (n.order / Math.max(1, cnt));
}
function draw() {
  const W = 1000, C = W / 2;
  ctx.clearRect(0, 0, W, W);
  if (curKey === null || curKey[0] !== 'm') return;
  const local = clock - monthStart;
  const vis = nodes.filter(n => n.month < curMonth || (n.month === curMonth && local >= appearAt(n)));
  let maxR = 0; vis.forEach(n => { if (n.r > maxR) maxR = n.r; });
  camT = Math.min(3.2, 440 / (maxR + 60));
  cam += (camT - cam) * 0.06;
  const count = vis.length, dotR = Math.max(4.2, Math.min(18, 150 / Math.sqrt(count + 1)));
  const X = n => C + n.x * cam, Y = n => C + n.y * cam;
  // edges
  ctx.lineWidth = count > 200 ? 1.2 : 2.5; ctx.strokeStyle = 'rgba(28,35,51,.28)';
  ctx.beginPath();
  for (const n of vis) if (n.parent >= 0) {
    const p = nodes[n.parent], k = n.month === curMonth ? Math.min(1, (local - appearAt(n)) / 0.35) : 1;
    ctx.moveTo(X(p), Y(p)); ctx.lineTo(X(p) + (X(n) - X(p)) * k, Y(p) + (Y(n) - Y(p)) * k);
  }
  ctx.stroke();
  // dots
  for (const n of vis) {
    if (n.depth === 0) continue;
    const age = n.month === curMonth ? local - appearAt(n) : 9;
    const k = Math.min(1, age / 0.4), pop = k < 1 ? 1.5 * Math.sin(k * Math.PI / 2) - 0.5 * k * k + 0 : 1;
    const r = dotR * Math.max(0.01, pop);
    if (age < 1.6) { ctx.fillStyle = MCOL[n.month] + '33'; ctx.beginPath(); ctx.arc(X(n), Y(n), r * (1.6 + age), 0, 7); ctx.fill(); }
    ctx.fillStyle = MCOL[n.month]; ctx.beginPath(); ctx.arc(X(n), Y(n), r, 0, 7); ctx.fill();
  }
  // you
  const R = Math.max(22, Math.min(46, dotR * 2.4));
  ctx.fillStyle = '#D8433B'; ctx.beginPath(); ctx.arc(C, C, R, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = `900 ${Math.round(R * 0.8)}px V`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = 'rtl';
  ctx.fillText('تو', C, C + 2);
  // purchase labels while the network is small
  if (count <= 8) {
    ctx.font = '700 22px V';
    for (const n of vis) {
      const full = n.month === curMonth, txt = `${full ? 'کامل' : 'نصف'} ${num(full ? plan : plan / 2)}`;
      const x = X(n), y = Y(n) + (n.depth === 0 ? R + 30 : dotR + 26), w = ctx.measureText(txt).width + 26;
      ctx.fillStyle = full ? '#D9971C' : '#2F6BDB';
      ctx.beginPath(); ctx.roundRect(x - w / 2, y - 17, w, 34, 17); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(txt, x, y + 1);
    }
  }
}

// ---------- clock ----------
let clock = 0, playing = false, lastNow = 0, useAudio = false, started = false;
audio.addEventListener('loadedmetadata', () => { useAudio = isFinite(audio.duration) && audio.duration > 5; if (useAudio && !DURATION) { TOTAL = audio.duration; SCN[SCN.length - 1].end = TOTAL; } });
audio.addEventListener('error', () => { useAudio = false; });
audio.addEventListener('ended', () => { playing = false; ui(); });

function play() { playing = true; lastNow = performance.now(); if (useAudio) { audio.currentTime = clock; audio.play().catch(() => { useAudio = false; }); } ui(); }
function pause() { playing = false; if (useAudio) audio.pause(); ui(); }
function seek(t) {
  clock = Math.max(0, Math.min(TOTAL - 0.05, t)); if (useAudio) audio.currentTime = clock;
  curScene = -1; curLine = -1; if (!playing) play();
}
function ui() { $('#pp').innerHTML = playing ? '❚❚' : '▶'; }
$('#pp').onclick = () => (playing ? pause() : (clock >= TOTAL - 0.1 ? seek(0) : play()));
$('#replay').onclick = () => seek(0);
$('#bar').onclick = e => { const r = e.currentTarget.getBoundingClientRect(); seek((1 - (e.clientX - r.left) / r.width) * TOTAL); };
$('#go').onclick = () => { $('#start').classList.add('gone'); started = true; seek(0); };
document.addEventListener('keydown', e => { if (e.code === 'Space' && started) { e.preventDefault(); $('#pp').click(); } });

let curScene = -1;
function frameLoop(now) {
  if (playing) {
    if (useAudio && !audio.paused) clock = audio.currentTime;
    else clock += (now - lastNow) / 1000;
    if (clock >= TOTAL) { clock = TOTAL; pause(); }
  }
  lastNow = now;
  if (started) {
    let si = SCN.length - 1; while (si > 0 && clock < SCN[si].t) si--;
    if (si !== curScene) { curScene = si; enter(si); }
    sceneTick(si, clock - SCN[si].t, SCN[si].end - SCN[si].t);
    let li = -1; for (let i = 0; i < LINES.length; i++) if (LINES[i].t <= clock) li = i;
    if (li !== curLine) { curLine = li; $('#sub span').textContent = li >= 0 && clock < (LINES[li + 1] ? LINES[li + 1].t : TOTAL) ? LINES[li].text : ''; }
    $('#bar i').style.width = (clock / TOTAL * 100) + '%';
    $('#bar').style.direction = 'rtl';
  }
  draw();
  requestAnimationFrame(frameLoop);
}
setPlan(12000); ui(); requestAnimationFrame(frameLoop);
