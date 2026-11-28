# Level 1 regression report

Retested November 29, 2026 against the Level 3 Spring Boot application and the existing Supabase PostgreSQL database. See [Level 2 report](LEVEL2_TEST_REPORT.md) for the earlier desktop, mobile-width, and Excel record.

| Test ID | Scenario | Expected | Actual | Status |
| --- | --- | --- | --- | --- |
| L1-01 | Browse events and open details | Published events available | Live list and detail returned the fictional published event | PASS |
| L1-02 | Register valid attendee | Confirmed ticket | Live registration returned 201 and CONFIRMED | PASS |
| L1-03 | Generate QR | Decodes to ticket code | Live API returned PNG and ZXing unit test decoded the code | PASS |
| L1-04 | Retrieve ticket | Code and email required | Matching lookup succeeded. Incorrect lookup returned 404 | PASS |
| L1-05 | Invalid email and mobile format | Validation error | Invalid email and short mobile returned 400 | PASS |
| L1-06 | Duplicate and capacity checks | Rejected without exceeding capacity | Live validation and parallel PostgreSQL tests passed | PASS |
| L1-07 | Staff authentication | Protected session | Organizer and Door Staff signed in. Anonymous staff API returned 401 | PASS |
| L1-08 | Manual check-in on Manila event day | Checked in with attendee name | Live ticket returned CHECKED_IN | PASS |
| L1-09 | Repeat, invalid code, or wrong event | Distinct correct outcomes | Timestamp preserved, invalid and wrong-event codes rejected | PASS |
| L1-10 | Attendee management | Searchable rows and counts | Live API verified attendee rows and counts | PASS |
| L1-11 | Off-day rejection | Check-in unavailable | Previously verified against the persisted Level 1 fixture during Level 2 | PASS |
| L1-12 | Persist then restart | Prior registration remains | Verified during Level 1 restart and preserved after V2. Live Level 3 rerun preserved the schema | PASS |
| L1-13 | Physical phone scan and touch testing | QR decoded and controls usable | Physical phone unavailable. Desktop browser and phone-width results are tracked separately | NOT TESTED |
