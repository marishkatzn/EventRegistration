import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

const base = new URL(process.argv[2] ?? 'http://localhost:8080')
const api = base.origin + '/api'
const tag = randomUUID().slice(0, 10)
const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
const fixtures = []
const pass = label => console.log('PASS ' + label)

class Session {
  cookie = ''
  async fetch(path, init = {}) {
    const headers = new Headers(init.headers)
    if (this.cookie) headers.set('cookie', this.cookie)
    const response = await fetch(api + path, { ...init, headers, redirect: 'manual' })
    for (const cookie of response.headers.getSetCookie()) {
      if (cookie.startsWith('JSESSIONID=')) this.cookie = cookie.split(';')[0]
    }
    const text = await response.text()
    let data
    try { data = JSON.parse(text) } catch { data = text }
    return { status: response.status, data }
  }

  async prepare(path, data, method = 'POST') {
    const csrf = ok(await this.fetch('/auth/csrf'))
    const form = data instanceof URLSearchParams
    const headers = { [csrf.headerName]: csrf.token }
    if (data !== undefined) headers['content-type'] = form ? 'application/x-www-form-urlencoded' : 'application/json'
    return () => this.fetch(path, { method, headers, body: data === undefined ? undefined : form ? data : JSON.stringify(data) })
  }

  async post(path, data, method) {
    return (await this.prepare(path, data, method))()
  }

  async login(username, password) {
    status(await this.post('/auth/login', new URLSearchParams({ username, password })), 204)
    return ok(await this.fetch('/auth/session'))
  }
}

function status(response, expected) {
  assert.equal(response.status, expected, typeof response.data === 'object' ? response.data?.message : undefined)
  return response.data
}
const ok = response => status(response, 200)
const guest = new Session()
const other = new Session()
const organizer = new Session()
const door = new Session()
const { TEST_ORGANIZER_USERNAME: username, TEST_ORGANIZER_PASSWORD: password,
  TEST_DOOR_USERNAME: doorUsername, TEST_DOOR_PASSWORD: doorPassword } = process.env
if (!username || !password || !doorUsername || !doorPassword) {
  throw new Error('Set TEST_ORGANIZER_USERNAME, TEST_ORGANIZER_PASSWORD, TEST_DOOR_USERNAME, and TEST_DOOR_PASSWORD')
}

function eventPayload(title, capacity) {
  return { title: 'Level 3 ' + tag + ' ' + title, description: 'Fictional verification event', venue: 'Verification hall',
    date, startTime: '00:00', endTime: '23:59:59', capacity, status: 'PUBLISHED' }
}

async function event(title, capacity = 1) {
  const payload = eventPayload(title, capacity)
  const record = status(await organizer.post('/staff/events', payload), 201)
  fixtures.push(record.id)
  return { ...record, payload }
}

const registration = name => ({ fullName: 'Verification ' + name, email: tag + '-' + name + '@example.com', mobile: '09171234567' })
const ticket = async (id, name) => status(await guest.post('/events/' + id + '/registrations', registration(name)), 201)
const attendees = async id => ok(await organizer.fetch('/staff/events/' + id + '/attendees'))
const check = (session, id, code) => session.post('/staff/events/' + id + '/check-in', { ticketCode: code })
const undoPath = (id, code) => '/staff/events/' + id + '/attendees/' + code + '/undo-check-in'
const cancelPath = (id, code) => '/staff/events/' + id + '/attendees/' + code + '/cancel'
const lookup = (name, code) => guest.post('/tickets/lookup', { ticketCode: code, email: registration(name).email })
async function race(...tasks) {
  const send = await Promise.all(tasks.map(([session, path, data, method]) => session.prepare(path, data, method)))
  return Promise.all(send.map(request => request()))
}
const codes = responses => responses.map(response => response.status).sort((a, b) => a - b)

let staffFixture
try {
  assert.equal((await organizer.login(username, password)).role, 'ORGANIZER')
  assert.equal((await door.login(doorUsername, doorPassword)).role, 'DOOR_STAFF')
  pass('ROLE-LOGIN')
  status(await guest.fetch('/staff/accounts'), 401)
  for (const path of ['/staff/accounts', '/staff/events', '/staff/dashboard', '/staff/audit']) status(await door.fetch(path), 403)
  status(await door.post('/staff/events', eventPayload('Forbidden', 1)), 403)
  pass('ROLE-RESTRICTIONS')

  const last = await event('Last available spot')
  const path = '/events/' + last.id + '/registrations'
  const joined = await race([guest, path, registration('last-a')], [other, path, registration('last-b')])
  assert.deepEqual(codes(joined), [201, 409])
  assert.equal((await attendees(last.id)).registered, 1)
  pass('RACE-LAST-SPOT')

  const duplicate = await event('Duplicate email', 2)
  const duplicatePath = '/events/' + duplicate.id + '/registrations'
  const duplicateRow = registration('duplicate')
  const duplicates = await race([guest, duplicatePath, duplicateRow],
    [other, duplicatePath, { ...duplicateRow, email: duplicateRow.email.toUpperCase() }])
  assert.deepEqual(codes(duplicates), [201, 409])
  assert.equal((await attendees(duplicate.id)).attendees.length, 1)
  pass('RACE-DUPLICATE')

  const checkEvent = await event('Check-in race')
  status(await door.post('/staff/events/' + checkEvent.id, checkEvent.payload, 'PUT'), 403)
  status(await door.fetch('/staff/events/' + checkEvent.id + '/attendees.csv'), 403)
  status(await door.fetch('/staff/events/' + checkEvent.id + '/attendees'), 403)
  assert.ok(ok(await door.fetch('/staff/check-in/events')).some(row => row.id === checkEvent.id))
  const checkTicket = await ticket(checkEvent.id, 'check')
  const code = checkTicket.ticketCode
  assert.match(code, /^EVT-[0-9A-F]{32}$/)
  pass('SECURE-TOKEN')
  const checkPath = '/staff/events/' + checkEvent.id + '/check-in'
  const pair = (await race([door, checkPath, { ticketCode: code }],
    [organizer, checkPath, { ticketCode: code }])).map(ok)
  const first = pair.find(result => result.status === 'CHECKED_IN')
  const second = pair.find(result => result.status === 'ALREADY_CHECKED_IN')
  assert.ok(first && second)
  assert.equal(first.checkedInAt, second.checkedInAt)
  assert.equal((await attendees(checkEvent.id)).checkedIn, 1)
  assert.equal(ok(await door.fetch(checkPath + '/count')).checkedIn, 1)
  pass('RACE-CHECK-IN')
  status(await door.post(undoPath(checkEvent.id, code)), 403)
  pass('ROLE-DOOR-CHECK-IN')

  const organizerPeer = new Session()
  await organizerPeer.login(username, password)
  const undos = await race([organizer, undoPath(checkEvent.id, code)], [organizerPeer, undoPath(checkEvent.id, code)])
  assert.deepEqual(codes(undos), [204, 409])
  assert.equal((await attendees(checkEvent.id)).checkedIn, 0)
  pass('RACE-UNDO')

  for (const invalid of ['MADE-UP', 'EVT-00000000000000000000000000000001',
    code.slice(0, -1) + (code.endsWith('A') ? 'B' : 'A')]) {
    assert.equal(ok(await check(door, checkEvent.id, invalid)).status, 'INVALID_TICKET')
  }
  assert.equal(ok(await check(door, last.id, code)).status, 'INVALID_TICKET')
  const wrong = status(await lookup('wrong-email', code), 404)
  assert.equal(wrong.message, 'Ticket not found')
  assert.equal(wrong.attendeeName, undefined)
  pass('SECURE-REJECTION')

  const promoted = await event('Promotion race')
  const taken = await ticket(promoted.id, 'taken')
  const queuePath = '/events/' + promoted.id + '/waitlist'
  const queueFirst = status(await guest.post(queuePath, registration('queue-first')), 201)
  const queueNext = status(await other.post(queuePath, registration('queue-next')), 201)
  status(await guest.post('/tickets/cancel', { ticketCode: taken.ticketCode, email: registration('taken').email }), 200)
  const promotePath = '/staff/events/' + promoted.id + '/waitlist/promote'
  status(await door.post(promotePath), 403)
  assert.deepEqual(codes(await race([organizer, promotePath], [organizerPeer, promotePath])), [204, 409])
  assert.equal(ok(await lookup('queue-first', queueFirst.ticketCode)).status, 'CONFIRMED')
  assert.equal(ok(await lookup('queue-next', queueNext.ticketCode)).position, 1)
  assert.equal((await attendees(promoted.id)).registered, 1)
  pass('RACE-PROMOTION')

  const replace = await event('Cancellation and registration', 2)
  const old = await ticket(replace.id, 'old')
  await ticket(replace.id, 'remaining')
  const [cancel, addition] = await race([organizer, cancelPath(replace.id, old.ticketCode)],
    [guest, '/events/' + replace.id + '/registrations', registration('new')])
  status(cancel, 204)
  assert.ok(addition.status === 201 || addition.status === 409)
  const replaced = await attendees(replace.id)
  assert.equal(replaced.attendees.find(row => row.ticketCode === old.ticketCode).status, 'CANCELLED')
  assert.equal(replaced.registered, addition.status === 201 ? 2 : 1)
  pass('RACE-CANCEL-REGISTER')

  const capacity = await event('Capacity and registration', 2)
  await ticket(capacity.id, 'capacity-old')
  const competition = await race([organizer, '/staff/events/' + capacity.id, { ...capacity.payload, capacity: 1 }, 'PUT'],
    [guest, '/events/' + capacity.id + '/registrations', registration('capacity-new')])
  assert.equal(competition.filter(response => response.status === 409).length, 1)
  assert.equal(competition.filter(response => [200, 201].includes(response.status)).length, 1)
  const actual = await attendees(capacity.id)
  assert.equal(actual.capacity, actual.registered)
  pass('RACE-CAPACITY')

  const doorRace = await event('Cancellation and check-in')
  const doorTicket = await ticket(doorRace.id, 'cancel-door')
  const [cancellation, doorResult] = await race([organizer, cancelPath(doorRace.id, doorTicket.ticketCode)],
    [door, '/staff/events/' + doorRace.id + '/check-in', { ticketCode: doorTicket.ticketCode }])
  const state = (await attendees(doorRace.id)).attendees[0].status
  if (cancellation.status === 204) {
    assert.equal(ok(doorResult).status, 'CANCELLED')
    assert.equal(state, 'CANCELLED')
  } else {
    status(cancellation, 409)
    assert.equal(ok(doorResult).status, 'CHECKED_IN')
    assert.equal(state, 'CHECKED_IN')
  }
  pass('RACE-CANCEL-CHECK-IN')

  const password = randomUUID()
  staffFixture = status(await organizer.post('/staff/accounts',
    { username: 'verify-' + tag, name: 'Verification Staff', role: 'DOOR_STAFF', password }), 201)
  assert.equal(staffFixture.passwordHash, undefined)
  const staffSession = new Session()
  await staffSession.login(staffFixture.username, password)
  const putStaff = updates => organizer.post('/staff/accounts/' + staffFixture.id,
    { name: 'Verification Updated', role: 'DOOR_STAFF', active: true, ...updates }, 'PUT')
  ok(await putStaff({ role: 'ORGANIZER' }))
  status(await staffSession.fetch('/auth/session'), 401)
  assert.equal((await staffSession.login(staffFixture.username, password)).role, 'ORGANIZER')
  ok(await putStaff({ active: false }))
  status(await staffSession.fetch('/auth/session'), 401)
  status(await staffSession.post('/auth/login', new URLSearchParams({ username: staffFixture.username, password })), 401)
  pass('ROLE-MANAGEMENT')

  for (const [id, actions] of [[capacity.id, ['EVENT_CREATED', 'EVENT_PUBLISHED']],
    [promoted.id, ['REGISTRATION_CANCELLED', 'WAITLIST_PROMOTED']],
    [checkEvent.id, ['CHECKED_IN', 'CHECK_IN_UNDONE']]]) {
    const logs = ok(await organizer.fetch('/staff/audit?eventId=' + id)).entries
    for (const action of actions) {
      const matching = logs.find(row => row.action === action)
      assert.ok(matching?.actor && matching?.targetId && matching?.createdAt)
      assert.ok(!JSON.stringify(matching).includes(code))
      if (action === 'REGISTRATION_CANCELLED') assert.equal(matching.actor, 'Attendee')
    }
  }
  ok(await organizer.post('/staff/events/' + last.id, { ...last.payload, venue: 'Updated hall' }, 'PUT'))
  const edit = ok(await organizer.fetch('/staff/audit?eventId=' + last.id + '&action=EVENT_EDITED')).entries
  assert.ok(edit.some(log => log.actor === username && log.targetId === last.id))
  const staffLogs = ok(await organizer.fetch('/staff/audit?search=' + staffFixture.id)).entries
  assert.ok(staffLogs.some(log => log.action === 'STAFF_ROLE_UPDATED'))
  assert.ok(staffLogs.some(log => log.action === 'STAFF_DEACTIVATED'))
  pass('AUDIT-TRANSACTIONS')
} finally {
  if (staffFixture) {
    await organizer.post('/staff/accounts/' + staffFixture.id,
      { name: staffFixture.name, role: 'DOOR_STAFF', active: false }, 'PUT').catch(() => {})
  }
  for (const id of fixtures) await organizer.post('/staff/events/' + id + '/close').catch(() => {})
}

