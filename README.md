# Event Registration with QR Check-in System

A free-event registration platform for Cebu. Attendees browse events, register, and retrieve QR tickets. Staff sign in, check in attendees by ticket code, and search event registrations.

**Levels 1–3 are implemented locally. Hosted deployment and physical phone verification are tracked separately in the Level 3 test report. Supabase connectivity, schema migration, and demo seeding have been verified. See the acceptance checklist for remaining verification.** The existing `EventRegistration` workspace was preserved. Use `event-registration-qr-checkin` as the repository and Supabase project name.

## Stack and architecture

Java 21 target, Spring Boot 4.2.0, Maven, Spring MVC, JPA/Hibernate, Bean Validation, Spring Security, BCrypt, Flyway, PostgreSQL, Lombok, DevTools, and ZXing. The frontend uses React, TypeScript, Vite, Tailwind CSS, React Router, Axios, and Lucide React.

```text
EventRegistration/
  README.md, .gitignore
  backend/
    .mvn/, mvnw, mvnw.cmd, pom.xml, .env.example
    scripts/Start-Demo.ps1, Test-Level2.ps1, test-level3.mjs, test-mail-local.mjs
    src/main/java/com/eventregistration/backend/
      BackendApplication.java
      audit/      Transactional audit history and search
      auth/       Sessions, roles, CSRF, and rate limiting
      checkin/    Ticket validation and transactional check-in
      common/     API errors
      config/     Security, Manila business clock, and dev seed
      dashboard/  Event statistics and capacity usage
      event/      Published listings and staff event management
      notification/  Transactional email outbox and delivery
      registration/  Attendee validation and persistence
      staff/      Staff accounts and attendee queries
      ticket/     Private ticket lookup and QR generation
      waitlist/   Attendee enrollment and staff promotion
    src/main/resources/
      application.yml
      db/migration/V1__create_initial_schema.sql
      db/migration/V2__event_and_registration_lifecycle.sql
      db/migration/V3__staff_audit_and_notifications.sql
      templates/ticket-confirmed.html
    src/test/java/com/eventregistration/
  frontend/
    .env.example, index.html, package.json, package-lock.json, tsconfig.json, vite.config.ts
    src/
      App.tsx, main.tsx, index.css
      components/, features/, hooks/, services/, types/, utils/
```

The Spring Initializr backend was retained. The application class moved to the requested package, YAML replaced the original properties file, the POM gained ZXing, and the feature packages, migration, automated tests, demo launcher, and frontend are new.

## Database

| Table | Fields and relationships |
| --- | --- |
| `events` | UUID ID, title, description, venue, start, end, capacity, and publication status |
| `staff_users` | UUID ID, name, unique username, BCrypt password hash, and role |
| `checkin_history` | UUID ID, registration, undoing staff and time, previous check-in time and staff identity |
| `registrations` | UUID ID, event FK, name, normalized email, mobile, unique ticket code, status, registration time, check-in time, and staff FK |

One event can have many registrations. One staff member can check in many registrations. Foreign keys, a partial unique index on non-cancelled registrations by event and email, and row locks protect registration and check-in. Both confirmed and checked-in tickets use a spot. Timestamps use PostgreSQL `timestamptz` and the UI displays them in Asia/Manila with AM/PM. Row-level security and revoked client-role grants guard the tables exposed through Supabase's public schema. [Supabase RLS documentation](https://supabase.com/docs/guides/database/postgres/row-level-security)

## Run locally

Use JDK 21, Node.js 22.12 or later, npm, and a Supabase project. Maven is included through the wrapper.

1. Create the Supabase project `event-registration-qr-checkin`. Use the `postgres` database and `public` schema. In the Supabase connection dialog, use the **Session pooler** host and port **5432** for typical IPv4 development, or the direct database endpoint on an IPv6-capable network. [Supabase connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres)
2. From the workspace root, run `Copy-Item backend/.env.example backend/.env`. Fill in the backend-only settings below. The session pooler normally uses `postgres.<project-ref>`; the direct connection normally uses `postgres`. Alternatively, set the three variables in the process environment.
3. From the workspace root, run `./backend/scripts/Start-Demo.ps1` to start the backend with the dev profile and insert demo rows. For a normal startup without seeding, run `cd backend` followed by `./mvnw.cmd spring-boot:run`. For HTTP-based development without demo rows, use `./mvnw.cmd spring-boot:run '-Dspring-boot.run.profiles=dev'`.
4. In another terminal, run `cd frontend`, `npm ci`, and `npm run dev`. Open the URL printed by Vite, usually `http://localhost:5173`. The Vite proxy forwards `/api` to Spring Boot on port 8080. Set `BACKEND_PROXY_TARGET` in `frontend/.env` if the backend uses a different address.

| Backend environment variable | Value |
| --- | --- |
| `SUPABASE_DB_URL` | JDBC connection URL, for example `jdbc:postgresql://<session-pooler-host>:5432/postgres?sslmode=require` |
| `SUPABASE_DB_USERNAME` | Database user from the connection dialog |
| `SUPABASE_DB_PASSWORD` | Supabase database password |
| `SESSION_COOKIE_SECURE` | Defaults to true outside the dev profile |
| `DB_POOL_MAX_SIZE` | Maximum JDBC pool size. Defaults to 3 for the Supabase session pooler. Lower it when sharing a small session pool. |

Run Maven or the packaged JAR from `backend/` when using its `.env`. The file uses Java properties syntax. Process environment variables are convenient for passwords with properties escape characters. Flyway runs automatically before Hibernate validates the schema. Inspect startup logs for migration success. Use the JDBC migration owner, which needs permission to create tables in `public`. Keep credentials out of frontend configuration. The browser uses one origin via the Vite proxy, so cross-origin requests are unnecessary. A separately hosted build would need a same-origin `/api` reverse proxy, HTTPS, and SPA route fallback.

## Demo data

- **Cebu Dev Meetup 2026**, Ayala Center Cebu, Function Room 2, 30 seats. It starts at **9:00 AM** on the first seed date in Manila and ends at **12:00 AM** the following day. Register and test check-in on the initial seed date.
- **Cebu Design Systems Workshop**, Cebu IT Park, Studio Hall, **1:00–4:00 PM** seven days after the first seed date in Manila. It has 30 fictional confirmed registrations. Use it to test the Full state and off-day check-in.
- Development Organizer **`demo.staff`** with **`CebuDemo!2026`**, and Door Staff **`demo.door`** with **`CebuDoor!2026`**. Use a dedicated development Supabase project for demo accounts.

Running the demo launcher again safely reloads missing seed events and the staff account. Existing event dates, registrations, and check-ins remain as recorded. To get fresh relative dates after the seeded meetup ends, point the demo launcher at a fresh development Supabase project. Startup performs no data reset.

## REST API

| Method and path | Access and behavior |
| --- | --- |
| `GET /api/events` | Public published events, including past events marked Ended |
| `GET /api/events/{id}` | Public event details and capacity |
| `POST /api/events/{id}/registrations` | Public JSON `fullName`, `email`, `mobile`. Returns 201 with a ticket, 400 for field validation, or 409 for conflicts |
| `POST /api/tickets/lookup` | Public JSON `ticketCode`, `email`. Returns ticket or generic 404 |
| `GET /api/auth/csrf` | Public. Returns the CSRF token and header name |
| `POST /api/auth/login` | Public form-encoded `username`, `password`. Returns 204 or 401 |
| `GET /api/auth/session` | Staff session username or 401 |
| `POST /api/auth/logout` | Invalidates the session and returns 204 |
| `GET /api/staff/events` | Staff event selector, including ended events |
| `POST /api/staff/events/{id}/check-in` | Staff JSON `ticketCode`. Returns outcome, attendee name and timestamp when applicable |
| `GET /api/staff/events/{id}/attendees?search=` | All registration statuses, name/code search, and event totals |
| `POST /api/events/{id}/waitlist` | Public full-event form, returns a reference code and position |
| `POST /api/tickets/cancel` | Verifies code and email before cancelling an attendee's ticket |
| `POST /api/staff/events` | Create with title, description, venue, date, startTime, endTime, optional endDate, capacity, and status |
| `PUT /api/staff/events/{id}` | Update using the same fields |
| `POST /api/staff/events/{id}/publish`, `/close` | Publish a draft or close an event |
| `GET /api/staff/events/{id}/waitlist` | Current waitlist ordered by join time and UUID |
| `POST /api/staff/events/{id}/waitlist/promote` | Confirm the first attendee if capacity is available |
| `POST /api/staff/events/{id}/attendees/{code}/cancel` | Cancel an eligible confirmed or waitlisted entry |
| `POST /api/staff/events/{id}/attendees/{code}/undo-check-in` | Record an undo and return the ticket to Confirmed |
| `GET /api/staff/events/{id}/check-in/count` | Database-derived checked-in and active registration totals |
| `GET /api/staff/events/{id}/attendees.csv` | UTF-8 CSV export containing all statuses for one event |
| `GET /api/staff/dashboard` | Event statistics, capacity, and no-show counts |

Use the session cookie and send the CSRF token in the returned header for each POST or PUT. Fetch a fresh token after login or logout. Ticket lookup returns the current registration status. Confirmed and checked-in tickets include a QR PNG. A waitlisted entry returns its current position. The QR payload contains only the ticket code.

## Level 2 workflows

Only Published events appear publicly. Closing an event stops registrations and waitlist joins. Previously issued tickets remain retrievable and eligible for event-day check-in. Staff can edit capacity down to the confirmed and checked-in total.

Waitlisted attendees get a reference code and a current position. Staff promotion requires an available spot and follows registration timestamp, then UUID. Promotion keeps the reference code and activates its QR ticket. Registration, waitlisting, cancellation, capacity edits, promotion, check-in, and undo serialize on the event row.

Attendees cancel through ticket lookup using their code and email. Staff can cancel from Attendees. Checked-in tickets must be undone before cancellation. Cancelled rows remain historical, and the same email can register again. Cancellation leaves promotion to staff.

The dashboard distinguishes confirmed attendees awaiting check-in from checked-in attendees. No-shows appear after the event starts. Undo preserves the prior staff identity and timestamp in `checkin_history` and returns the registration to Confirmed. Staff counters reload from the API.

## Migration and CSV export

Flyway applies `V2__event_and_registration_lifecycle.sql` on the first Level 2 startup. It extends event and registration states, adds cancellation and promotion metadata, updates active-email uniqueness, indexes the waitlist, and creates `checkin_history`. Existing records are preserved.

To export, select an event under **Staff → Attendees** and select **Export CSV**. For Excel, use **Data → From Text/CSV**, select UTF-8 and comma delimiter, then use **Transform Data** to set **Mobile Number** to **Text** before loading. This preserves the leading zero. Formula prefixes in user values are escaped with an apostrophe. The timestamps use Manila time.

## Level 2 verification

See [LEVEL2_TEST_REPORT.md](LEVEL2_TEST_REPORT.md) for current results. To repeat the live API checks, start the app against a development Supabase project with the demo account and run `./backend/scripts/Test-Level2.ps1 -BaseUri http://localhost:8080`. The suite creates uniquely named fictional events and registrations and closes the test events at the end.

## Level 1 verification history

Run `./mvnw.cmd clean verify` from `backend/` and `npm run build` from `frontend/`. Backend tests use MockMvc and mocked repositories for API and business-rule coverage. A ZXing round-trip test decodes the generated image and compares the payload. The production frontend built successfully. A Chrome smoke test at 390 px and 1280 px exercised registration, validation, full-event display, ticket lookup, staff route protection, check-in, attendee search, and logout against temporary API fixtures. The build used JDK 23 with Java release 21 because JDK 21 was unavailable on this workstation.

| Level 1 acceptance check | Result |
| --- | --- |
| Register for Cebu Dev Meetup 2026 on a phone-sized screen | NOT TESTED live — 390 px Chrome fixture passed |
| Display a ticket with its QR code in the browser | NOT TESTED live — Chrome fixture rendered the ticket image |
| Decode the QR code to the correct ticket code | PASS — automated PNG decode |
| Refresh and retrieve a live ticket using code and email | Live API lookup passed. Browser refresh against the live API is NOT TESTED. |
| Incorrect lookup returns Ticket not found, with no ticket details | PASS — live API returned 404 for incorrect code and incorrect email |
| Duplicate normalized email blocked | PASS — live API rejected the same email in uppercase |
| Invalid email and 10-digit mobile show field errors | PASS — live API, MockMvc field errors, and Chrome form validation |
| Seeded full event displays Full and disables Register | PASS — live API reports Full, and the Chrome fixture verified the disabled button |
| Backend rejects registration for a full event | PASS — live API returned 409 for the full workshop |
| Unauthenticated staff URL redirects to sign-in | PASS — Chrome with a 401 API fixture |
| Unauthenticated staff API returns 401 | PASS — live API and MockMvc |
| Valid check-in returns attendee name | PASS in the service test. Live event-day verification was interrupted by midnight in Manila. |
| Repeat check-in returns original timestamp | PASS in the service test. Live event-day verification was interrupted by midnight in Manila. |
| Made-up ticket code returns Invalid ticket | PASS — live API and service test |
| Ticket from another event returns Invalid ticket | PASS — live API and service test |
| Off-day check-in is rejected | PASS — live API and service test using Manila date |
| Attendee and check-in totals match live PostgreSQL records | Live registration count and attendee search passed. Increment after live check-in is NOT TESTED. |
| PostgreSQL records persist after backend restart | PASS — the verification attendee and ticket lookup persisted after restarting the backend. |
| All pages work on desktop and mobile with the real backend | NOT TESTED — fixture smoke ran at 390 px and 1280 px |

Flyway applied the migration successfully on Supabase, Hibernate validated the schema, and the live event API returned both seeded events with the expected capacities. The Level 2 report records the latest live browser regression results. The demo dates are relative to initial seeding. Manual ticket entry is the Level 1 check-in workflow.

## Level 3 roles and APIs

Organizers manage events, attendees, waitlists, CSV exports, staff accounts, and audit logs. They can check in attendees and undo check-ins. Door Staff can select a non-draft event, scan or enter a ticket, and see the result and counter. The server returns 403 for authenticated users outside their role. Deactivation, a role change, or a password reset invalidates existing sessions. A transaction prevents deactivating or demoting the last active Organizer.

| Endpoint | Access and behavior |
| --- | --- |
| `GET /api/health` | Minimal public database readiness status |
| `GET /api/auth/session` | Returns username and current role for either staff role |
| `GET /api/staff/check-in/events` | Both roles. Returns only the event ID, title, and start time |
| `POST /api/staff/events/{id}/check-in`, `GET /api/staff/events/{id}/check-in/count` | Both roles |
| `GET /api/staff/accounts`, `POST /api/staff/accounts` | Organizer. List or create staff accounts |
| `PUT /api/staff/accounts/{id}` | Organizer. Update name, role, active state, or password |
| `GET /api/staff/audit` | Organizer. Parameters include page, search, action, staffId, eventId, from, and to |
| Other existing `/api/staff/**` routes | Organizer |

Flyway V3 retains the existing staff UUIDs and promotes the legacy STAFF role to Organizer. It adds active status and session version plus `audit_logs` and `notification_outbox`. Audit records carry staff and event foreign keys where applicable, target UUID, action, and timestamp. Public cancellations use an attendee actor without storing contact information or ticket tokens. An undo retains the prior check-in details in Level 2 history and records the corresponding action in the audit log.

## Camera, tickets, and concurrency

Open **Staff → Check-in**, select an event, then choose **Start camera**. Allow camera access on HTTPS or localhost. When multiple cameras are available, choose one in the camera selector. Hold the attendee QR in view until the result appears. After about two seconds the scanner is ready again. Remove a QR before presenting it again. You can stop the camera or enter a ticket manually at any time.

Issued tickets use a 128-bit SecureRandom value encoded as 32 hexadecimal characters after `EVT-`. The QR contains the ticket code only. Use **Copy code** for manual entry. Existing ticket codes remain valid and no credentials were rotated.

PostgreSQL transactions acquire the event row before evaluating capacity, duplicate status, eligibility, or waitlist position. Actions that also lock a registration use event-first order. The active-email and ticket-code unique indexes protect data integrity across processes. Undo and audit writes share the same transaction as the registration change. Use `node backend/scripts/test-level3.mjs http://localhost:8080` for live parallel HTTP requests against development PostgreSQL. It creates fictional fixtures with unique names.

| Setting | Default and behavior |
| --- | --- |
| `RATE_WINDOW_SECONDS` | 60-second fixed window |
| `RATE_LOGIN_LIMIT` | 40 login attempts per socket peer per window |
| `RATE_LOOKUP_LIMIT` | 120 ticket lookups or public cancellations per socket peer per window |
| `RATE_CHECKIN_LIMIT` | 180 check-ins per authenticated username per window |
| `ALLOWED_ORIGINS` | Comma-separated exact frontend origins. Leave empty when locally using the Vite proxy |
| `PORT` | Local default 8080. Render assigns the deployed port |
| `BOOTSTRAP_ORGANIZER_USERNAME`, `BOOTSTRAP_ORGANIZER_PASSWORD` | Temporary production setup values for creating the first non-demo Organizer |
| `APP_FRONTEND_URL` | Frontend origin used in ticket email links |

Limits return HTTP 429 and a Retry-After header. The app uses the direct socket peer and ignores forwarded IP headers. Through a shared reverse proxy, login and lookup can share the proxy's rate bucket. Keep one backend instance for the in-process rate limiter and session storage. Multiple instances require shared session and rate-limit storage.

## Mail sandbox

Set `MAIL_ENABLED=true` and configure `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`, and `APP_FRONTEND_URL` in the backend environment. Enter the SMTP credentials from a Mailtrap Email Sandbox inbox. For a free Render service, Mailtrap lists port 2525. Render blocks ports 25, 465, and 587 on its free services. [Mailtrap SMTP settings](https://docs.mailtrap.io/email-sandbox/setup) · [Render free service limits](https://render.com/docs/free) SMTP authentication and required STARTTLS default to true through `MAIL_SMTP_AUTH` and `MAIL_STARTTLS`. Never put these settings into Vercel's browser variables.

Confirmed registration and staff promotion queue one message per registration and notification type in the original transaction. The dispatcher reads committed jobs, retries transient failures up to five times, and skips already cancelled tickets. A message contains the Manila schedule, venue, ticket code, and ticket-lookup link. The attendee retains access to their ticket if delivery fails. SMTP acceptance followed by a crash before status persistence can lead to a repeated delivery. To run the loopback sandbox, build the JAR and run `node ./scripts/test-mail-local.mjs` from `backend/`.

## Deploy the existing GitHub repository

The repository is already on GitHub. This workflow uses Render for the backend, Vercel for the frontend, and the existing Supabase PostgreSQL database. Keep the deployed services on HTTPS and keep the first production deployment to one Render instance because sessions and rate limits are held in memory.

### 1. Render backend

Create a **Web Service** from the existing GitHub repository. Choose the Docker runtime, set the root directory to `backend`, use Dockerfile path `./Dockerfile` and build context `.` relative to that root, select branch `main`, and set the health check to `/api/health`. The root [Render Blueprint](render.yaml) provides the same service settings. The image builds the Maven JAR with Java 21 and runs it as an unprivileged user. Render supplies `PORT`; the application falls back to 8080 locally. [Render web services](https://render.com/docs/web-services)

| Render variable | Value |
| --- | --- |
| `SPRING_PROFILES_ACTIVE` | `prod` |
| `SUPABASE_DB_URL` | `jdbc:postgresql://<session-pooler-host>:5432/postgres?sslmode=require` |
| `SUPABASE_DB_USERNAME` | Session pooler username from Supabase, usually `postgres.<project-ref>` |
| `SUPABASE_DB_PASSWORD` | Database password, as a private Render environment variable |
| `ALLOWED_ORIGINS` | Exact HTTPS Vercel origin, for example `https://your-project.vercel.app`. Use a comma-separated list only for additional approved origins |
| `APP_FRONTEND_URL` | The public HTTPS Vercel origin used in ticket email links |
| `BOOTSTRAP_ORGANIZER_USERNAME` | Required on first startup when the target database has no active non-demo Organizer. Choose a new username of 3–40 letters, digits, dots, underscores, or hyphens |
| `BOOTSTRAP_ORGANIZER_PASSWORD` | Set an independent production secret of at least 12 characters and at most 72 UTF-8 bytes. Remove it after verifying the new account can sign in |
| `DB_POOL_MAX_SIZE` | Optional. Defaults to `3` |
| `RATE_WINDOW_SECONDS`, `RATE_LOGIN_LIMIT`, `RATE_LOOKUP_LIMIT`, `RATE_CHECKIN_LIMIT` | Optional. Defaults are respectively `60`, `40`, `120`, and `180` |
| `MAIL_ENABLED` | Optional. Defaults to `false` |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM` | Set privately when enabling mail. If using Mailtrap on Render Free, use its supported port `2525` |
| `MAIL_SMTP_AUTH`, `MAIL_STARTTLS`, `MAIL_POLL_MS` | Optional. Defaults are respectively `true`, `true`, and `5000` |

In Supabase, copy the host and username from **Connect → Session pooler**. Use the database password, with the password stored separately from the JDBC URL. Session mode on port 5432 supports typical IPv4 deployments. Flyway checks the existing `public` migration history on startup, applies only pending migrations, and Hibernate validates the schema. Keep V1–V3 unchanged. [Supabase Spring Boot connection guide](https://supabase.com/docs/guides/getting-started/quickstarts/spring-boot)

The `prod` profile reads Render environment variables. Local `.env` loading and demo seeding are confined to non-production profiles or the opt-in dev launcher. Production blocks both demo usernames and preserves their existing database records. The health endpoint returns only `{"status":"up"}` on HTTP 200 or `{"status":"unavailable"}` on HTTP 503.

### 2. Vercel frontend

1. After Render assigns its HTTPS hostname, replace `https://replace-with-your-render-service.onrender.com` in [frontend/vercel.json](frontend/vercel.json) with that hostname. Commit and push the configuration changes to the existing GitHub repository.
2. Import the repository into Vercel with **Root Directory** `frontend`, **Framework** Vite, **Install Command** `npm ci`, **Build Command** `npm run build`, and **Output Directory** `dist`.
3. **Vercel environment variables required: none.** The public Render hostname lives in the Vercel rewrite. Keep all database, SMTP, and bootstrap credentials in Render.
4. Confirm the assigned Vercel origin matches Render's `ALLOWED_ORIGINS` and `APP_FRONTEND_URL`, then redeploy Render if you changed them. The Vercel rewrite proxies `/api` through the frontend origin and preserves first-party, Secure, HttpOnly, SameSite=Lax session cookies. Spring Security still checks CSRF on state-changing requests. React Router deep links fall back to `index.html`. [Vercel rewrites](https://vercel.com/docs/routing/rewrites)

### 3. Verify after deploying

Open Render's `/api/health` and the same endpoint through Vercel. Both should return HTTP 200. Open and refresh a nested staff route over HTTPS, verify sign-in and sign-out, and check that a Door Staff session is denied Organizer pages. Use a fictional attendee to verify registration, QR lookup, and manual check-in. Test the camera on a supported phone and confirm registration and promotion email if mail is enabled. Keep hosting credentials out of the repository.

See [Level 1 regression results](LEVEL1_TEST_REPORT.md), [Level 2 acceptance](LEVEL2_TEST_REPORT.md), [Level 3 acceptance](LEVEL3_TEST_REPORT.md), and the [demo walkthrough](DEMO_WALKTHROUGH.md).
