# LiD Trainer development

- Keep the app static and usable on GitHub Pages under `/LID-/`. Use relative URLs for app assets and scope. No build is required to run locally.
- Preserve the Ukrainian interface, German questions, and dark mobile-first layout. Check narrow Android-sized viewports when editing the interface.
- Preserve the three LocalStorage keys and their data shapes. Test changes against existing progress and active quizzes. Keep question IDs, answer indices, translations, and explanations intact when updating the catalog from upstream.
- Keep the service worker's precache list in sync with runtime files. Keep release stamping in the Pages workflow and let updates activate after open tabs and app windows close.
- Validate JavaScript with `node --check`, serve and test under `/LID-/`, and check the changed user flows. For PWA changes, verify a first online visit, an offline reopen, and a service worker update.
- Work on a feature branch and prefer a pull request. Include files changed, validation results, and any impact on existing users in the PR so the owner can review it on Android.
