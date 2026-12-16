const KEY = 'lid-trainer-v1',
  DBKEY = 'lid-trainer-questions-v1',
  RUNKEY = 'lid-trainer-active-run-v1',
  RAPIDKEY = 'lid-trainer-rapid-v1';
const read = (k, f) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? f;
  } catch {
    return f;
  }
};
export const loadProgress = () =>
  Object.assign(
    {
      state: 'hessen',
      translation: true,
      showAnswer: false,
      history: [],
      mastered: {},
      mistakes: {},
      sessions: {},
      dailyIds: {},
      lastSession: null,
      allCheckpoint: {},
      topicCheckpoint: {},
      studyMinutes: 30,
      studyStart: null,
      customConfig: { scope: 'all', count: 20, order: 'random', status: 'all' },
      customCheckpoint: {},
    },
    read(KEY, {}),
  );

export function loadRun(state) {
  let run = read(RUNKEY, null);
  if (run && run.state && run.state !== state) run = null;
  if (
    run &&
    (!Array.isArray(run.ids) ||
      !Array.isArray(run.answers) ||
      !Number.isInteger(run.i) ||
      run.i < 0 ||
      run.i >= run.ids.length)
  )
    run = null;

  return run;
}

export function writeProgress(progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch (error) {
    console.warn('Не вдалося зберегти прогрес', error);
  }
}

export function writeRun(run) {
  try {
    if (run) localStorage.setItem(RUNKEY, JSON.stringify(run));
    else localStorage.removeItem(RUNKEY);
  } catch (error) {
    console.warn('Не вдалося зберегти активний тест', error);
  }
}

export const loadSavedCatalog = () => read(DBKEY, null);

export function writeCatalog(catalog) {
  try {
    localStorage.setItem(DBKEY, JSON.stringify(catalog));
  } catch (error) {
    console.warn('Бракує місця для кешу', error);
  }
}

export const loadRapidRun = () => read(RAPIDKEY, null);

export function writeRapidRun(round) {
  try {
    localStorage.setItem(RAPIDKEY, JSON.stringify(round));
  } catch (error) {
    console.warn('Не вдалося зберегти швидке повторення', error);
  }
}
