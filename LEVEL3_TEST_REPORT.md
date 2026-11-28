# Level 3 acceptance test report

Test date: November 29, 2026 (Asia/Manila). The baseline passed seven Maven tests. The upgraded suite passed nine Maven tests. The Vite production build passed. Live checks used the existing Supabase PostgreSQL database with uniquely named fictional records. The concurrency runner passed all eight race assertions, and the Level 2 rerun passed 60 live API assertions. See the [Level 1 regression report](LEVEL1_TEST_REPORT.md) and [Level 2 report](LEVEL2_TEST_REPORT.md).

**47 PASS · 0 FAIL · 12 NOT TESTED.** Camera results identify virtual-camera and simulated permission tests. Hosted, physical-device, and external mail tests remain pending.

| Test ID | Feature | Scenario | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- | --- |
| C01 | Camera | Scan QR from another physical phone | Correctly decoded ticket | A second physical device is needed | NOT TESTED |
| C02 | Camera | Process recognized QR | Correct result and attendee | Chrome consumed a synthetic camera stream containing a live ticket QR and displayed Checked in and the attendee. | PASS |
| C03 | Camera | Resume after hold | Ready for next ticket after about two seconds | Chrome returned to Ready to scan and accepted the ticket again after it left and re-entered the frame. | PASS |
| C04 | Camera | Keep same QR in view | Only one request while continuous | Chrome network trace counted one POST while the same QR stayed in view. | PASS |
| C05 | Camera | Use manual entry | Manual code still works | Live backend verified manual entry; browser proof tracked in camera result | PASS |
| C06 | Camera | Deny camera permission | Readable error and manual fallback | Chrome simulated a NotAllowedError, rendered the permission message, and accepted manual input. | PASS |
| C07 | Camera | Scan on deployed HTTPS | Phone camera and check-in work | No hosted deployment | NOT TESTED |
| C08 | Camera | Scan cancelled, waiting, invalid, or other-event ticket | Status-specific message or invalid QR | Live manual/API status cases passed; these camera input variants need physical verification | NOT TESTED |
| R01 | Concurrency | Competing attendees enter final seat | Only one 201 and one 409 | Two independent HTTP requests received 201 and 409 | PASS |
| R02 | Concurrency | Count registrations after last-seat race | Capacity stays at one occupied seat | Supabase-backed attendee count was one | PASS |
| R03 | Concurrency | Staff submit same ticket in parallel | CHECKED_IN and ALREADY_CHECKED_IN | Organizer and Door Staff got distinct correct results | PASS |
| R04 | Concurrency | Read original check-in time and count | Time unchanged and exactly one checked in | Both timestamps matched and counter stayed one | PASS |
| R05 | Concurrency | Promote twice concurrently | Only one promotion uses available seat | 204 and 409, next attendee still first | PASS |
| R06 | Concurrency | Register same normalized email concurrently | One active row | One 201 and one 409; one row remained | PASS |
| R07 | Concurrency | Cancel and register concurrently | Final occupancy respects ordering | Confirmed/cancelled rows and capacity agreed | PASS |
| R08 | Concurrency | Reduce capacity while registering | One conflicting operation rejected | One operation succeeded and final capacity equaled booked count | PASS |
| R09 | Concurrency | Check in while cancelling | One coherent final state | Live result and stored status matched | PASS |
| R10 | Concurrency | Undo twice concurrently | One undo and conflict | 204 and 409, persisted checked-in count became zero | PASS |
| S01 | Ticket security | Generate a secure credential | 128-bit SecureRandom token | Inspected generator and checked live format and QR round-trip | PASS |
| S02 | Ticket security | Submit a sequential or made-up credential | Invalid ticket | Live check-in rejected both | PASS |
| S03 | Ticket security | Modify valid token or use another event | Invalid ticket | Live check-in rejected both | PASS |
| S04 | Ticket security | Pair a valid code with incorrect email | Generic 404 without ticket details | Live response contained Ticket not found and omitted attendee name | PASS |
| S05 | Rate limit | Exceed ticket lookup threshold | 429 and Retry-After | Filter test returned 429 and recovered after window reset | PASS |
| S06 | Rate limit | Exceed check-in threshold | 429 keyed by staff account | Filter test blocked exhausted staff and accepted a separate identity | PASS |
| S07 | Rate limit | Perform normal check-ins below quota | Successful requests | Live check-ins and counter operations succeeded | PASS |
| S08 | Rate limit | Exceed login threshold while supplying forwarded addresses | 429 keyed by actual socket peer | Filter test ignored spoofed forwarded addresses | PASS |
| M01 | Mail | Receive registration confirmation in external sandbox | Message in Mailtrap inbox | External credentials unavailable; local SMTP receipt passed | NOT TESTED |
| M02 | Mail | Verify email event details | Title, venue, schedule and Manila timezone | Loopback SMTP capture contained the expected details | PASS |
| M03 | Mail | Verify ticket instructions in email | Code and trusted ticket-lookup URL | Loopback capture verified both and API lookup passed | PASS |
| M04 | Mail | Receive promotion message in external sandbox | Promotion in Mailtrap inbox | External credentials unavailable; local promotion email passed | NOT TESTED |
| M05 | Mail | Reject registration or remain waitlisted | No confirmation delivery | Loopback SMTP observed no corresponding mail | PASS |
| M06 | Mail | Reject SMTP recipient after registration | Registration remains valid | SMTP rejection was observed and confirmed ticket lookup succeeded | PASS |
| M07 | Mail | Review secret handling | Credentials stay backend-only | Environment and backend configuration inspected; no configured mail credentials in source | PASS |
| A01 | Roles | Organizer signs in | ORGANIZER session | Live auth API returned ORGANIZER | PASS |
| A02 | Roles | Door Staff signs in | DOOR_STAFF session | Live auth API returned DOOR_STAFF | PASS |
| A03 | Roles | Organizer creates and edits an event | Authorized | Live create and update succeeded | PASS |
| A04 | Roles | Door Staff creates or edits an event | 403 | Both live writes returned 403 | PASS |
| A05 | Roles | Door Staff checks in and sees counter | Authorized | Live check-in race and counter succeeded | PASS |
| A06 | Roles | Door Staff exports attendee list | 403 | Live CSV request returned 403 | PASS |
| A07 | Roles | Door Staff opens organizer APIs | 403 | Live dashboard, accounts, audit, attendees, and undo denied | PASS |
| A08 | Roles | Organizer manages staff accounts | Create, change role, deactivate | Live account management, session revocation, and disabled login passed | PASS |
| A09 | Audit | Organizer searches audit logs | Matching records returned | Live search by target, event, and action passed | PASS |
| A10 | Audit | Create event | EVENT_CREATED persisted | Live filtered read returned audit entry | PASS |
| A11 | Audit | Edit event | EVENT_EDITED persisted | Live filtered read returned the Organizer and target | PASS |
| A12 | Audit | Cancel attendee registration | REGISTRATION_CANCELLED persisted | Live read attributed cancellation to Attendee | PASS |
| A13 | Audit | Promote waiting attendee | WAITLIST_PROMOTED persisted | Live filtered read returned promotion record | PASS |
| A14 | Audit | Check in attendee | CHECKED_IN persisted | Live filtered read returned check-in record | PASS |
| A15 | Audit | Undo check-in | CHECK_IN_UNDONE persisted | Live filtered read returned undo record | PASS |
| A16 | Audit | Inspect actor, target and timestamp | Correct metadata without QR token | Live records contained action, actor, UUID and time | PASS |
| D01 | Deployment | Deploy frontend to Vercel | Public HTTPS frontend | Vercel config prepared; account access unavailable | NOT TESTED |
| D02 | Deployment | Deploy backend to Render | Live HTTPS API | Docker and Render configuration prepared; hosting access unavailable | NOT TESTED |
| D03 | Deployment | Connect PostgreSQL | V3 schema and readiness | Live Supabase schema version 3 and health endpoint verified locally | PASS |
| D04 | Deployment | Connect frontend and backend | Same-origin API works | The Vite frontend communicated with the Supabase-backed API in Chrome. The hosted route remains untested. | PASS |
| D05 | Deployment | Check public HTTPS | Valid frontend and API HTTPS | No hosted URL | NOT TESTED |
| D06 | Deployment | Authenticate through production frontend | Secure first-party session | Production session configuration prepared, hosted flow unverified | NOT TESTED |
| D07 | Deployment | Use phone camera on hosted frontend | Camera permissions and successful scan | No hosted URL or physical phone access | NOT TESTED |
| D08 | Deployment | Configure hosting secrets | Environment values set privately | No hosting access | NOT TESTED |
| D09 | Deployment | Inspect frontend and build config for leaked secrets | No database or SMTP secrets | Backend-only configuration and Docker allowlist inspected | PASS |
| D10 | Deployment | Reviewer opens hosted application | Public reviewer URL | No hosted URL or GitHub remote connected | NOT TESTED |

## Reproduce and finish verification

- Run `./mvnw.cmd verify` from `backend/` and `npm run build` from `frontend/`.
- Start the dev app against a development Supabase project. Run `node backend/scripts/test-level3.mjs http://localhost:8080` and `./backend/scripts/Test-Level2.ps1 -BaseUri http://localhost:8080` from the root. These tests create fictional records and close test events.
- Run `node ./scripts/test-mail-local.mjs` from `backend/` after packaging. Configure a Mailtrap inbox separately, then confirm that both registration and promotion arrive there.
- On a supported physical phone over HTTPS, present a valid QR from a second screen. Also scan a cancelled and a waitlisted reference, an invalid QR, and a ticket for another event. Revoke camera permission and verify manual entry. Switch devices using the camera selector.
- Deploy with the [README instructions](README.md), then verify the HTTPS URL, nested route refresh, browser sign-in, Supabase, email, and role restrictions with the deployed services.

## Implementation files

| Area | New files and packages | Main updates |
| --- | --- | --- |
| Backend | `audit/AuditService`, `audit/AuditController`, `auth/StaffPrincipal`, `auth/StaffSessionFilter`, `auth/RequestLimits`, `config/HealthController`, `config/ProductionBootstrap`, `staff/StaffRole`, `staff/StaffAccountService`, `staff/StaffAccountController`, `notification/TicketNotifications`, `notification/EmailDispatcher` | Existing security, demo seed, session endpoint, event lifecycle, registrations, tickets, check-in, schema configuration, Maven dependencies, and error handling |
| Database and email | `V3__staff_audit_and_notifications.sql`, `templates/ticket-confirmed.html` | Staff role migration, active/security-version fields, audit table, persistent notification queue |
| Frontend | `CameraScanner.tsx`, `StaffAccounts.tsx`, `AuditLogs.tsx` | Staff gate, navigation, routes, check-in, ticket card, event picker, TypeScript models, CSS, Vite proxy, dependency lock |
| Deployment | `backend/Dockerfile`, `backend/.dockerignore`, `render.yaml`, `frontend/vercel.mjs` | Environment examples and production setup instructions |
| Tests and documentation | `RequestLimitsTest`, `test-level3.mjs`, `test-mail-local.mjs`, both new test reports, and `DEMO_WALKTHROUGH.md` | Existing backend tests, Level 2 regression report, and README |

