import {
  loadSavedCatalog,
  writeCatalog,
  loadProgress,
  loadRun,
  writeProgress,
  writeRun,
} from './storage.js';
import {
  fetchCatalog,
  questionImage,
  useIllustrationFallback,
} from './catalog-data.js';
import {
  stateNames,
  id,
  isState,
  topic,
  MODULES,
  extraTopics,
  belongs,
  metaTopic,
} from '../../data/topics.js';
import { germanyDates, europeanUnionDates } from '../../data/history-dates.js';
import { createRapidQuiz } from './rapid-quiz.js';
import { registerServiceWorker } from './pwa.js';

let S = loadProgress();
const save = () => writeProgress(S);
const saveRun = () => writeRun(run);
let DB = loadSavedCatalog(),
  page = 'home',
  run = loadRun(S.state),
  filter = 'all',
  term = '',
  numberQuery = '',
  catalogPage = 0;
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  );
const openRapidQuiz = createRapidQuiz(
  document.getElementById('rapid-quiz'),
  esc,
);
const date = () => new Date().toLocaleDateString('sv-SE');
const dayKey = () => date() + '_' + S.state;
const all = () =>
  DB ? [...DB.general, ...(DB.states?.[S.state]?.questions || [])] : [];
const studyLanguages = {
  both: 'Німецька + українська',
  de: 'Тільки німецька',
  uk: 'Тільки українська',
};
const studyLanguage = () =>
  Object.hasOwn(studyLanguages, S.studyLanguage)
    ? S.studyLanguage
    : S.translation
      ? 'both'
      : 'de';

function studyText(item, translationClass = 'translation') {
  const language = studyLanguage();
  const preferred = language === 'uk' ? 'uk' : 'de';
  const primary = item[preferred]
    ? preferred
    : preferred === 'uk'
      ? 'de'
      : 'uk';
  const first = `<span lang="${primary}">${esc(item[primary])}</span>`;
  if (language !== 'both' || primary !== 'de' || !item.uk) return first;
  return (
    first + `<span lang="uk" class="${translationClass}">${esc(item.uk)}</span>`
  );
}

function explanation(question) {
  const answer = question.options[question.correct];
  return studyText({
    de: question.exp_de || answer.de,
    uk: question.exp_uk || answer.uk,
  });
}

function studyLanguagePicker() {
  return `<label class="study-language">Мова навчання
    <select data-study-language>${Object.entries(studyLanguages)
      .map(
        ([value, title]) =>
          `<option value="${value}" ${value === studyLanguage() ? 'selected' : ''}>${title}</option>`,
      )
      .join('')}
    </select>
  </label>`;
}

function bindStudyLanguage(section, onChange) {
  section.querySelector('[data-study-language]').onchange = (event) => {
    S.studyLanguage = event.target.value;
    S.translation = S.studyLanguage === 'both';
    save();
    onChange?.();
  };
}
const questionNumber = (q) => Number(id(q).split('-').pop());
const label = (q) =>
  '#' + questionNumber(q) + (isState(q) ? ' · ' + stateNames[S.state] : '');
const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);
const answersToday = () => S.sessions[dayKey()]?.length || 0;
const subset = (key) => all().filter((q) => belongs(q, key));
function eta(n) {
  let m = n * 2;
  return m < 60
    ? `≈ ${m} хв`
    : `≈ ${Math.floor(m / 60)} год ${m % 60 ? (m % 60) + ' хв' : ''}`;
}
function planDates() {
  let begin = new Date((S.studyStart || date()) + 'T12:00:00'),
    elapsed = Math.max(
      0,
      Math.floor((new Date(date() + 'T12:00:00') - begin) / 86400000),
    ),
    per = Math.max(5, Math.round((S.studyMinutes || 30) / 2)),
    n = Math.ceil(310 / per),
    finish = new Date(begin.getTime() + (n - 1) * 86400000).toLocaleDateString(
      'uk-UA',
    );
  return { per, n, finish, elapsed };
}
function saveCheckpoint() {
  if (run?.mode === 'topic') {
    S.topicCheckpoint ??= {};
    S.topicCheckpoint[run.scope] = { ...run };
    save();
  }
}

function show(p) {
  page = p;
  document
    .querySelectorAll('main section')
    .forEach((e) => e.classList.toggle('hide', e.id !== p));
  document
    .querySelectorAll('.nav button')
    .forEach((e) => e.classList.toggle('active', e.dataset.page === p));
  render();
  scrollTo({ top: 0, behavior: 'smooth' });
}
document
  .querySelectorAll('.nav button')
  .forEach((e) => (e.onclick = () => show(e.dataset.page)));
const btn = (text, act, cls = '') =>
  `<button class="btn ${cls}" data-act="${act}">${text}</button>`;
function bind() {
  document
    .querySelectorAll('[data-act]')
    .forEach((e) => (e.onclick = () => actions(e.dataset.act, e)));
}
function render() {
  document.getElementById('db-status').textContent = DB
    ? '✓ ' +
      (DB.general?.length || 0) +
      ' + ' +
      Object.values(DB.states || {}).reduce((n, s) => n + s.questions.length, 0)
    : '⚠ Дані не завантажено';
  if (page === 'home') home();
  if (page === 'quiz') {
    quiz();
    bindCustom();
  }
  if (page === 'modules') modulesPage();
  if (page === 'catalog') catalog();
  if (page === 'settings') settings();
  bind();
}
function home() {
  let items = all(),
    done = items.filter((q) => S.mastered[id(q)]).length,
    correct = S.history.filter((x) => x.ok).length,
    total = S.history.length,
    today = Math.min(20, answersToday());
  document.getElementById('home').innerHTML =
    `<div class="hero"><div class="eyebrow">Твоя підготовка до іспиту 🇩🇪</div><h1>20 питань на день.<br>Впевненість на іспиті.</h1><p class="sub">310 питань для ${esc(stateNames[S.state])}. Вчи німецьку, отримуй переклад українською та закріплюй знання щодня.</p>${btn('Продовжити сьогодні →', 'daily')}${!DB ? '<p class="tiny">Завантаження каталогу питань…</p>' : ''}</div><div class="grid"><div class="stat"><strong>${done}<small class="tiny"> / ${items.length || 310}</small></strong><span>Засвоєно</span></div><div class="stat"><strong>${pct(correct, total)}%</strong><span>Точність</span></div><div class="stat"><strong>${today}<small class="tiny"> / 20</small></strong><span>Сьогодні</span></div></div><div class="card"><div class="row"><div><h3>Щоденна ціль</h3><div class="muted">${today === 20 ? 'Мету на сьогодні виконано 🎉' : 'Ще ' + (20 - today) + ' питань до цілі'}</div></div><b>${today}/20</b></div><div class="bar"><div class="fill" style="width:${today * 5}%"></div></div></div><h2>Режими навчання</h2><div class="actions">${btn('📅 20 на день', 'daily')}${btn('🧠 Нові питання', 'new', 'secondary')}${btn('↻ Мої помилки', 'mistakes', 'secondary')}${btn('📝 Іспит · 33', 'exam', 'secondary')}${btn('📚 Усі 310 по порядку', 'all', 'secondary')}${btn('◫ Модулі та план', 'modules', 'secondary')}</div>${btn('Швидке повторення німецькою · 1–4', 'rapid', 'full')}<div class="card"><div class="row"><div><h3>🗓️ Навчання за планом</h3><p class="muted">${planDates().per} питань на день · ${planDates().n} днів · завершення ≈ ${planDates().finish}</p></div>${btn('Відкрити →', 'modules', 'secondary')}</div></div><div class="card"><h3>Як працює додаток</h3><p class="muted">Питання та переклади беруться з відкритої навчальної бази. Відповіді, серії занять, історія та каталог кешуються у сховищі браузера (localStorage). Реєстрація не потрібна.</p><div class="tiny">Джерело каталогу: BAMF (07.05.2025). Навчальні переклади й відповіді: відкритий проєкт GitHub; перевіряй актуальні питання перед іспитом.</div></div>`;
}

function renderHistoryDates(section) {
  const timelines = [
    ['germany-dates', germanyDates],
    ['eu-dates', europeanUnionDates],
  ];
  for (const [listId, entries] of timelines) {
    section.querySelector('#' + listId).innerHTML = entries
      .map(
        ([date, de, uk]) =>
          `<li><strong>${esc(date)}</strong><div>${studyText({ de, uk })}</div></li>`,
      )
      .join('');
  }
}

function modulesPage() {
  let p = planDates(),
    i = all(),
    completed = i.filter((q) => S.mastered[id(q)]).length;
  const el = document.getElementById('modules');
  el.innerHTML = `<div class="eyebrow">Навчання за підручником</div><h1>Модулі та навчальний план</h1>
<div class="card">
  <h3>Повторення питань</h3>
  <p class="muted">Пройди весь каталог по порядку або вибери тему нижче.</p>
  ${studyLanguagePicker()}
  ${btn('Усі 310 по порядку', 'all', 'secondary full')}
</div>
<div class="card history-dates" role="region" aria-labelledby="history-dates-title">
  <h2 id="history-dates-title">Історичні дати</h2>
  <details>
    <summary>Історія Німеччини</summary>
    <ol id="germany-dates" class="timeline"></ol>
  </details>
  <details>
    <summary>Історія Європейського Союзу</summary>
    <ol id="eu-dates" class="timeline"></ol>
  </details>
</div>
<p class="sub">Три модулі за змістом твоєї книжки. Тематичний розподіл питань — навчальний, орієнтовний, не офіційні підрозділи BAMF.</p>
<div class="card"><div class="row"><h3>📆 Твій темп</h3><b>${S.studyMinutes || 30} хв/день</b></div><input type="range" id="study-minutes" min="10" max="90" step="10" value="${S.studyMinutes || 30}" style="width:100%;accent-color:var(--accent)"><p class="muted">≈ ${p.per} питань на день · ${p.n} днів для 310 питань · орієнтовно до <b>${p.finish}</b></p><p class="tiny">Розрахунок за 2 хв/питання, старт ${esc(S.studyStart || date())}; це оцінка, а не таймер іспиту. Прогрес: ${completed}/310 засвоєно.</p><button class="filter" data-act="resetplan">Почати відлік від сьогодні</button></div>
<div class="module-grid">${MODULES.map((m) => {
    let qs = subset(m.id),
      done = qs.filter((q) => S.mastered[id(q)]).length;
    return `<div class="card module-card"><div class="row"><div><span class="eyebrow">${m.icon} ${m.id === 'regional' ? 'Додаток' : 'Модуль ' + (MODULES.indexOf(m) + 1)}</span><h3>${esc(m.title)}</h3><div class="muted">${esc(m.uk)} · ${qs.length} питань · ${eta(qs.length)}</div></div><b>${done}/${qs.length}</b></div><div class="bar"><div class="fill" style="width:${pct(done, qs.length)}%"></div></div><p class="muted">${esc(m.desc)}</p><button class="btn secondary full" data-scope="${m.id}">▶ Пройти модуль</button><div class="subtopics">${m.topics
      .map((t) => {
        let n = subset(t[0]).length,
          c = subset(t[0]).filter((q) => S.mastered[id(q)]).length;
        return `<button class="topic-btn" data-scope="${t[0]}"><span><b>${esc(t[1])}</b><small>${esc(t[2])}</small></span><span class="tag">${c}/${n}</span></button>`;
      })
      .join('')}</div></div>`;
  }).join('')}</div>
<div class="card"><h3>✡️ Окрема тема: єврейське життя та Ізраїль</h3><p class="muted">Питання, пов’язані з єврейським життям, антисемітизмом та Ізраїлем. Фільтр за ключовими словами, не гарантовано рівно 10 питань.</p><div class="row"><span class="tag">${subset('jewish').length} знайдено</span><button class="btn secondary" data-scope="jewish">▶ Вивчити</button></div></div>`;
  el.querySelector('#study-minutes').oninput = (e) => {
    S.studyMinutes = +e.target.value;
    S.studyStart ??= date();
    save();
    render();
  };
  renderHistoryDates(el);
  bindStudyLanguage(el, () => renderHistoryDates(el));
  el.querySelectorAll('[data-scope]').forEach(
    (b) => (b.onclick = () => start('topic', b.dataset.scope)),
  );
}

function seededShuffle(a, seed) {
  let x = seed >>> 0;
  let rnd = () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 4294967296;
  };
  return a.slice().sort(() => rnd() - 0.5);
}
function hash(s) {
  let n = 2166136261;
  for (let c of s) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  return n >>> 0;
}
function dailyQuestions() {
  let k = dayKey(),
    q = all(),
    ordered = seededShuffle(q, hash(k));
  if (!S.dailyIds[k] || S.dailyIds[k].length !== 20) {
    let unlearned = ordered.filter((x) => !S.mastered[id(x)]);
    let rest = ordered.filter((x) => S.mastered[id(x)]);
    S.dailyIds[k] = [...unlearned, ...rest].slice(0, 20).map(id);
    save();
  }
  return S.dailyIds[k].map((n) => q.find((x) => id(x) === n)).filter(Boolean);
}
function buildCustom() {
  const el = document.getElementById('custom-builder');
  if (!el) return;
  const c = S.customConfig || {};
  let q = all().filter((x) => c.scope === 'all' || belongs(x, c.scope));
  if (c.status === 'new') q = q.filter((x) => !S.mastered[id(x)]);
  if (c.status === 'mistakes') q = q.filter((x) => S.mistakes[id(x)] > 0);
  if (c.status === 'mastered') q = q.filter((x) => S.mastered[id(x)]);
  let size =
    c.count === 'all' ? q.length : Math.min(q.length, Number(c.count) || 20);
  document.getElementById('custom-count-preview').textContent =
    `Доступно: ${q.length} питань · вибрано: ${size} · ${eta(size)}`;
}
function customBuilder() {
  const c = S.customConfig || {};
  let scopes = [
    ['all', 'Усі 310 питань'],
    ...MODULES.map((m) => [m.id, m.title]),
    ...MODULES.flatMap((m) => m.topics.map((t) => [t[0], t[1]])),
    ...extraTopics.map((t) => [t[0], t[1]]),
  ];
  const option = (value, title, selected) =>
    `<option value="${esc(value)}" ${String(value) === String(selected) ? 'selected' : ''}>${esc(title)}</option>`;
  return `<div class="card" id="custom-builder"><h3>🎛️ Створи свій квіз</h3><p class="muted">Обери тему, кількість, порядок і тип запитань. Налаштування зберігаються автоматично.</p><div class="custom-form"><label>Тема / модуль<select id="custom-scope">${scopes.map(([a, b]) => option(a, b, c.scope || 'all')).join('')}</select></label><label>Кількість<select id="custom-count">${[5, 10, 15, 20, 25, 30, 33, 40, 50, 75, 100, 'all'].map((n) => option(n, n === 'all' ? 'Усі доступні' : n + ' питань', c.count ?? 20)).join('')}</select></label><label>Які питання<select id="custom-status">${[
    ['all', 'Усі'],
    ['new', 'Ще не вивчені'],
    ['mistakes', 'Помилки'],
    ['mastered', 'Вивчені'],
  ]
    .map(([a, b]) => option(a, b, c.status || 'all'))
    .join('')}</select></label><label>Порядок<select id="custom-order">${[
    ['random', 'Випадковий'],
    ['sequence', 'За номером'],
    ['reverse', 'Зворотний'],
  ]
    .map(([a, b]) => option(a, b, c.order || 'random'))
    .join(
      '',
    )}</select></label></div><p class="muted" id="custom-count-preview"></p>${btn('▶ Почати мій квіз', 'custom', 'full')}${S.customCheckpoint?.[S.state] && !S.customCheckpoint[S.state].finished ? `<div style="margin-top:10px">${btn('↪ Продовжити свій квіз', 'continuecustom', 'full secondary')}</div>` : ''}</div>`;
}
function bindCustom() {
  let root = document.getElementById('custom-builder');
  if (!root) return;
  for (let key of ['scope', 'count', 'status', 'order']) {
    let node = root.querySelector('#custom-' + key);
    node.onchange = (e) => {
      S.customConfig ??= {};
      S.customConfig[key] = e.target.value;
      save();
      buildCustom();
    };
  }
  buildCustom();
}
function start(mode, scope = null) {
  if (mode === 'all' && run?.mode === 'all' && !run.finished) {
    show('quiz');
    return;
  }
  if (
    mode === 'topic' &&
    run?.mode === 'topic' &&
    run.scope === scope &&
    !run.finished
  ) {
    show('quiz');
    return;
  }
  if (!DB) {
    alert(
      'Спочатку потрібно завантажити питання. Перевір інтернет та натисни «Оновити каталог» у налаштуваннях.',
    );
    return;
  }
  let pool = all(),
    list = [];
  if (mode === 'daily') {
    list = dailyQuestions();
    let completed = new Set((S.sessions[dayKey()] || []).map((x) => x.id));
    list = list.filter((x) => !completed.has(id(x)));
    if (!list.length) {
      alert(
        'Ти вже пройшов(-ла) всі 20 питань сьогодні! Можеш обрати інший режим.',
      );
      return;
    }
  } else if (mode === 'new') {
    list = seededShuffle(
      pool.filter((x) => !S.mastered[id(x)]),
      Date.now(),
    ).slice(0, 20);
  } else if (mode === 'mistakes') {
    list = seededShuffle(
      pool.filter((x) => S.mistakes[id(x)] > 0),
      Date.now(),
    ).slice(0, 20);
  } else if (mode === 'all') {
    let cp = S.allCheckpoint?.[S.state];
    if (
      cp &&
      !cp.finished &&
      Array.isArray(cp.ids) &&
      cp.ids.length === pool.length
    ) {
      run = { ...cp, mode: 'all', state: S.state };
      saveRun();
      show('quiz');
      return;
    }
    list = pool.slice();
  } else if (mode === 'topic') {
    let cp = S.topicCheckpoint?.[scope];
    if (
      cp &&
      !cp.finished &&
      Array.isArray(cp.ids) &&
      cp.ids.length === subset(scope).length
    ) {
      run = { ...cp };
      saveRun();
      show('quiz');
      return;
    }
    list = subset(scope);
  } else if (mode === 'custom') {
    let c = S.customConfig || {},
      choices = pool.filter((x) => c.scope === 'all' || belongs(x, c.scope));
    if (c.status === 'new') choices = choices.filter((x) => !S.mastered[id(x)]);
    if (c.status === 'mistakes')
      choices = choices.filter((x) => S.mistakes[id(x)] > 0);
    if (c.status === 'mastered')
      choices = choices.filter((x) => S.mastered[id(x)]);
    if (c.order === 'random') choices = seededShuffle(choices, Date.now());
    if (c.order === 'reverse') choices.reverse();
    list = choices.slice(
      0,
      c.count === 'all' ? choices.length : Math.max(1, Number(c.count) || 20),
    );
  } else if (mode === 'exam') {
    const g = seededShuffle(DB.general, Date.now()).slice(0, 30),
      s = seededShuffle(DB.states[S.state].questions, Date.now() + 1).slice(
        0,
        3,
      );
    list = seededShuffle([...g, ...s], Date.now() + 2);
  }
  if (!list.length) {
    alert('Для цього режиму поки немає питань.');
    return;
  }
  run = {
    mode,
    scope: mode === 'topic' ? scope : null,
    state: S.state,
    ids: list.map(id),
    i: 0,
    answers: [],
    chosen: null,
    finished: false,
    startedAt: Date.now(),
  };
  if (mode === 'all') {
    S.allCheckpoint ??= {};
    S.allCheckpoint[S.state] = { ...run };
    save();
  }
  if (mode === 'topic') saveCheckpoint();
  if (mode === 'custom') {
    S.customCheckpoint ??= {};
    S.customCheckpoint[S.state] = { ...run };
    save();
  }
  saveRun();
  show('quiz');
}
function quiz() {
  const el = document.getElementById('quiz');
  if (!run) {
    el.innerHTML = `<div class="eyebrow">Тренування</div><h1>Обери свій квіз</h1>${customBuilder()}<div class="card"><h3>📅 Щоденна практика</h3><p class="sub">20 питань на день. Прогрес зберігається автоматично.</p>${btn('Почати 20 питань', 'daily', 'full')}</div><div class="card"><h3>🧠 Нові питання</h3><p class="sub">Пройди 20 запитань, які ще не знаєш.</p>${btn('Вчити нове', 'new', 'full secondary')}</div><div class="card"><h3>↻ Повторення помилок</h3><p class="sub">Зосередься на запитаннях, де були неправильні відповіді.</p>${btn('Повторити', 'mistakes', 'full secondary')}</div><div class="card"><h3>📚 Усі питання по порядку</h3><p class="sub">300 загальних + 10 питань для твоєї землі. Можна зробити паузу та продовжити з того самого номера.</p>${S.allCheckpoint?.[S.state] && !S.allCheckpoint[S.state].finished ? `<p class="muted">Зупинився на питанні ${S.allCheckpoint[S.state].i + 1} із ${S.allCheckpoint[S.state].ids.length}.</p>${btn('Продовжити', 'all', 'full')}${btn('Почати спочатку', 'restartall', 'full outline')}` : btn('Пройти всі 310', 'all', 'full secondary')}</div><div class="card"><h3>📝 Справжній формат</h3><p class="sub">33 питання: 30 загальних + 3 для ${esc(stateNames[S.state])}.</p>${btn('Пробний іспит', 'exam', 'full secondary')}</div>`;
    return;
  }
  if (run.finished) {
    let good = run.answers.filter((a) => a.ok).length,
      total = run.answers.length,
      pass = run.mode === 'exam' ? good >= 17 : null;
    el.innerHTML = `<div class="eyebrow">Квіз завершено</div><h1>${pass === null ? 'Чудова практика!' : pass ? 'Іспит складено 🎉' : 'Продовжуй тренування'}</h1><div class="results"><div class="result"><b>${good}/${total}</b><div class="muted">Правильно</div></div><div class="result"><b>${pct(good, total)}%</b><div class="muted">Точність</div></div></div><p class="sub">${run.mode === 'exam' ? 'Для проходження іспиту потрібно щонайменше 17 правильних із 33.' : ''} Результати збережено на пристрої.</p><div class="actions">${btn('На головну', 'home', 'secondary')}${btn('Ще один квіз', 'resetquiz')}</div><div class="card"><h3>Твої відповіді</h3>${run.answers
      .map((a, i) => {
        const q = all().find((q) => id(q) === a.id);
        return `<p><span style="color:${a.ok ? 'var(--good)' : 'var(--bad)'}">${a.ok ? '✓' : '✗'}</span> ${i + 1}. ${q ? studyText(q) : esc(a.id)}</p>`;
      })
      .join('')}</div>`;
    return;
  }
  const q = all().find((x) => id(x) === run.ids[run.i]);
  if (!q) {
    run.finished = true;
    quiz();
    return;
  }
  let chosen = run.chosen,
    selected = chosen !== null;
  const modeNames = {
    exam: 'Пробний іспит',
    daily: 'Щоденний квіз',
    new: 'Нові питання',
    all: 'Усі питання по порядку',
    custom: 'Мій квіз',
    mistakes: 'Повторення помилок',
  };
  const modeName =
    run.mode === 'topic'
      ? metaTopic(run.scope)?.[2] || 'Тематичний квіз'
      : modeNames[run.mode];
  el.innerHTML = `<div class="quiz-header"><div class="row"><span class="pill">${esc(modeName)}</span><span class="muted">${run.i + 1} / ${run.ids.length}</span></div><div class="bar"><div class="fill" style="width:${pct(run.i, run.ids.length)}%"></div></div></div><div class="quizbox quiz-card"><div class="row question-meta"><div class="eyebrow">${label(q)} · ${topic(q)}</div><button class="info-toggle ${selected ? '' : 'locked'}" type="button" aria-label="Пояснення після відповіді" ${selected ? '' : 'disabled'} title="${selected ? 'Показати пояснення' : 'Доступно після відповіді'}">ⓘ</button></div><div class="question">${studyText(q, 'sub question-uk')}</div>${questionImage(q, esc)}<div class="options">${q.options.map((op, i) => `<button ${selected ? 'disabled' : ''} class="option ${selected ? (i === q.correct ? 'good' : i === chosen ? 'bad' : '') : ''}" data-option="${i}"><span class="letter">${'ABCD'[i]}</span><span>${studyText(op)}</span></button>`).join('')}</div></div><div class="quiz-next"><button class="btn full next-btn" data-act="next" ${selected ? '' : 'disabled'}>${run.i === run.ids.length - 1 ? 'Показати результат →' : 'Наступне питання →'}</button></div>`;
  el.querySelector('.info-toggle').onclick = () => {
    if (!selected) return;
    document.getElementById('info-text').innerHTML =
      `<p><b style="color:${chosen === q.correct ? 'var(--good)' : 'var(--bad)'}">${chosen === q.correct ? '✓ Правильно!' : '✗ Правильна відповідь: ' + 'ABCD'[q.correct]}</b></p><p>${explanation(q)}</p>`;
    document.getElementById('info-modal').classList.remove('hide');
  };
  el.querySelectorAll('[data-option]').forEach(
    (b) => (b.onclick = () => selectAnswer(+b.dataset.option)),
  );
}
function selectAnswer(n) {
  if (!run || run.chosen !== null) return;
  let q = all().find((x) => id(x) === run.ids[run.i]),
    ok = n === q.correct;
  run.chosen = n;
  run.answers.push({ id: id(q), ok, choice: n });
  S.history.push({
    id: id(q),
    ok,
    at: new Date().toISOString(),
    mode: run.mode,
  });
  if (S.history.length > 3000) S.history = S.history.slice(-3000);
  if (ok) {
    S.mastered[id(q)] = true;
    delete S.mistakes[id(q)];
  } else {
    S.mistakes[id(q)] = (S.mistakes[id(q)] || 0) + 1;
    delete S.mastered[id(q)];
  }
  if (run.mode === 'daily') {
    S.sessions[dayKey()] ??= [];
    S.sessions[dayKey()].push({ id: id(q), ok });
  }
  if (run.mode === 'all') {
    S.allCheckpoint ??= {};
    S.allCheckpoint[S.state] = { ...run };
  }
  if (run.mode === 'topic') saveCheckpoint();
  if (run.mode === 'custom') {
    S.customCheckpoint ??= {};
    S.customCheckpoint[S.state] = { ...run };
  }
  save();
  saveRun();
  quiz();
  bind();
}
function next() {
  if (!run || run.chosen === null || run.finished) return;
  if (run.i === run.ids.length - 1) {
    run.finished = true;
    S.lastSession = {
      mode: run.mode,
      at: new Date().toISOString(),
      good: run.answers.filter((x) => x.ok).length,
      total: run.answers.length,
    };
    save();
  } else {
    run.i++;
    run.chosen = null;
  }
  if (run.mode === 'all') {
    S.allCheckpoint ??= {};
    S.allCheckpoint[S.state] = { ...run };
    save();
  }
  if (run.mode === 'topic') saveCheckpoint();
  if (run.mode === 'custom') {
    S.customCheckpoint ??= {};
    S.customCheckpoint[S.state] = { ...run };
    save();
  }
  saveRun();
  quiz();
  bind();
}
function catalog() {
  const section = document.getElementById('catalog');
  section.innerHTML = `
    <div class="eyebrow">Весь каталог</div>
    <h1>Питання і відповіді</h1>
    <p class="sub">Усі 300 загальних + 10 питань для ${esc(stateNames[S.state])}.
      ${btn('▶ Пройти всі по порядку', 'all', 'secondary')}
      Натисни на рядок, щоб побачити 4 варіанти та пояснення.
    </p>
    <div class="catalog-search">
      <label for="question-number">Номер питання</label>
      <input id="question-number" class="search" type="text" inputmode="numeric"
        enterkeyhint="search" autocomplete="off" placeholder="Наприклад, 42 або 301"
        value="${esc(numberQuery)}">
      <label for="search">Текст питання</label>
      <input id="search" class="search" type="search" placeholder="Пошук німецькою або українською"
        value="${esc(term)}">
    </div>
    <div class="filters">${[
      ['all', 'Усі'],
      ['general', 'Загальні'],
      ['state', 'Моя земля'],
      ['learned', 'Засвоєні'],
      ['errors', 'Помилки'],
    ]
      .map(
        ([value, title]) =>
          `<button class="filter ${filter === value ? 'active' : ''}" data-filter="${value}"
        aria-pressed="${filter === value}">${title}</button>`,
      )
      .join('')}</div>
    <p id="catalog-count" class="muted" role="status"></p>
    <div id="catalog-results"></div>`;

  const results = section.querySelector('#catalog-results');
  const count = section.querySelector('#catalog-count');
  const updateResults = () => {
    catalogPage = 0;
    renderCatalogResults(results, count);
  };

  section.querySelector('#question-number').oninput = (event) => {
    numberQuery = event.target.value;
    updateResults();
  };
  section.querySelector('#search').oninput = (event) => {
    term = event.target.value;
    updateResults();
  };

  const filters = section.querySelectorAll('[data-filter]');
  filters.forEach((button) => {
    button.onclick = () => {
      filter = button.dataset.filter;
      filters.forEach((item) => {
        const selected = item === button;
        item.classList.toggle('active', selected);
        item.setAttribute('aria-pressed', selected);
      });
      updateResults();
    };
  });
  renderCatalogResults(results, count);
}

function renderCatalogResults(results, count) {
  let questions = all();
  if (filter === 'general') questions = questions.filter((q) => !isState(q));
  if (filter === 'state') questions = questions.filter(isState);
  if (filter === 'learned')
    questions = questions.filter((q) => S.mastered[id(q)]);
  if (filter === 'errors')
    questions = questions.filter((q) => S.mistakes[id(q)]);

  const number = numberQuery.trim().replace(/^#/, '');
  if (numberQuery.trim()) {
    questions = /^\d+$/.test(number)
      ? questions.filter((q) => questionNumber(q) === Number(number))
      : [];
  }
  if (term) {
    const query = term.toLowerCase();
    questions = questions.filter((q) =>
      (q.de + ' ' + q.uk + ' ' + q.options.map((option) => option.de).join(' '))
        .toLowerCase()
        .includes(query),
    );
  }

  const pageSize = 30;
  const pages = Math.max(1, Math.ceil(questions.length / pageSize));
  catalogPage = Math.min(catalogPage, pages - 1);
  const shown = questions.slice(
    catalogPage * pageSize,
    (catalogPage + 1) * pageSize,
  );
  count.textContent = questions.length
    ? `Знайдено: ${questions.length}. Сторінка ${catalogPage + 1} із ${pages}.`
    : 'Питань не знайдено.';

  results.innerHTML = shown.length
    ? `
    <div class="tablewrap">
      <table>
        <thead><tr><th>№</th><th>Питання</th><th>Правильна відповідь</th><th>Стан</th></tr></thead>
        <tbody>${shown
          .map(
            (q) => `
          <tr data-qid="${esc(id(q))}" style="cursor:pointer">
            <td>${label(q)}</td>
            <td>${studyText(q, 'tiny translation')}</td>
            <td>${studyText(q.options[q.correct])}</td>
            <td>${S.mastered[id(q)] ? '✓' : S.mistakes[id(q)] ? '↻' : '—'}</td>
          </tr>`,
          )
          .join('')}</tbody>
      </table>
    </div>
    ${
      pages > 1
        ? `<div class="row">
      <button class="btn secondary" data-page-step="-1" ${catalogPage === 0 ? 'disabled' : ''}>← Назад</button>
      <span class="muted">${catalogPage + 1}/${pages}</span>
      <button class="btn secondary" data-page-step="1" ${catalogPage === pages - 1 ? 'disabled' : ''}>Далі →</button>
    </div>`
        : ''
    }
    <div id="detail"></div>`
    : '';

  results.querySelectorAll('[data-qid]').forEach((row) => {
    row.onclick = () => detail(row.dataset.qid);
  });
  results.querySelectorAll('[data-page-step]').forEach((button) => {
    button.onclick = () => {
      catalogPage += Number(button.dataset.pageStep);
      renderCatalogResults(results, count);
    };
  });
}
function detail(n) {
  let q = all().find((x) => id(x) === n);
  if (!q) return;
  document.getElementById('detail').innerHTML =
    `<div class="card"><div class="row"><h3>${label(q)}</h3><button class="filter" id="closeDetail">✕</button></div><h3>${studyText(q, 'sub translation')}</h3>${questionImage(q, esc)}${q.options.map((o, i) => `<p style="color:${i === q.correct ? 'var(--good)' : 'inherit'}"><b>${'ABCD'[i]}.</b> ${i === q.correct ? '✓ ' : ''}${studyText(o)}</p>`).join('')}<div class="explain">${explanation(q)}</div></div>`;
  document.getElementById('closeDetail').onclick = () =>
    (document.getElementById('detail').innerHTML = '');
  document
    .getElementById('detail')
    .scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function settings() {
  document.getElementById('settings').innerHTML =
    `<div class="eyebrow">Твій додаток</div><h1>Налаштування</h1><div class="settings"><div class="card"><h3>Федеральна земля</h3><p class="muted">На іспиті буде 3 запитання з обраної землі.</p><select id="state">${Object.entries(
      stateNames,
    )
      .map(
        ([v, n]) =>
          `<option value="${v}" ${S.state === v ? 'selected' : ''}>${n}</option>`,
      )
      .join(
        '',
      )}</select></div><div class="card">${studyLanguagePicker()}<p class="muted">Ця мова застосовується до питань, варіантів відповідей і пояснень у квізах та каталозі.</p></div><div class="card"><h3>Каталог</h3><p class="muted">${DB ? 'База завантажена: ' + DB.general.length + ' загальних і ' + Object.keys(DB.states).length + ' федеральних земель.' : 'База ще не завантажена. Потрібен інтернет.'}</p><p class="tiny">Повний каталог кешується в localStorage після першого завантаження. Повторне відкриття не потребує завантажувати каталог заново, поки браузер зберігає дані.</p>${btn('⟳ Оновити каталог', 'reload', 'full secondary')}<p class="tiny">Використано дані <a href="https://github.com/abdullahbutt/leben-in-deutschland-test" target="_blank" style="color:#aac2ff">відкритого навчального проєкту</a>, а не офіційний API BAMF.</p></div><div class="card"><h3>Резервна копія результатів</h3><p class="muted">Результати залишаються лише в цьому браузері. Якщо очистити його дані, прогрес може зникнути.</p><div class="actions">${btn('↓ Експорт прогресу', 'export', 'secondary')}${btn('↑ Імпорт прогресу', 'import', 'secondary')}</div><input type="file" accept="application/json" id="importFile" class="hide"><div style="margin-top:10px">${btn('Скинути прогрес', 'clear', 'outline')}</div></div><div class="card"><h3>Джерела</h3><p class="muted"><a style="color:#aac2ff" href="https://oet.bamf.de/ords/oetut/f?p=534:1:0" target="_blank">Офіційний онлайн-каталог BAMF</a><br><a style="color:#aac2ff" href="https://www.bamf.de/SharedDocs/Anlagen/DE/Integration/Einbuergerung/gesamtfragenkatalog-lebenindeutschland.pdf?__blob=publicationFile" target="_blank">Офіційний PDF</a></p><p class="tiny">Це незалежний тренажер, не офіційна програма BAMF.</p></div></div>`;
  document.getElementById('state').onchange = (e) => {
    S.state = e.target.value;
    run = null;
    saveRun();
    save();
    render();
  };
  bindStudyLanguage(document.getElementById('settings'));
  document.getElementById('importFile').onchange = async (e) => {
    try {
      let data = JSON.parse(await e.target.files[0].text());
      if (!data || typeof data !== 'object' || !Array.isArray(data.history))
        throw 0;
      S = Object.assign(S, { studyLanguage: undefined }, data);
      save();
      alert('Прогрес імпортовано');
      render();
    } catch {
      alert('Помилка імпорту JSON');
    }
  };
}
function actions(a) {
  if (a === 'rapid') {
    if (DB) openRapidQuiz(DB);
    else alert('Питання ще завантажуються. Спробуй ще раз за мить.');
  } else if (['daily', 'new', 'mistakes', 'exam', 'all', 'custom'].includes(a))
    start(a);
  else if (a === 'continuecustom') {
    let cp = S.customCheckpoint?.[S.state];
    if (cp && !cp.finished) {
      run = { ...cp };
      saveRun();
      show('quiz');
    } else start('custom');
  } else if (a === 'modules') show('modules');
  else if (a === 'resetplan') {
    S.studyStart = date();
    save();
    render();
  } else if (a === 'restartall') {
    if (
      confirm(
        'Почати проходження всіх питань спочатку? Загальна статистика залишиться.',
      )
    ) {
      run = null;
      S.allCheckpoint ??= {};
      delete S.allCheckpoint[S.state];
      save();
      saveRun();
      start('all');
    }
  } else if (a === 'next') next();
  else if (a === 'home') show('home');
  else if (a === 'resetquiz') {
    run = null;
    saveRun();
    render();
  } else if (a === 'reload') load(true);
  else if (a === 'clear') {
    if (confirm('Видалити весь прогрес і результати?')) {
      S = {
        state: S.state,
        translation: S.translation,
        studyLanguage: S.studyLanguage,
        history: [],
        mastered: {},
        mistakes: {},
        sessions: {},
        dailyIds: {},
        lastSession: null,
        allCheckpoint: {},
        topicCheckpoint: {},
        studyMinutes: S.studyMinutes || 30,
        studyStart: date(),
        customConfig: S.customConfig || {
          scope: 'all',
          count: 20,
          order: 'random',
          status: 'all',
        },
        customCheckpoint: {},
      };
      run = null;
      saveRun();
      save();
      render();
    }
  } else if (a === 'export') {
    let blob = new Blob([JSON.stringify(S, null, 2)], {
        type: 'application/json',
      }),
      url = URL.createObjectURL(blob),
      l = document.createElement('a');
    l.href = url;
    l.download = 'lid-progress-' + date() + '.json';
    l.click();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  } else if (a === 'import') document.getElementById('importFile').click();
}
async function load(force = false) {
  document.getElementById('db-status').innerHTML =
    '<span class="loading"></span>';
  const questions = await fetchCatalog({ force, hasSavedCatalog: Boolean(DB) });
  if (questions) {
    DB = questions;
    writeCatalog(DB);
  }

  render();
  if (!questions && !DB) {
    document
      .getElementById('home')
      .insertAdjacentHTML(
        'afterbegin',
        '<div class="notice">⚠ Не вдалося завантажити питання. Перевір інтернет і повтори спробу в налаштуваннях.</div>',
      );
  } else if (!questions) {
    alert('Не вдалося оновити каталог. Використовується збережена копія.');
  }
}

document.getElementById('close-info').onclick = document.getElementById(
  'close-info-bottom',
).onclick = () => document.getElementById('info-modal').classList.add('hide');
document.getElementById('info-modal').addEventListener('click', (e) => {
  if (e.target.id === 'info-modal') e.currentTarget.classList.add('hide');
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape')
    document.getElementById('info-modal').classList.add('hide');
});
render();
if (!S.studyStart) {
  S.studyStart = date();
  save();
}
if (!DB) load();
useIllustrationFallback();
registerServiceWorker();
