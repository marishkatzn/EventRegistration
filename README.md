# QRegister — Event Registration with QR Check-in

QRegister is a web-based event registration system that allows attendees to browse free events in Cebu, reserve slots, join waitlists, and receive QR tickets. Staff can manage events, monitor registrations, and check in attendees.

**Live Website:** [https://qregister.vercel.app](https://qregister.vercel.app)

**Level Reached:** Level 3 — Completed and Deployed

**Acceptance Testing:** 29/29 Passed (100%)

## Tech Stack

| Component | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Backend | Java 21, Spring Boot, Spring Security, Maven |
| Database | Supabase PostgreSQL |
| Database Migration | Flyway |
| QR Code | ZXing |
| Email Service | SMTP, Mailtrap Email Sandbox |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |

## Setup and Run

### Deployed Application

Access the application at [https://qregister.vercel.app](https://qregister.vercel.app). No local installation is required.

### Local Development

**Prerequisites:** Java JDK 21, Node.js 22.12 or later, and a Supabase PostgreSQL database.

**1. Configure the backend**

From the repository root, run:

```powershell
Copy-Item backend/.env.example backend/.env
```

Configure the following variables in `backend/.env`:

```env
SUPABASE_DB_URL=your_database_jdbc_url
SUPABASE_DB_USERNAME=your_database_username
SUPABASE_DB_PASSWORD=your_database_password
```

**2. Start the backend and load seed data**

```powershell
.\backend\scripts\Start-Demo.ps1
```

The script starts the backend and loads sample events and fictional attendee registrations. Flyway automatically applies the database migrations.

Running the script again preserves existing registrations and original event dates.

To start the backend without loading seed data:

```powershell
cd backend
.\mvnw.cmd spring-boot:run '-Dspring-boot.run.profiles=dev'
```

**3. Start the frontend**

Open a separate terminal from the repository root:

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Open `http://localhost:5173`.

## Seeded Demo Events

QRegister includes seeded events and fictional participant data for demonstration and acceptance testing.

| Event | Seeded Data | Testing Purpose |
|---|---|---|
| Cebu Dev Meetup 2026 | Open event with sample attendees and available slots | Registration, QR tickets, ticket lookup, email confirmation, and check-in |
| Cebu Design Systems Workshop | Full-event scenario with 30 seeded confirmed participants | Capacity validation, waitlist registration, cancellation, and promotion |

### Cebu Dev Meetup 2026

- Event registration and input validation
- Duplicate registration prevention
- QR ticket generation, lookup, and printing
- Registration confirmation emails
- Manual and camera-based check-in

### Cebu Design Systems Workshop

- Full-event availability and disabled registration
- Waitlist registration and queue position
- Registration cancellation
- FIFO waitlist promotion
- Waitlist promotion emails

All seeded participants use fictional names and sample contact information for demonstration and testing purposes. Event availability may change as registrations are added or cancelled.

## Staff Login

Set the following on the Render backend under **Environment**. Use distinct usernames and private passwords. The old demo usernames are reserved.

| Role | Username variable | Password variable |
|---|---|---|
| Organizer | `BOOTSTRAP_ORGANIZER_USERNAME` | `BOOTSTRAP_ORGANIZER_PASSWORD` |
| Door Staff | `BOOTSTRAP_DOOR_USERNAME` | `BOOTSTRAP_DOOR_PASSWORD` |

The backend creates missing accounts on startup. To change an existing password, use **Staff Accounts** from an Organizer session. For local staff testing, use a development database with staff accounts already configured.

## Email Configuration

QRegister uses SMTP and Mailtrap Email Sandbox for registration confirmation and waitlist promotion emails.

Configure the following environment variables in `backend/.env`:

```env
MAIL_ENABLED=true
MAIL_HOST=sandbox.smtp.mailtrap.io
MAIL_PORT=2525
MAIL_USERNAME=your_mailtrap_username
MAIL_PASSWORD=your_mailtrap_password
MAIL_FROM=noreply@example.com
APP_FRONTEND_URL=http://localhost:5173
```

For deployment, configure these variables in Render and set `APP_FRONTEND_URL` to `https://qregister.vercel.app`.

Confirmation and promotion emails include ticket details, a QR code, and a ticket lookup link. Test emails can be viewed in the Mailtrap Sandbox inbox.

Database and SMTP credentials must be stored in environment variables and kept out of source code.

## Data Model

| Table | Description |
|---|---|
| `events` | Event details, schedule, venue, capacity, and publication status |
| `registrations` | Attendee information, unique ticket codes, and registration status |
| `staff_users` | Staff accounts, password hashes, roles, and active status |
| `checkin_history` | Check-in undo records and staff references |
| `audit_logs` | Recorded system and staff activities |
| `notification_outbox` | Email notification jobs, delivery status, and retries |

An event can have multiple registrations. Each registration can have associated check-in history and email notifications. Database constraints prevent duplicate active registrations for the same event and email address.

## Completed Features

### Level 1 — Core Registration

- Public event browsing
- Event registration and input validation
- Event capacity management
- QR ticket generation
- Ticket lookup and printing
- Staff authentication
- Manual ticket check-in
- Attendee search and registration totals

### Level 2 — Event Management

- Event creation, editing, publishing, and closing
- FIFO waitlist management and promotion
- Registration cancellation
- Check-in undo and history
- Dashboard statistics
- CSV attendee export

### Level 3 — Advanced Features

- Camera-based QR scanning
- Role-based access control for Organizer and Door Staff
- Staff account management
- Registration confirmation emails
- Waitlist promotion emails
- Audit logging
- Rate limiting
- Concurrent registration and check-in protection
- HTTPS deployment
- Responsive desktop and mobile interfaces

## Known Limitations

- Camera scanning requires HTTPS or localhost and browser camera permission.
- Manual ticket entry is available when camera scanning is unavailable.
- Check-in is restricted to the event date using the Asia/Manila time zone.
- Mailtrap Email Sandbox captures test emails instead of delivering them to actual attendee inboxes. Live email delivery requires a production email provider.
- Sessions and rate limits use in-memory storage. Multiple backend instances would require shared storage.

## Acceptance Checklist

**PASS** — The acceptance check was successfully completed.

**FAIL** — The acceptance check did not meet the expected result.

### Level 1

| Acceptance Check | Result |
|---|---|
| Register for Cebu Dev Meetup 2026 on a phone-sized screen and see a ticket with a QR code. | PASS |
| Scan the QR with any phone QR app: it shows the same ticket code. | PASS |
| Refresh the browser, then find the ticket again with ticket code + email. | PASS |
| A wrong ticket code or wrong email shows "Ticket not found" and no details. | PASS |
| Register the same email twice for one event: the second attempt is blocked. | PASS |
| Submit the form with a bad email and a 10-digit mobile number: both show errors. | PASS |
| Open the seeded full event: it shows "Full" and the Register button is disabled. | PASS |
| Open a staff page while signed out: you are sent to the sign-in page. | PASS |
| Check in a valid ticket: green "Checked in" with the name. | PASS |
| Check in the same ticket again: yellow "Already checked in" with the first time. | PASS |
| Enter a made-up code, and a real code from a different event: both show "Invalid ticket". | PASS |
| The attendee list shows correct registered and checked-in totals. | PASS |

### Level 2

| Acceptance Check | Result |
|---|---|
| Create a Draft event: attendees cannot see it. Publish it: it appears. | PASS |
| Try to save an event whose end time is before its start time: blocked. | PASS |
| Try to lower capacity below the number registered: blocked with a message. | PASS |
| Fill an event, then join the waitlist and see your position. | PASS |
| Scan a waitlisted ticket: "On waitlist — not confirmed". | PASS |
| Cancel one confirmed registration: spots left goes up by 1; scanning it shows "Cancelled". | PASS |
| Promote the first waitlisted person: they now check in successfully. | PASS |
| Try to cancel a checked-in registration: blocked. | PASS |
| Undo a check-in: the ticket can be checked in again, and the undo is recorded. | PASS |
| Dashboard counts match the attendee list. CSV export opens correctly in Excel. | PASS |

### Level 3

| Acceptance Check | Result |
|---|---|
| Scan a ticket from another phone's screen with the camera: correct result, then ready for the next scan. | PASS |
| Two browsers register for the last spot at the same moment: only one gets it. | PASS |
| Two devices check in the same ticket at the same moment: only one says "Checked in". | PASS |
| Guess a sequential or edited ticket code: never valid. | PASS |
| Registration and waitlist-promotion emails arrive in the sandbox inbox with the QR or ticket link. | PASS |
| Door staff cannot create or edit events; Organizer can. | PASS |
| The deployed link works on a phone over HTTPS, including the camera. | PASS |

### Acceptance Testing Summary

| Level | Total Checks | Passed | Failed | Pass Rate |
|---|---:|---:|---:|---:|
| Level 1 | 12 | 12 | 0 | 100% |
| Level 2 | 10 | 10 | 0 | 100% |
| Level 3 | 7 | 7 | 0 | 100% |
| **Total** | **29** | **29** | **0** | **100%** |

All required acceptance checks across Levels 1, 2, and 3 have passed.

## Running Tests

Run backend tests:

```powershell
cd backend
.\mvnw.cmd test
```

Verify the frontend build:

```powershell
cd frontend
npm.cmd run build
```

For the complete demonstration procedure, refer to the Demo Walkthrough.

---

**Project Status:** Level 3 completed, tested, and deployed.
