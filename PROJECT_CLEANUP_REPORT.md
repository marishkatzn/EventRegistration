# Project cleanup report

## Removed locally

| Item | Reason |
| --- | --- |
| `backend/HELP.md` | Ignored Spring Initializr guide. The project README already documents startup and deployment, and no project file references this guide. |
| `backend/target/deployment-build/` and `backend/target/render-context-check/` | Reproducible verification copies from earlier deployment work. They contained duplicate source or build output. |
| `backend/target/level2-excel.csv` | Generated export of a previous fictional Excel test. The acceptance result is recorded in the Level 2 report. |
| Old backend and frontend `*.log` and `*.err` files under ignored build folders | Output from completed local verification runs. The acceptance reports retain the results. |
| `frontend/.npm-cache/_cacache/` and `_logs/` | Reproducible registry cache and npm logs from previous installs. `node_modules/` was kept for builds. |
| `frontend/.npm-cache/browser-profile/`, the `level2-browser-*` and `level3-camera-*` profiles, and `level3-camera.y4m` | Temporary headless browser profiles and a generated virtual camera stream. The smoke-test scripts were retained. |

No Java controller, entity, repository, React route, automated test source, migration, or internship report was deleted. Local IDE modernize hooks under `.github/modernize/` were retained because they may belong to an active tooling workflow. An internship requirements file was not present among the tracked project files.

## Source and configuration changes

- `backend/pom.xml` removes `spring-boot-starter-data-jpa-test`, `spring-boot-starter-flyway-test`, and `spring-boot-starter-validation-test`. The current suite uses MockMvc, Spring Security test support, and Mockito. JPA, Flyway, and validation remain in the runtime dependencies and are exercised by the live suite. Empty Initializr project metadata was replaced with the backend name.
- `Event.java`, `RegistrationService.java`, and `RegistrationLifecycle.java` share one rule for whether a published event still accepts registrations. Registration, waitlist entry, and promotion retain their existing messages and transaction boundaries.
- `RegistrationServiceTest.java` stubs the shared event rule and checks that the rejection paths never call the actual persistence method.
- `.gitignore` now excludes loose log and temporary files and local cache directories. Existing rules still exclude secrets and build outputs while tracking environment examples and lockfiles.
- `README.md` now gives the Render branch and Docker context explicitly. Existing Docker, Render, and Vercel configurations were preserved during cleanup. Deployment edits already in the working tree were left intact.

## Structure

| Before | After |
| --- | --- |
| Backend feature packages, resources, tests, scripts, and Wrapper | Same layout, with one shared event rule and a smaller test dependency list |
| Backend target contained duplicate verification checkouts and old diagnostic output | Old verification copies and exports removed. Current build and test evidence were kept under ignored output paths |
| Frontend code, lockfile, dependencies, and browser verification cache | Same application and dependency layout. Obsolete registry and browser artifacts removed |
| README, demo walkthrough, and Level 1–3 reports | Retained, with this cleanup report added |

## Git and deployment review

Git tracks all 59 backend source and test files. The backend and frontend are ordinary directories in the root repository. The Java source layout, Maven descriptor, wrapper, Docker paths, and Flyway V1–V3 files remain present. Render uses branch `main`, root `backend`, Dockerfile path `./Dockerfile`, and context `.`. The Docker allowlist includes the Maven descriptor and production source tree. Vercel's existing working-tree config retains the same-origin API rewrite and route fallback.

The secret check found no tracked environment files, private key files, or matches for the configured passwords in the inspected local Git history. The two tracked environment examples contain setup placeholders. No Git commit or push was performed.

## Verification

| Check | Result |
| --- | --- |
| Maven tests and production JAR | PASS. Nine tests passed and Maven packaged the executable JAR |
| TypeScript | PASS with unused locals and parameters checked |
| Vite production build | PASS |
| Frontend automated suite | No dedicated test script is configured |
| Backend, Flyway, and Supabase startup | PASS. Local health returned up against the configured database |
| Frontend startup, nested route, and live API integration | PASS. Vite served the nested staff route and proxied the live events API |
| Level 1 and Level 2 regression script | PASS. 60 live assertions |
| Level 3 race, roles, and audit suite | PASS. 15 live checks, including eight PostgreSQL concurrency scenarios |
| Docker build | NOT TESTED. Docker is unavailable locally |

## Remaining items

Browser camera hardware, external mail delivery, and hosted Render/Vercel behavior were outside the cleanup build checks. The existing acceptance reports document prior checks. The live API suites created fictional fixtures and closed their test events. No existing database records were deleted or reset. The working tree includes earlier deployment changes awaiting review. Before publishing it, finish the Render and Vercel setup in the README. The remaining ignored build outputs can be cleared after any local server using them is stopped.

