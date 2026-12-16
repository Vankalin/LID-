export function questionImage(q, esc, language = 'uk') {
  if (!q.image) return '';
  const imagePath = String(q.image).replace(/^\//, '');
  const alt =
    language === 'de' ? 'Abbildung zur Frage' : 'Ілюстрація до питання';
  const notice =
    language === 'de'
      ? 'Für Abbildungen ist eine Internetverbindung erforderlich.'
      : 'Ілюстрація до питання. Потрібен інтернет для зображень.';
  return `<div style="margin:14px 0"><img src="https://abdullahbutt.github.io/leben-in-deutschland-test/${esc(imagePath)}" data-image-fallback="https://leben.wordfeather.com/${esc(imagePath)}" alt="${alt}" style="display:block;max-width:100%;max-height:260px;background:white;object-fit:contain;border-radius:12px;padding:8px" loading="lazy"><div class="tiny">${notice}</div></div>`;
}

const localCatalog = new URL('../../data/quiz-data.json', import.meta.url);
const remoteCatalogs = [
  'https://raw.githubusercontent.com/abdullahbutt/leben-in-deutschland-test/html/quiz-data.json',
  'https://cdn.jsdelivr.net/gh/abdullahbutt/leben-in-deutschland-test@html/quiz-data.json',
];

export async function fetchCatalog({ force, hasSavedCatalog }) {
  const sources = force
    ? [...remoteCatalogs, ...(hasSavedCatalog ? [] : [localCatalog])]
    : [localCatalog, ...remoteCatalogs];

  for (const url of sources) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 16000);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        cache: force ? 'no-store' : 'default',
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);

      const catalog = await response.json();
      if (
        catalog.general?.length !== 300 ||
        Object.keys(catalog.states || {}).length !== 16 ||
        Object.values(catalog.states).some(
          (state) => state.questions?.length !== 10,
        )
      ) {
        throw new Error('Неповні дані');
      }
      return catalog;
    } catch (error) {
      console.warn('Catalog unavailable', url, error);
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}

export function useIllustrationFallback() {
  document.addEventListener(
    'error',
    (event) => {
      const image = event.target;
      if (!(image instanceof HTMLImageElement) || !image.dataset.imageFallback)
        return;
      const fallback = image.dataset.imageFallback;
      delete image.dataset.imageFallback;
      image.src = fallback;
    },
    true,
  );
}
