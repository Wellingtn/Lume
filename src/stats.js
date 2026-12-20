// Página "Leitura": tempo total, tempo por página, metas e números por livro.
import { icon } from './icons.js';
import { today } from './reader/tracker.js';

const DONE = 0.985;
const DAY = 86400000;

/* ---------- formatos ---------- */
export function fmtDuration(sec) {
  sec = Math.round(sec || 0);
  if (sec < 60) return `${sec} s`;
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}
export function fmtPerPage(sec) {
  if (!isFinite(sec) || sec <= 0) return '—';
  sec = Math.round(sec);
  if (sec < 60) return `${sec} s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s ? `${m} min ${s} s` : `${m} min`;
}
const fmtNum = (n, d = 0) => Number(n || 0).toLocaleString('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const dayDate = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const shortDate = (key) => dayDate(key).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '');
const weekday = (key) => dayDate(key).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
const lastDays = (n) => {
  const out = [];
  const t = dayDate(today());
  for (let i = n - 1; i >= 0; i--) out.push(today(new Date(t.getTime() - i * DAY)));
  return out;
};

/* ---------- contas ---------- */
export function bookGoalStatus(book) {
  const g = book.goal;
  if (!g?.until) return null;
  const now = dayDate(today());
  const end = dayDate(g.until);
  const start = dayDate(g.set || today());
  const p = book.progress || 0;
  const daysLeft = Math.round((end - now) / DAY) + 1; // conta hoje
  const total = Math.max(1, Math.round((end - start) / DAY) + 1);
  const elapsed = Math.min(total, Math.max(0, Math.round((now - start) / DAY)));
  const expected = (g.from || 0) + (1 - (g.from || 0)) * (elapsed / total);
  const done = p >= DONE;
  const perDay = daysLeft > 0 ? (1 - p) / daysLeft : 1 - p;
  let state = 'ok';
  if (done) state = 'done';
  else if (daysLeft <= 0) state = 'late';
  else if (p + 0.005 < expected) state = 'behind';
  const label = { done: 'Meta cumprida', ok: 'No ritmo', behind: 'Atrasado', late: 'Prazo passou' }[state];
  return { until: g.until, daysLeft, perDay, state, label };
}

export function summarize(stats, books) {
  const days = stats?.days || {};
  const goals = stats?.goals || { dailyMinutes: 20, yearBooks: 12 };
  const keys = Object.keys(days).sort();
  let totalSec = 0;
  let totalPages = 0;
  const perBook = {};
  for (const k of keys) {
    const d = days[k];
    totalSec += d.sec || 0;
    totalPages += d.pages || 0;
    for (const [id, b] of Object.entries(d.books || {})) {
      const pb = (perBook[id] ||= { sec: 0, pages: 0, days: 0 });
      pb.sec += b.sec || 0;
      pb.pages += b.pages || 0;
      if ((b.sec || 0) >= 60 || (b.pages || 0) > 0) pb.days++;
    }
  }
  const goalSec = goals.dailyMinutes * 60;
  const met = (k) => (days[k]?.sec || 0) >= goalSec;
  const t = today();
  // Sequência: dias seguidos com a meta cumprida (hoje ainda pode entrar).
  let streak = 0;
  let cursor = dayDate(t);
  if (!met(t)) cursor = new Date(cursor.getTime() - DAY);
  while (met(today(cursor))) {
    streak++;
    cursor = new Date(cursor.getTime() - DAY);
  }
  let best = 0;
  let run = 0;
  let prev = null;
  for (const k of keys) {
    if (!met(k)) {
      run = 0;
      prev = k;
      continue;
    }
    const contiguous = prev && Math.round((dayDate(k) - dayDate(prev)) / DAY) === 1 && met(prev);
    run = contiguous ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  best = Math.max(best, streak);

  const last30 = lastDays(30);
  const sec30 = last30.reduce((a, k) => a + (days[k]?.sec || 0), 0);
  const pages30 = last30.reduce((a, k) => a + (days[k]?.pages || 0), 0);
  const readingDays = keys.filter((k) => (days[k].sec || 0) >= 60).length;
  const year = new Date().getFullYear();
  const finishedThisYear = books.filter((b) => b.finishedAt && new Date(b.finishedAt).getFullYear() === year);

  return {
    goals,
    totalSec,
    totalPages,
    secPerPage: totalPages ? totalSec / totalPages : NaN,
    todaySec: days[t]?.sec || 0,
    todayPages: days[t]?.pages || 0,
    streak,
    best,
    avgDaySec: sec30 / 30,
    avgDayPages: pages30 / 30,
    readingDays,
    year,
    finishedThisYear,
    finishedAll: books.filter((b) => b.finishedAt || (b.progress || 0) >= DONE).length,
    chart: lastDays(14).map((k) => ({ key: k, sec: days[k]?.sec || 0, pages: days[k]?.pages || 0 })),
    perBook,
  };
}

/* ---------- página ---------- */
const h = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

function ring(fraction) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, fraction));
  const wrap = h('div', 'ring');
  wrap.innerHTML = `<svg viewBox="0 0 80 80" width="80" height="80" aria-hidden="true">
    <circle cx="40" cy="40" r="${r}" class="ring-track"/>
    <circle cx="40" cy="40" r="${r}" class="ring-fill" stroke-dasharray="${(c * f).toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 40 40)"/>
  </svg>`;
  if (f >= 1) wrap.insertAdjacentHTML('beforeend', `<span class="ring-check">${icon('done', 22)}</span>`);
  return wrap;
}

function barChart(data, goalSec) {
  const W = 560;
  const H = 150;
  const top = 12;
  const bottom = 22;
  const n = data.length;
  const gap = 8;
  const bw = (W - gap * (n - 1)) / n;
  const max = Math.max(goalSec * 1.15, ...data.map((d) => d.sec), 60);
  const y = (v) => top + (H - top - bottom) * (1 - v / max);
  const base = H - bottom;
  const fig = h('figure', 'chart');
  const bars = data
    .map((d, i) => {
      const x = i * (bw + gap);
      const hgt = Math.max(0, base - y(d.sec));
      const r = Math.min(4, bw / 2, hgt);
      const path = hgt > 0
        ? `<path class="bar${d.key === today() ? ' today' : ''}" d="M${x} ${base}V${base - hgt + r}q0 -${r} ${r} -${r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${base}z"/>`
        : '';
      const lbl = i % 2 === (n - 1) % 2 ? `<text class="x-label" x="${x + bw / 2}" y="${H - 6}">${weekday(d.key)}</text>` : '';
      return `${path}<rect class="hit" data-i="${i}" x="${x - gap / 2}" y="0" width="${bw + gap}" height="${base}"/>${lbl}`;
    })
    .join('');
  const gy = y(goalSec);
  fig.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Minutos lidos por dia nos últimos 14 dias">
      <line class="base" x1="0" x2="${W}" y1="${base}" y2="${base}"/>
      <line class="goal-line" x1="0" x2="${W}" y1="${gy}" y2="${gy}"/>
      ${bars}
    </svg>
    <span class="goal-tag" style="top:${(gy / H) * 100}%">Meta ${goalSec / 60} min</span>
    <div class="tip" hidden></div>`;
  const tip = fig.querySelector('.tip');
  fig.querySelectorAll('.hit').forEach((r) => {
    r.addEventListener('pointerenter', () => {
      const d = data[Number(r.dataset.i)];
      tip.textContent = `${shortDate(d.key)}: ${fmtDuration(d.sec)} · ${fmtNum(d.pages)} pág.`;
      tip.hidden = false;
      const fr = fig.getBoundingClientRect();
      const rr = r.getBoundingClientRect();
      tip.style.left = Math.min(fr.width - 10, Math.max(10, rr.left - fr.left + rr.width / 2)) + 'px';
      fig.querySelectorAll('.hit').forEach((o) => o.classList.toggle('on', o === r));
    });
  });
  fig.addEventListener('pointerleave', () => {
    tip.hidden = true;
    fig.querySelectorAll('.hit.on').forEach((o) => o.classList.remove('on'));
  });
  // Os mesmos números em tabela, para leitor de tela.
  const table = h('table', 'sr-only');
  table.innerHTML = `<caption>Leitura por dia</caption><tr><th>Dia</th><th>Tempo</th><th>Páginas</th></tr>${data
    .map((d) => `<tr><td>${shortDate(d.key)}</td><td>${fmtDuration(d.sec)}</td><td>${d.pages}</td></tr>`)
    .join('')}`;
  fig.append(table);
  return fig;
}

// Referência (não é pesquisa): leitor adulto comum, ~250 palavras/min e ~300 palavras por página,
// lendo meia hora por dia.
export const TYPICAL = { min: 30, pages: 25 };

function scatterChart(stats) {
  const days = Object.entries(stats?.days || {})
    .filter(([, d]) => (d.sec || 0) >= 60 && (d.pages || 0) > 0)
    .map(([key, d]) => ({ key, min: d.sec / 60, pages: d.pages }));
  const fig = h('figure', 'chart scatter');
  if (!days.length) {
    fig.append(h('p', 'stats-empty', 'Leia por alguns minutos virando páginas: cada dia vira um ponto aqui.'));
    return fig;
  }
  const you = {
    min: days.reduce((a, d) => a + d.min, 0) / days.length,
    pages: days.reduce((a, d) => a + d.pages, 0) / days.length,
  };
  const W = 560, H = 260, L = 36, B = 30, T = 12, R = 12;
  const nice = (v) => { const steps = [10, 20, 30, 50, 60, 90, 120, 180, 240, 300, 400, 600]; return steps.find((x) => x >= v) || Math.ceil(v / 100) * 100; };
  const xMax = nice(Math.max(TYPICAL.min * 1.4, you.min * 1.2, ...days.map((d) => d.min)));
  const yMax = nice(Math.max(TYPICAL.pages * 1.4, you.pages * 1.2, ...days.map((d) => d.pages)));
  const x = (v) => L + (W - L - R) * (v / xMax);
  const y = (v) => T + (H - T - B) * (1 - v / yMax);
  const ticks = (max) => [0, max / 2, max];
  const grid = ticks(xMax).map((v) => `<line class="grid" x1="${x(v)}" x2="${x(v)}" y1="${T}" y2="${H - B}"/><text class="x-label" x="${x(v)}" y="${H - B + 16}">${fmtNum(v)}</text>`).join('')
    + ticks(yMax).map((v) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="y-label" x="${L - 6}" y="${y(v) + 4}">${fmtNum(v)}</text>`).join('');
  // Linha do ritmo típico (min por página constante), passando pela origem.
  const slope = TYPICAL.pages / TYPICAL.min;
  const lx = Math.min(xMax, yMax / slope);
  const dots = days.map((d, i) => `<circle class="dot" data-i="${i}" cx="${x(d.min)}" cy="${y(d.pages)}" r="4"/>`).join('');
  // "Você" acima do ponto, "Leitor típico" abaixo: não se cruzam quando os pontos estão perto.
  const labelPos = (px, py, text, cls, below) => {
    const right = px < W - 140;
    return `<text class="pt-label ${cls}" x="${right ? px + 12 : px - 12}" y="${below ? py + 20 : py - 10}" text-anchor="${right ? 'start' : 'end'}">${text}</text>`;
  };
  fig.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Minutos e páginas por dia de leitura, com a sua média e a de um leitor típico">
      ${grid}
      <line class="typical-line" x1="${x(0)}" y1="${y(0)}" x2="${x(lx)}" y2="${y(lx * slope)}"/>
      ${dots}
      <rect class="typical-pt" x="${x(TYPICAL.min) - 6}" y="${y(TYPICAL.pages) - 6}" width="12" height="12" transform="rotate(45 ${x(TYPICAL.min)} ${y(TYPICAL.pages)})" data-k="typical"/>
      <circle class="you-pt" cx="${x(you.min)}" cy="${y(you.pages)}" r="8" data-k="you"/>
      ${labelPos(x(you.min), y(you.pages), 'Você', 'you')}
      ${labelPos(x(TYPICAL.min), y(TYPICAL.pages), 'Leitor típico', 'typical', true)}
      <text class="axis-title" x="${W - R}" y="${H - 2}" text-anchor="end">minutos no dia</text>
      <text class="axis-title" x="${L}" y="${T - 2}" text-anchor="start">páginas</text>
    </svg>
    <div class="tip" hidden></div>
    <figcaption>Cada ponto pequeno é um dia. Quanto mais para cima e à esquerda, menos tempo por página. Leitor típico é uma referência (cerca de 250 palavras por minuto, ${fmtPerPage((TYPICAL.min * 60) / TYPICAL.pages)} por página), não uma pesquisa.</figcaption>`;
  const tip = fig.querySelector('.tip');
  const show = (el, text) => {
    tip.textContent = text;
    tip.hidden = false;
    const fr = fig.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    tip.style.left = Math.min(fr.width - 10, Math.max(10, r.left - fr.left + r.width / 2)) + 'px';
    tip.style.top = r.top - fr.top - 8 + 'px';
  };
  fig.querySelectorAll('.dot').forEach((c) => c.addEventListener('pointerenter', () => {
    const d = days[Number(c.dataset.i)];
    show(c, `${shortDate(d.key)}: ${fmtDuration(d.min * 60)}, ${fmtNum(d.pages)} pág. (${fmtPerPage((d.min * 60) / d.pages)} por página)`);
  }));
  fig.querySelector('.you-pt').addEventListener('pointerenter', (e) => show(e.target, `Você, em média: ${fmtDuration(you.min * 60)} e ${fmtNum(you.pages, 1)} páginas por dia de leitura (${fmtPerPage((you.min * 60) / you.pages)} por página)`));
  fig.querySelector('.typical-pt').addEventListener('pointerenter', (e) => show(e.target, `Leitor típico: ${TYPICAL.min} min e ${TYPICAL.pages} páginas por dia (referência)`));
  fig.querySelector('svg').addEventListener('pointerleave', () => (tip.hidden = true));
  const table = h('table', 'sr-only');
  table.innerHTML = `<caption>Minutos e páginas por dia de leitura</caption><tr><th>Dia</th><th>Minutos</th><th>Páginas</th></tr>${days
    .map((d) => `<tr><td>${shortDate(d.key)}</td><td>${fmtNum(d.min)}</td><td>${d.pages}</td></tr>`)
    .join('')}<tr><td>Sua média</td><td>${fmtNum(you.min, 1)}</td><td>${fmtNum(you.pages, 1)}</td></tr><tr><td>Leitor típico (referência)</td><td>${TYPICAL.min}</td><td>${TYPICAL.pages}</td></tr>`;
  fig.append(table);
  return fig;
}

/**
 * @param {HTMLElement} root
 * @param {{ stats, books, onEditGoals, onBookGoal, onOpen }} o
 */
export function renderStats(root, { stats, books, onEditGoals, onBookGoal, onOpen }) {
  const s = summarize(stats, books);
  root.replaceChildren();

  // Destaque: tempo total e tempo por página.
  const hero = h('div', 'stats-hero');
  const big = (label, value, note) => {
    const b = h('div', 'hero-stat');
    b.append(h('span', 'hero-label', label), h('span', 'hero-value', value), h('span', 'hero-note', note));
    return b;
  };
  hero.append(
    big('Tempo total de leitura', fmtDuration(s.totalSec), `${fmtNum(s.readingDays)} ${s.readingDays === 1 ? 'dia' : 'dias'} de leitura`),
    big('Tempo médio por página', fmtPerPage(s.secPerPage), s.totalPages ? `${fmtNum(s.totalPages)} páginas lidas` : 'Vire algumas páginas para medir')
  );
  root.append(hero);

  // Metas.
  const goals = h('section', 'stats-goals');
  goals.setAttribute('aria-label', 'Metas');
  const todayBox = h('div', 'goal');
  const frac = s.todaySec / (s.goals.dailyMinutes * 60);
  todayBox.append(ring(frac));
  const tb = h('div', 'goal-text');
  tb.append(h('span', 'goal-title', 'Hoje'), h('span', 'goal-main', `${Math.floor(s.todaySec / 60)} de ${s.goals.dailyMinutes} min`), h('span', 'goal-sub', `${fmtNum(s.todayPages)} ${s.todayPages === 1 ? 'página' : 'páginas'}`));
  todayBox.append(tb);

  const streakBox = h('div', 'goal');
  streakBox.append(h('span', 'goal-icon', null));
  streakBox.lastChild.innerHTML = icon('flame', 26);
  const sb = h('div', 'goal-text');
  sb.append(h('span', 'goal-title', 'Sequência'), h('span', 'goal-main', `${s.streak} ${s.streak === 1 ? 'dia' : 'dias'}`), h('span', 'goal-sub', `Recorde: ${s.best} ${s.best === 1 ? 'dia' : 'dias'}`));
  streakBox.append(sb);

  const yearBox = h('div', 'goal');
  yearBox.append(ring(s.finishedThisYear.length / s.goals.yearBooks));
  const yb = h('div', 'goal-text');
  yb.append(h('span', 'goal-title', `Livros em ${s.year}`), h('span', 'goal-main', `${s.finishedThisYear.length} de ${s.goals.yearBooks}`), h('span', 'goal-sub', `${s.finishedAll} lidos no total`));
  yearBox.append(yb);

  const edit = h('button', 'tb-btn link', 'Ajustar metas');
  edit.addEventListener('click', onEditGoals);
  goals.append(todayBox, streakBox, yearBox, edit);
  root.append(goals);

  // Últimos 14 dias + médias.
  const week = h('section', 'stats-sec');
  week.append(h('h2', null, 'Últimos 14 dias'));
  const row = h('div', 'stats-row');
  row.append(barChart(s.chart, s.goals.dailyMinutes * 60));
  const avgs = h('dl', 'avgs');
  const pair = (k, v) => {
    const d = h('div');
    d.append(h('dt', null, k), h('dd', null, v));
    avgs.append(d);
  };
  pair('Média diária', fmtDuration(s.avgDaySec));
  pair('Páginas por dia', fmtNum(s.avgDayPages, 1));
  pair('Dias de leitura', fmtNum(s.readingDays));
  avgs.append(h('p', 'avgs-note', 'Médias dos últimos 30 dias.'));
  row.append(avgs);
  week.append(row);
  root.append(week);

  // Ritmo: minutos × páginas.
  const pace = h('section', 'stats-sec');
  pace.append(h('h2', null, 'Seu ritmo'));
  pace.append(scatterChart(stats));
  root.append(pace);

  // Por livro.
  const list = h('section', 'stats-sec');
  list.append(h('h2', null, 'Por livro'));
  const rows = books
    .map((b) => ({ b, st: s.perBook[b.id] || { sec: 0, pages: 0, days: 0 }, goal: bookGoalStatus(b) }))
    .filter((r) => r.st.sec > 0 || r.st.pages > 0 || r.goal)
    .sort((a, b) => b.st.sec - a.st.sec);
  if (!rows.length) {
    list.append(h('p', 'stats-empty', 'Abra um livro e leia um pouco: o tempo e as páginas aparecem aqui.'));
  } else {
    const wrap = h('div', 'table-wrap');
    const t = h('table', 'book-table');
    t.innerHTML = `<thead><tr><th scope="col">Livro</th><th scope="col" class="num">Tempo</th><th scope="col" class="num">Média por dia</th><th scope="col" class="num">Páginas por dia</th><th scope="col" class="num">Tempo por página</th><th scope="col">Meta</th></tr></thead>`;
    const tbody = h('tbody');
    for (const { b, st, goal } of rows) {
      const tr = h('tr');
      const name = h('td', 'bt-name');
      const open = h('button', 'bt-open');
      open.append(h('span', 'bt-title', b.title), h('span', 'bt-pct', `${Math.round((b.progress || 0) * 100)}% lido`));
      open.addEventListener('click', () => onOpen(b));
      name.append(open);
      const days = Math.max(1, st.days);
      tr.append(
        name,
        h('td', 'num', fmtDuration(st.sec)),
        h('td', 'num', st.sec ? fmtDuration(st.sec / days) : '—'),
        h('td', 'num', st.pages ? fmtNum(st.pages / days, 1) : '—'),
        h('td', 'num', fmtPerPage(st.pages ? st.sec / st.pages : NaN))
      );
      const g = h('td', 'bt-goal');
      const gb = h('button', 'tb-btn link');
      if (goal) {
        gb.textContent = `Até ${shortDate(goal.until)}`;
        const tag = h('span', `goal-state ${goal.state}`, goal.label);
        g.append(gb, tag);
        if (goal.state === 'ok' || goal.state === 'behind') g.append(h('span', 'goal-need', `${fmtNum(goal.perDay * 100, 1)}% por dia`));
      } else {
        gb.textContent = 'Definir meta';
        g.append(gb);
      }
      gb.addEventListener('click', () => onBookGoal(b));
      tr.append(g);
      tbody.append(tr);
    }
    t.append(tbody);
    wrap.append(t);
    list.append(wrap);
  }
  root.append(list);
}
