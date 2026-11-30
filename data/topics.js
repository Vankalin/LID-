const stateNames = {
  'baden-wuerttemberg': 'Baden-Württemberg',
  bayern: 'Bayern',
  berlin: 'Berlin',
  brandenburg: 'Brandenburg',
  bremen: 'Bremen',
  hamburg: 'Hamburg',
  hessen: 'Hessen',
  'mecklenburg-vorpommern': 'Mecklenburg-Vorpommern',
  niedersachsen: 'Niedersachsen',
  'nordrhein-westfalen': 'Nordrhein-Westfalen',
  'rheinland-pfalz': 'Rheinland-Pfalz',
  saarland: 'Saarland',
  sachsen: 'Sachsen',
  'sachsen-anhalt': 'Sachsen-Anhalt',
  'schleswig-holstein': 'Schleswig-Holstein',
  thueringen: 'Thüringen',
};
const id = (q) => String(q.id),
  isState = (q) => typeof q.id === 'string',
  topic = (q) =>
    isState(q)
      ? 'Bundesland'
      : q.id <= 100
        ? 'Politik & Demokratie'
        : q.id <= 200
          ? 'Geschichte'
          : 'Gesellschaft';
// Орієнтовні теми книги: BAMF визначає 3 основні модулі; підтеми зіставляються за змістом.
const MODULES = [
  {
    id: 'politics',
    title: 'Politik in der Demokratie',
    uk: 'Політика в демократії',
    icon: '🏛️',
    desc: 'Права, держава, вибори та участь у суспільстві',
    topics: [
      ['rights', 'Grundrechte im Grundgesetz', 'Основні права'],
      [
        'symbols',
        'Staatssymbole und Verfassungsprinzipien',
        'Символи й конституція',
      ],
      [
        'duties',
        'Aufgaben des Staates und Pflichten der Bürger',
        'Обов’язки й установи',
      ],
      ['organs', 'Verfassungsorgane und Parteien', 'Органи влади та партії'],
      [
        'participation',
        'Gesellschaftliche Teilhabe und politische Beteiligung',
        'Вибори й громадська участь',
      ],
    ],
  },
  {
    id: 'history',
    title: 'Geschichte und Verantwortung',
    uk: 'Історія та відповідальність',
    icon: '🕰️',
    desc: 'Нацизм, поділ країни, об’єднання та Європа',
    topics: [
      [
        'nazi',
        'Der Nationalsozialismus und seine Folgen',
        'Нацизм і його наслідки',
      ],
      [
        'division',
        'Deutsche Geschichte von der Teilung bis zur Wiedervereinigung',
        'Німеччина після 1945 року',
      ],
      ['europe', 'Europäische Integration', 'Європейська інтеграція'],
    ],
  },
  {
    id: 'society',
    title: 'Mensch und Gesellschaft',
    uk: 'Людина й суспільство',
    icon: '🤝',
    desc: 'Родина, освіта, рівність, толерантність та релігія',
    topics: [
      [
        'family',
        'Familie und andere Formen des Zusammenlebens',
        'Сім’я та партнерство',
      ],
      ['equality', 'Rollenverständnis von Mann und Frau', 'Рівноправність'],
      ['education', 'Erziehung und Bildung', 'Виховання й освіта'],
      ['tolerance', 'Toleranz und Zusammenleben', 'Толерантність і співжиття'],
      ['religion', 'Religiöse Vielfalt', 'Релігійне різноманіття'],
    ],
  },
  {
    id: 'regional',
    title: 'Bundesland',
    uk: 'Моя федеральна земля',
    icon: '📍',
    desc: '10 додаткових питань для землі',
    topics: [['region', 'Landesfragen', 'Регіональні питання']],
  },
];
const extraTopics = [
  [
    'jewish',
    'Jüdisches Leben, Antisemitismus und Israel',
    'Єврейське життя, антисемітизм та Ізраїль',
  ],
];
function moduleId(q) {
  return isState(q)
    ? 'regional'
    : q.id <= 100
      ? 'politics'
      : q.id <= 200
        ? 'history'
        : 'society';
}
function topicId(q) {
  if (isState(q)) return 'region';
  const t = (q.de || '').toLowerCase();
  if (moduleId(q) === 'politics') {
    if (
      /grundrecht|grundgesetz|religionsfreiheit|meinungsfreiheit|pressefreiheit|gleichbehand|diskrimin|menschenw[üu]rde|freiheit|recht auf|menschenrecht/.test(
        t,
      )
    )
      return 'rights';
    if (
      /flagge|wappen|nationalhymne|bundesland|verfassung|sozialversicherung|soziale marktwirtschaft|demokratie|rechtsstaat|bundesrepublik/.test(
        t,
      )
    )
      return 'symbols';
    if (
      /pflicht|steuer|gericht|polizei|beh[öo]rde|amt |jugendamt|staat muss|schulpflicht/.test(
        t,
      )
    )
      return 'duties';
    if (
      /bundestag|bundesrat|bundeskanzler|bundespr[äa]sident|bundesverfassungsgericht|partei|regierung|minister/.test(
        t,
      )
    )
      return 'organs';
    return 'participation';
  }
  if (moduleId(q) === 'history') {
    if (/europ[äa]|\bEU\b|europäische union|euro |eu-parlament/.test(t))
      return 'europe';
    if (
      /nationalsozial|hitler|nazi|holocaust|judenverfolgung|1933|1938|1945|zweiter weltkrieg|widerstand/.test(
        t,
      )
    )
      return 'nazi';
    return 'division';
  }
  if (/j[üu]disch|israel|antisemit|holocaust|synagoge/.test(t))
    return 'religion';
  if (/religion|glaub|kirche|islam|christ|moschee/.test(t)) return 'religion';
  if (
    /schule|schul|bildung|ausbildung|kindergarten|studium|universit[äa]t|erzieh/.test(
      t,
    )
  )
    return 'education';
  if (/frau|mann|gleichberechtigung|geschlecht|gleichstellung|ehefrau/.test(t))
    return 'equality';
  if (/familie|heirat|ehe|partner|scheidung|eltern|kind/.test(t))
    return 'family';
  return 'tolerance';
}
function jewish(q) {
  return (
    !isState(q) &&
    /j[üu]disch|israel|antisemit|holocaust|synagoge|nationalsozialistischen verbrechen/.test(
      (q.de || '').toLowerCase(),
    )
  );
}
const belongs = (q, key) =>
  key === 'jewish'
    ? jewish(q)
    : MODULES.some((m) => m.id === key)
      ? moduleId(q) === key
      : topicId(q) === key;
const metaTopic = (key) =>
  [
    ...MODULES.flatMap((m) => [[m.id, m.title, m.uk], ...m.topics]),
    ...extraTopics,
  ].find((x) => x[0] === key);

export {
  stateNames,
  id,
  isState,
  topic,
  MODULES,
  extraTopics,
  belongs,
  metaTopic,
};
