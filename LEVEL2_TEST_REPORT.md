# Level 2 acceptance test report

Executed November 29, 2026 in Asia/Manila. The six baseline Maven tests passed before implementation. The final Maven verify passed all seven tests, including undo history arguments. The Vite production build passed. Flyway V2 applied to the configured Supabase database, and a read-only verification confirmed both migration versions and preserved Level 1 records. The live tests added fictional events and registrations without resetting the database.

**Results** — 72 PASS, 0 FAIL, 2 NOT TESTED. The first runs exposed PowerShell UTF-8 and Excel COM import setup issues. The final runs used explicit UTF-8 decoding and Excel's text-import engine.

| Test ID | Feature | Test Scenario | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- | --- |
| E01 | Event management | Create draft | Saved DRAFT with an ID | Live API assertion matched the expected response. | PASS |
| E02-LIST | Event management | Browse as attendee | Draft absent from public list | Live API assertion matched the expected response. | PASS |
| E02-DETAIL | Event management | Open draft directly as attendee | 404 | Live API assertion matched the expected response. | PASS |
| E03 | Event management | Publish draft | PUBLISHED | Live API assertion matched the expected response. | PASS |
| E04 | Event management | Find the published event | Public list and detail both expose the event | Live API assertion matched the expected response. | PASS |
| E05 | Event management | End before start | 400 | Live API assertion matched the expected response. | PASS |
| E06 | Event management | Capacity below one | 400 | Live API assertion matched the expected response. | PASS |
| E07 | Event management | Capacity below booked count | 409 | Live API assertion matched the expected response. | PASS |
| E08 | Event management | Register after closing | 409 | Live API assertion matched the expected response. | PASS |
| E08-WAITLIST | Event management | Join waitlist after closing | 409 | Live API assertion matched the expected response. | PASS |
| E-EDIT | Event management | Edit capacity and venue | Updated values returned | Live API assertion matched the expected response. | PASS |
| E-CLOSED-LOOKUP | Event management | Look up an issued closed-event ticket | Ticket still retrievable | Live API assertion matched the expected response. | PASS |
| W01 | Waitlist | Fill event | Confirmed registration makes event FULL | Live API assertion matched the expected response. | PASS |
| W02 | Waitlist | Join full event's waitlist | WAITLISTED with a reference and no QR | Live API assertion matched the expected response. | PASS |
| W03 | Waitlist | Join twice using different emails | Positions 1 and 2 | Live API assertion matched the expected response. | PASS |
| W04 | Waitlist | Rejoin with the same email | 409 | Live API assertion matched the expected response. | PASS |
| W05 | Waitlist | Check capacity with waiting entries | Only confirmed attendee uses capacity | Live API assertion matched the expected response. | PASS |
| W06 | Waitlist | Enter a waitlist reference at check-in | WAITLISTED | Live API assertion matched the expected response. | PASS |
| W07 | Waitlist | Check waitlist rejection text | On waitlist — not confirmed | Live API assertion matched the expected response. | PASS |
| W08 | Waitlist | Cancel a confirmed attendee | CANCELLED | Live API assertion matched the expected response. | PASS |
| W09 | Waitlist | Measure capacity after cancellation | One available spot | Live API assertion matched the expected response. | PASS |
| W10 | Waitlist | Promote from a queue of two | First attendee is promoted | Live API assertion matched the expected response. | PASS |
| W11 | Waitlist | Look up promoted registration | CONFIRMED | Live API assertion matched the expected response. | PASS |
| W12 | Waitlist | Retrieve promoted QR | PNG returned for the same reference code | Live API assertion matched the expected response. | PASS |
| W13 | Waitlist | Check in promoted attendee during event day | CHECKED_IN with attendee name | Live API assertion matched the expected response. | PASS |
| W14 | Waitlist | Retrieve second attendee after promotion | Position becomes 1 | Live API assertion matched the expected response. | PASS |
| W-LOOKUP | Waitlist | Look up a waiting attendee | Current position is returned | Live API assertion matched the expected response. | PASS |
| C01 | Cancellation | Cancel an owned ticket | CANCELLED without QR | Live API assertion matched the expected response. | PASS |
| C02 | Cancellation | Staff cancels a waiting attendee | CANCELLED with capacity unchanged | Live API assertion matched the expected response. | PASS |
| C03 | Cancellation | Cancel a confirmed ticket | Exactly one spot released | Live API assertion matched the expected response. | PASS |
| C04 | Cancellation | Check in with cancelled ticket | CANCELLED result | Live API assertion matched the expected response. | PASS |
| C05 | Cancellation | Attempt to cancel checked-in attendee | 409 | Live API assertion matched the expected response. | PASS |
| C06 | Cancellation | Attempt cancellation with wrong email | 404 | Live API assertion matched the expected response. | PASS |
| C07 | Cancellation | Register again after cancelling | New code and CONFIRMED | Live API assertion matched the expected response. | PASS |
| C08 | Cancellation | Repeat cancellation | No additional capacity released | Live API assertion matched the expected response. | PASS |
| D01 | Dashboard | Compare event capacity and totals to booked entries | Totals match | Live API assertion matched the expected response. | PASS |
| D02 | Dashboard | Compare confirmed and checked-in counts | Counts match distinct statuses | Live API assertion matched the expected response. | PASS |
| D03 | Dashboard | Compare waitlisted and cancelled counts | Counts match test records | Live API assertion matched the expected response. | PASS |
| D04 | Dashboard | Compare no-shows on started and future events | Started shows a count and future shows null | Live API assertion matched the expected response. | PASS |
| D05 | Check-in counter | Check in via staff API | Checked-in total increases | Live API assertion matched the expected response. | PASS |
| D06 | CSV | Export selected event | Correct filename, UTF-8 names, statuses, mobile text and escaped formula prefix | Live API assertion matched the expected response. | PASS |
| D07 | CSV | Import file in Microsoft Excel | Text import preserves leading zero | Local Microsoft Excel imported with UTF-8, comma delimiter, and Mobile Number as Text. Leading zero and accented name survived, and the formula-like name stayed text. | PASS |
| D08 | CSV | Export as an anonymous user | 401 | Live API assertion matched the expected response. | PASS |
| U01 | Undo check-in | Undo successful check-in | Undo succeeds | Live API assertion matched the expected response. | PASS |
| U02 | Undo check-in | Look up the undone ticket | CONFIRMED | Live API assertion matched the expected response. | PASS |
| U03 | Undo check-in | Query history for an undone ticket | Undo time, undoing staff and original check-in metadata recorded | SQL joined the history and both staff records and verified timestamps. | PASS |
| U04 | Undo check-in | Read counter after undo | Checked-in decreases and active count stays fixed | Live API assertion matched the expected response. | PASS |
| U05 | Undo check-in | Check in the same ticket again | CHECKED_IN | Live API assertion matched the expected response. | PASS |
| U06 | Undo check-in | Undo a confirmed ticket | 409 | Live API assertion matched the expected response. | PASS |
| L1-BROWSE | Level 1 regression | Browse public events | Published events shown | Live API assertion matched the expected response. | PASS |
| L1-NORMAL | Level 1 regression | Register for an available event | CONFIRMED | Live API assertion matched the expected response. | PASS |
| L1-QR | Level 1 regression | Generate and decode QR | PNG created and decoded ticket code matches | The live API returned PNG and the ZXing test decoded the original code. | PASS |
| L1-LOOKUP | Level 1 regression | Look up a ticket with matching credentials | Existing ticket returned | Live API assertion matched the expected response. | PASS |
| L1-LOOKUP-INVALID | Level 1 regression | Look up with incorrect email | 404 | Live API assertion matched the expected response. | PASS |
| L1-AUTH | Level 1 regression | Staff signs in | Authenticated session | Live API assertion matched the expected response. | PASS |
| L1-LOGOUT | Level 1 regression | Staff signs out | Session requires sign-in again | Live API assertion matched the expected response. | PASS |
| L1-MANUAL | Level 1 regression | Staff manually checks in a ticket | CHECKED_IN | Live API assertion matched the expected response. | PASS |
| L1-REPEAT | Level 1 regression | Check in twice | Same original timestamp | Live API assertion matched the expected response. | PASS |
| L1-INVALID | Level 1 regression | Use a made-up code | INVALID_TICKET | Live API assertion matched the expected response. | PASS |
| L1-WRONG-EVENT | Level 1 regression | Use a ticket for a different event | INVALID_TICKET | Live API assertion matched the expected response. | PASS |
| L1-ATTENDEES | Level 1 regression | List attendees and verify active count | Database-backed rows and totals | Live API assertion matched the expected response. | PASS |
| L1-DUP | Level 1 regression | Submit an existing email | 409 | Live API assertion matched the expected response. | PASS |
| L1-VALIDATION | Level 1 regression | Submit invalid email and 10-digit mobile | 400 | Live API assertion matched the expected response. | PASS |
| L1-FULL | Level 1 regression | Register for a full event | 409 | Live API assertion matched the expected response. | PASS |
| L1-UNAUTHORIZED | Level 1 regression | Open attendee API without signing in | 401 | Live API assertion matched the expected response. | PASS |
| L1-PERSIST | Level 1 regression | Read Level 1 data after the V2 migration | Existing registration retained | A read-only SQL query found the pre-upgrade registration after V2. | PASS |
| L1-OFF-DAY | Level 1 regression | Try a valid confirmed ticket outside its event date | UNAVAILABLE | Live lookup of an existing confirmed ticket after the Manila event day returned UNAVAILABLE. | PASS |
| B01 | Browser | Staff route and event management at desktop width | Sign-in redirect, create, publish, and close work | Chrome at 1280 px used the live API through Vite. | PASS |
| B02 | Browser | Register and look up QR ticket at phone width | Form validation, rendered QR, and subsequent lookup work | Chrome at 390 px rendered the PNG and retrieved it again after navigation. | PASS |
| B03 | Browser | Join a full event from its mobile detail page | Waitlist position shown and no QR | Chrome at 390 px showed position 1 and no QR. | PASS |
| B04 | Browser | Check in and undo in the browser | Counter changes from 0/1 to 1/1 and back to 0/1 | Chrome displayed both counter transitions from live API responses. | PASS |
| B05 | Browser | Load dashboard and waitlist | Actual data shown, promotion disabled while full | Chrome showed the fixture in the dashboard and disabled promotion while capacity was full. | PASS |
| M01 | Physical device | Scan ticket QR with a phone camera | Scanner returns ticket code | A physical scanner was unavailable. A ZXing decode ran separately. | NOT TESTED |
| M02 | Physical device | Exercise all screens on a physical phone | Forms and staff views usable by touch | Headless Chrome ran at 390 px and 1280 px. Physical touch testing remains pending. | NOT TESTED |

## Level 3 regression run

On November 29, 2026, the live Level 2 regression script passed 60 assertions against the Level 3 backend and Supabase. It covered event management, waitlisting, cancellation, dashboard and check-in totals, CSV authorization, and undo. The earlier Excel and physical-device results remain in the table above.

## Repeat the checks

1. Start the backend against a development Supabase project and the frontend with the instructions in [README](README.md). Run `./backend/scripts/Test-Level2.ps1 -BaseUri http://localhost:8080` from the project root for live API assertions.
2. In the browser, sign in as the demo staff user. Create a one-seat Draft event for today in Manila and publish it. On a phone-sized display, fill the seat, then join as a second attendee. Cancel the confirmed ticket through lookup, promote the first waitlisted attendee, and retrieve the promoted ticket with its original reference.
3. Check in the promoted ticket. Undo it from Check-in or Attendees and watch the counter decrease. Check in the same ticket again. Verify the dashboard totals and export the attendee CSV from Attendees.
4. In Excel, import the CSV as UTF-8 with comma delimiter and set Mobile Number to Text. On a physical phone, scan the QR and verify the code matches the ticket text. Exercise the form controls and horizontal attendee-table scrolling by touch.

## Implementation files

New backend files are the V2 migration, `EventRequest`, `RegistrationLifecycle`, `WaitlistController`, `DashboardController`, `DashboardService`, `CheckInCounter`, and `scripts/Test-Level2.ps1`. New frontend pages are `ManageEvents.tsx`, `Dashboard.tsx`, and `Waitlist.tsx`. The root test report is new.

Updated backend files include `Event`, `EventStatus`, `EventController`, `EventService`, `EventResponse`, the registration entity, enum, repository and service, the ticket controller, service and response, the attendee controller, service and response, the check-in controller, service and result, and the existing backend, registration and check-in tests.

Updated frontend files include `App.tsx`, `index.css`, `EventPicker.tsx`, event browsing, registration, ticket lookup, staff sign-in/navigation, check-in, attendee management, `useApi.ts`, `api.ts`, and `models.ts`. Setup, migration, API, and Excel instructions are in [README](README.md).
