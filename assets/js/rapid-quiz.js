import { questionImage } from './catalog-data.js';
import { loadRapidRun, writeRapidRun } from './storage.js';
import { stateNames } from '../../data/topics.js';

const feedbackTime = 500;

export function createRapidQuiz(dialog, escape) {
  const panel = dialog.querySelector('.rapid-panel');
  const content = dialog.querySelector('.rapid-content');
  const feedback = dialog.querySelector('.rapid-feedback');
  let catalog;
  let round = loadRapidRun();
  let advanceTimer;

  function newRound(ids, number = 1) {
    round = { ids, number, index: 0, mistakes: [] };
    writeRapidRun(round);
    render();
  }

  function canResume(saved) {
    return (
      Array.isArray(saved?.ids) &&
      saved.ids.length > 0 &&
      saved.ids.every((id) => catalog.has(id)) &&
      Number.isInteger(saved.number) &&
      saved.number > 0 &&
      Number.isInteger(saved.index) &&
      saved.index >= 0 &&
      saved.index <= saved.ids.length &&
      Array.isArray(saved.mistakes) &&
      saved.mistakes.every(
        (mistake) => catalog.get(mistake?.id)?.question.options[mistake.choice],
      )
    );
  }

  function questionLabel(id) {
    const { state, question } = catalog.get(id);
    return (
      '#' + String(question.id).split('-').at(-1) + (state ? ' · ' + state : '')
    );
  }

  function render() {
    feedback.textContent = '';
    if (round.index === round.ids.length) {
      const wrong = round.mistakes.length;
      content.innerHTML = `
        <h2 tabindex="-1">${wrong ? 'Runde beendet' : 'Alles richtig!'}</h2>
        <p>${round.ids.length - wrong} von ${round.ids.length} richtig</p>
        <button type="button" class="btn" data-rapid-next><kbd>1</kbd>
          ${wrong ? `${wrong} Fehler wiederholen` : 'Alle Fragen neu starten'}
        </button>
        ${
          wrong
            ? `<ol class="rapid-mistakes">${round.mistakes
                .map(({ id, choice }) => {
                  const { question } = catalog.get(id);
                  return `<li>
            <strong>${escape(questionLabel(id))} · ${escape(question.de)}</strong>
            ${questionImage(question, escape, 'de')}
            <div class="rapid-wrong">Deine Antwort: ${escape(question.options[choice].de)}</div>
            <div class="rapid-correct">Richtig: ${escape(question.options[question.correct].de)}</div>
          </li>`;
                })
                .join('')}</ol>`
            : ''
        }
      `;
    } else {
      const id = round.ids[round.index];
      const { question } = catalog.get(id);
      content.innerHTML = `
        <div class="rapid-meta">
          <span>${escape(questionLabel(id))}</span>
          <span>Runde ${round.number} · ${round.index + 1} / ${round.ids.length}</span>
        </div>
        <h2 tabindex="-1">${escape(question.de)}</h2>
        ${questionImage(question, escape, 'de')}
        <div class="rapid-options">${question.options
          .map(
            (option, index) => `
          <button type="button" class="option" data-rapid-answer="${index}">
            <kbd>${index + 1}</kbd><span>${escape(option.de)}</span>
          </button>`,
          )
          .join('')}
        </div>
      `;
    }
    content.querySelector('h2').focus({ preventScroll: true });
    panel.scrollTop = 0;
  }

  function answer(choice) {
    if (advanceTimer !== undefined || round.index === round.ids.length) return;
    const id = round.ids[round.index];
    const { question } = catalog.get(id);
    if (!question.options[choice]) return;

    const correct = choice === question.correct;
    if (!correct) round.mistakes.push({ id, choice });
    round.index += 1;
    writeRapidRun(round);

    content.querySelectorAll('[data-rapid-answer]').forEach((button) => {
      button.disabled = true;
      const option = Number(button.dataset.rapidAnswer);
      if (option === question.correct) button.classList.add('good');
      else if (option === choice) button.classList.add('bad');
    });
    feedback.textContent = correct ? '✓ Richtig' : '✗ Falsch';
    feedback.className =
      'rapid-feedback ' + (correct ? 'rapid-correct' : 'rapid-wrong');
    advanceTimer = setTimeout(() => {
      advanceTimer = undefined;
      if (dialog.open) render();
    }, feedbackTime);
  }

  function nextRound() {
    const missingIds = round.mistakes.map(({ id }) => id);
    if (missingIds.length) newRound(missingIds, round.number + 1);
    else newRound([...catalog.keys()]);
  }

  dialog.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-rapid-close')) dialog.close();
    if (button.hasAttribute('data-rapid-next')) nextRound();
    if (button.hasAttribute('data-rapid-answer'))
      answer(Number(button.dataset.rapidAnswer));
  });

  dialog.addEventListener('keydown', (event) => {
    if (
      event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      !/^[1-4]$/.test(event.key)
    )
      return;
    event.preventDefault();
    if (event.repeat || advanceTimer !== undefined) return;
    if (round.index < round.ids.length) answer(Number(event.key) - 1);
    else if (event.key === '1') nextRound();
  });

  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    clearTimeout(advanceTimer);
    advanceTimer = undefined;
    if (document.fullscreenElement === panel)
      document.exitFullscreen().catch(() => {});
  });

  return function openRapidQuiz(database) {
    if (dialog.open) return;
    const entries = database.general.map((question) => [
      String(question.id),
      { question },
    ]);
    for (const [region, { questions }] of Object.entries(database.states)) {
      for (const question of questions) {
        entries.push([
          String(question.id),
          { question, state: stateNames[region] || region },
        ]);
      }
    }
    catalog = new Map(entries);
    if (!catalog.size) return;

    dialog.showModal();
    panel.requestFullscreen?.().catch(() => {
      // The modal already fills the viewport when browser fullscreen is unavailable.
    });
    if (canResume(round)) render();
    else newRound([...catalog.keys()]);
  };
}
