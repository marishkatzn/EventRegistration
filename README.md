# QRegister — Event Registration with QR Check-in

QRegister lets attendees browse free events in Cebu, reserve a spot, and retrieve a QR ticket. Staff manage events and check attendees in.

**Level reached: Level 3 implemented.** The checklist below records what was verified and what is still pending.

## Tech stack

- **Frontend:** React, TypeScript, Vite, and Tailwind CSS
- **Backend:** Java 21, Spring Boot, Spring Security, Maven, and ZXing
- **Database:** Supabase PostgreSQL with Flyway migrations
- **Hosting:** Vercel frontend and Render backend
- **Email:** SMTP, with Mailtrap Email Sandbox for testing

## Setup and run locally

Install JDK 21 and Node.js 22.12 or later. Create a development Supabase project. In PowerShell, from the repository root:

```powershell
Copy-Item backend/.env.example backend/.env
```

In `backend/.env`, set `SUPABASE_DB_URL`, `SUPABASE_DB_USERNAME`, and `SUPABASE_DB_PASSWORD`. For the Supabase Session pooler, use a JDBC URL such as `jdbc:postgresql://<pooler-host>:5432/postgres?sslmode=require`.

Start the backend and load demo data from the repository root:

```powershell
.\backend\scripts\Start-Demo.ps1
```

Flyway applies the schema automatically. The script seeds up to 30 named fictional attendees for Cebu Dev Meetup 2026, a full workshop, and two staff accounts. A fresh meetup fills all 30 seats. To test a new registration, cancel a demo registration or raise the meetup capacity as Organizer. Running the script again preserves existing registrations and original event dates. For a backend startup without seeding, run `cd backend` and `.\mvnw.cmd spring-boot:run '-Dspring-boot.run.profiles=dev'`.

In a second terminal, from the repository root:

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Open `http://localhost:5173`. Vite proxies the API to the backend on port 8080.

### Demo staff login

Select **Staff Login** on the local site.

| Role | Username | Password |
| --- | --- | --- |
| Organizer | `demo.staff` | `CebuDemo!2026` |
| Door Staff | `demo.door` | `CebuDoor!2026` |

These seeded accounts are for local development. Production uses separately configured staff accounts.

### Optional email setup

Set `MAIL_ENABLED=true` and configure `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`, and `APP_FRONTEND_URL` in `backend/.env` locally or in the Render backend environment. For Mailtrap Sandbox, use `sandbox.smtp.mailtrap.io` on port `2525` with the inbox credentials. Register for an open event, then open the message in the sandbox. Keep credentials out of Git.

## Data model

| Table | What it stores |
| --- | --- |
| `events` | Title, venue, schedule, capacity, and publication status |
| `registrations` | Event, attendee details, unique ticket code, status, and staff actions |
| `staff_users` | Username, password hash, role, and active state |
| `checkin_history` | Undo records linked to the registration and staff member |
| `audit_logs` | Staff and attendee actions with timestamps and affected records |
| `notification_outbox` | Registration and promotion email jobs with delivery status and retry count |

One event has many registrations. Each registration can have check-in history and email jobs. A database constraint prevents multiple active registrations for the same event and email.

## Completed features

- **Level 1.** Public event browsing, capacity and validation checks, QR ticket generation, ticket lookup and printing, staff sign-in, manual check-in, and attendee search.
- **Level 2.** Event creation and editing, publication and closure, FIFO waitlist and promotion, cancellation, check-in undo, dashboard totals, and CSV export.
- **Level 3.** Camera scanning, Organizer and Door Staff roles, staff account management, audit logs, rate limits, and concurrency protection. Confirmation and promotion emails include the QR code and a lookup link that prefills the ticket code.

## Known limitations

- Camera scanning requires HTTPS or localhost and browser permission. Manual code entry is available.
- Check-in uses the event date in Asia/Manila.
- Mailtrap Sandbox captures messages in its test inbox. Attendee inbox delivery needs a live SMTP provider.
- Sessions and rate limits are held in memory. Multiple backend instances need shared storage.

## Acceptance Checklist

**PASS** — Successfully verified.

**FAIL (Unverified)** — Full acceptance testing has not yet been completed.

### Level 1

| Acceptance Check | Result |
| --- | --- |
| Register for Cebu Dev Meetup 2026 on a phone-sized screen and see a ticket with a QR code. | FAIL (Unverified) |
| Scan the QR with any phone QR app: it shows the same ticket code. | FAIL (Unverified) — Automated QR decoding passed |
| Refresh the browser, then find the ticket again with ticket code + email. | FAIL (Unverified) — API lookup passed |
| A wrong ticket code or wrong email shows "Ticket not found" and no details. | FAIL (Unverified) — API rejection passed |
| Register the same email twice for one event: the second attempt is blocked. | PASS |
| Submit the form with a bad email and a 10-digit mobile number: both show errors. | FAIL (Unverified) |
| Open the seeded full event: it shows "Full" and the Register button is disabled. | FAIL (Unverified) |
| Open a staff page while signed out: you are sent to the sign-in page. | FAIL (Unverified) |
| Check in a valid ticket: green "Checked in" with the name. | FAIL (Unverified) — Manual check-in API passed |
| Check in the same ticket again: yellow "Already checked in" with the first time. | FAIL (Unverified) — Repeat check-in API passed |
| Enter a made-up code, and a real code from a different event: both show "Invalid ticket". | FAIL (Unverified) — API rejection passed |
| The attendee list shows correct registered and checked-in totals. | PASS |

### Level 2

| Acceptance Check | Result |
| --- | --- |
| Create a Draft event: attendees cannot see it. Publish it: it appears. | FAIL (Unverified) |
| Try to save an event whose end time is before its start time: blocked. | FAIL (Unverified) |
| Try to lower capacity below the number registered: blocked with a message. | FAIL (Unverified) |
| Fill an event, then join the waitlist and see your position. | PASS |
| Scan a waitlisted ticket: "On waitlist — not confirmed". | FAIL (Unverified) |
| Cancel one confirmed registration: spots left goes up by 1; scanning it shows "Cancelled". | FAIL (Unverified) |
| Promote the first waitlisted person: they now check in successfully. | FAIL (Unverified) |
| Try to cancel a checked-in registration: blocked. | FAIL (Unverified) |
| Undo a check-in: the ticket can be checked in again, and the undo is recorded. | FAIL (Unverified) |
| Dashboard counts match the attendee list. CSV export opens correctly in Excel. | FAIL (Unverified) |

### Level 3

| Acceptance Check | Result |
| --- | --- |
| Scan a ticket from another phone's screen with the camera: correct result, then ready for the next scan. | FAIL (Unverified) |
| Two browsers register for the last spot at the same moment: only one gets it. | FAIL (Unverified) — API concurrency test passed |
| Two devices check in the same ticket at the same moment: only one says "Checked in". | FAIL (Unverified) — API concurrency test passed |
| Guess a sequential or edited ticket code: never valid. | PASS |
| Registration and waitlist-promotion emails arrive in the sandbox inbox with the QR or ticket link. | FAIL (Unverified) — Registration email received |
| Door staff cannot create or edit events; Organizer can. | PASS |
| The deployed link works on a phone over HTTPS, including the camera. | FAIL (Unverified) |

Run backend tests with `.\mvnw.cmd test` from `backend/` and check the frontend build with `npm.cmd run build` from `frontend/`. See the [demo walkthrough](DEMO_WALKTHROUGH.md) for the reviewer flow.
