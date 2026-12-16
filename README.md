# LiD Trainer

LiD Trainer is a Ukrainian-language study app for the German Leben in Deutschland and Einbürgerungstest exams. It includes daily sets of 20 questions, custom quizzes, study modules, a searchable catalog, practice exams, and mistake review. Select your federal state in settings. New profiles start with Hessen.

[Open LiD Trainer](https://vankalin.github.io/LID-/)

In **Модулі**, choose a topic or **Усі 310 по порядку** to review the full catalog. Use **Мова навчання** there or in **Налаштування** to display study questions, answers, and explanations in German, Ukrainian, or both. The preference is saved on this device and applies to quizzes and catalog entries.

The **Історичні дати** reference in **Модулі** includes timelines for Germany and European integration, based on the supplied textbook pages 50–52. It follows the same language preference and is available offline.

Use **Швидке повторення німецькою · 1–4** on the home screen for a full-screen review of all 460 questions, including the 160 questions for the federal states. Choose with keys **1–4** or click an answer. Each round advances automatically after showing the result, then offers a round made from the missed questions. The mode saves its place on the device.

## Project layout

| Path | Purpose |
| --- | --- |
| `index.html` | Static shell, navigation, manifest, and app entry point |
| `assets/css/app.css` | Dark, mobile-first styles |
| `assets/js/app.js` | Screen rendering, study modes, quiz flow, and settings |
| `assets/js/rapid-quiz.js` | Full-screen keyboard review and rounds of missed questions |
| `assets/js/storage.js` | LocalStorage keys, defaults, and progress and active-quiz persistence |
| `assets/js/catalog-data.js` | Catalog sources, validation, and illustration URLs |
| `assets/js/pwa.js` | Service worker registration |
| `assets/images/` | App icons ready to replace with custom artwork |
| `data/history-dates.js` | Bilingual reference dates for Germany and the European Union |
| `data/topics.js` | State names, study modules, and topic classification |
| `data/quiz-data.json` | Unmodified question catalog snapshot for startup and offline learning |
| `manifest.webmanifest`, `sw.js` | Install metadata and versioned offline cache |
| `.github/workflows/static.yml` | GitHub Pages deployment from `main` |

The catalog is from the existing [upstream study project](https://github.com/abdullahbutt/leben-in-deutschland-test/blob/html/quiz-data.json) and is based on the BAMF question catalog. The bundled file is version `2026-10-28`, Git blob `480ecef9c7329230945bb087339045a24382c1fa`. Its upstream license is in [data/LICENSE](data/LICENSE). The Settings catalog refresh still uses the upstream GitHub URL and its jsDelivr mirror. A saved catalog remains in use on later launches unless refreshed in Settings.

## Progress and installation

Existing installations read the same saved values at the same site address.

| LocalStorage key | Saved value |
| --- | --- |
| `lid-trainer-v1` | Settings, answer history, mastered questions, mistakes, daily sessions, and study checkpoints |
| `lid-trainer-questions-v1` | Last successfully loaded catalog |
| `lid-trainer-active-run-v1` | Active quiz IDs, position, selected answer, and results |
| `lid-trainer-rapid-v1` | Full-screen review round, position, and missed answers |

On Android, open the site in Chrome and choose **Install app** or **Add to Home screen** from the browser menu. Open the app online once so the service worker can download the offline files. The catalog and study modes then work offline. Question illustrations are still hosted by the upstream sites and require a connection.

The deploy workflow inserts the commit SHA into the service worker as its cache version. The next version installs in the background and activates when all open tabs and installed windows for LiD Trainer have closed. Reopen the app to use it. Cache cleanup affects only older LiD Trainer release caches. The update leaves the browser’s LocalStorage data in place.

To supply custom artwork, replace `assets/images/icon-192.png`, `icon-512.png`, and `icon-maskable-512.png` with PNGs of the same dimensions. Keep important maskable icon content inside the central safe circle with radius 40% of the image size.

## Development and review

Serve the repository over HTTP. A working directory named `LID-` served from its parent reproduces the production subpath.

```sh
python3 -m http.server 8000 --directory /path/to/parent
```

Open `http://localhost:8000/LID-/`. For local offline update testing, change the temporary worker release value or use a fresh browser profile. GitHub Pages uses the existing Actions deployment when changes merge to `main`.

Ask Codex for changes on a feature branch and review the pull request in GitHub. After merging, check Actions for the Pages deployment, then open the live app on Android. The smoke checks are daily progress, custom quiz and resume, mock exam, modules, catalog search, mistake review, install metadata, and an offline reopen.
