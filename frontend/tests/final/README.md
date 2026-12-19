# Final LIVE browser suite

Targets an already running isolated Docker TEST stack at `http://127.0.0.1:5173` (Nginx -> Gateway). No webServer, no Vite/MSW, one worker across Chromium, Firefox and WebKit, zero retries, desktop 1440x1024 and mobile 390x844. Missing prerequisites fail rather than skip.

Before running, build the frontend fixes into Docker and seed these Courses/Levels through the parent owner fixture flow:

- Course1 `10000000-0000-4000-8000-000000000001`, Level1 `10000000-0000-4000-8000-000000000002`.
- Course2 `20000000-0000-4000-8000-000000000001`, Level2 `20000000-0000-4000-8000-000000000002`.
- Admin `admin@example.com`; password read from `FINAL_STACK_ROOT/.secrets/admin_password`.
- `FINAL_STACK_ROOT/docs/fixtures` must contain vocabulary-valid.xlsx, lesson-missing-title.docx and lesson-leading-empty.docx.
- Real User/Content/Assessment/Progress/Gateway, four PostgreSQL databases and Kafka must be healthy; Statistics must be implemented. The approved Admin Level filter uses a UUID input; the Learner-only Level listing API is not called by Admin.

Run only after the parent's API suite completes:

```powershell
$env:FINAL_STACK_ROOT = 'D:/path/to/provisioned/TEST/checkout'
npx playwright test -c playwright.final.config.ts
```

Eleven scenarios × three browser engines × two viewports = 66 cases, including two accessibility scenarios across public/Learner and Admin routes. Axe WCAG 2 A/AA and 2.1 A/AA findings fail the suite; incomplete rules still require manual review. Keyboard reachability and horizontal overflow checks are smoke checks, not full accessibility certification. These are responsive viewport checks, not real-device or Safari certification. Install matching browsers with `npx playwright install chromium firefox webkit` before running. Each creates unique fixtures via owner APIs, with no SQL or exact global dataset counts. Covers Learner lifecycle, saved vocabulary/flashcards/account isolation, zero-point completion/retake/History snapshots, Quiz/Test resume/timeout, last server-accepted answer save across tabs, Admin User/Content/Question fractional edit/import, and actual Statistics Course/Level filters/null/0/data. The explicitly labelled #49 case injects the first answer PUT503; its GET/retry/submit calls are real. Vocabulary import isolation delays an actual fetched Lesson response across SPA logout/login; it fabricates no body. Listening requires the pinned GitHub WAV to decode/play and verifies unavailable audio renders no player. Other cases use real APIs without interception.

JSON receipt: `test-results/final/report.json`; screenshots per case beneath `test-results/final`. Traces are off to avoid storing credential/cookie request bodies. Do not publish raw reports before inspecting account data. A listed or typechecked suite is not LIVE acceptance; preserve the actual run result and source SHA in the parent evidence package.
