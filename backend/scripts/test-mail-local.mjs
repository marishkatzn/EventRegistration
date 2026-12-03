import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'

const { TEST_ORGANIZER_USERNAME: username, TEST_ORGANIZER_PASSWORD: password } = process.env
if (!username || !password) throw new Error('Set TEST_ORGANIZER_USERNAME and TEST_ORGANIZER_PASSWORD')

const port = Number(process.env.MAIL_TEST_APP_PORT ?? 18088)
const api = 'http://localhost:' + port + '/api'
const messages = []
const rejected = []
const sockets = new Set()
const smtp = createServer(socket => {
  sockets.add(socket)
  socket.on('close', () => sockets.delete(socket))
  socket.setEncoding('utf8')
  let pending = '', data = [], receiving = false, address = ''
  const reply = line => socket.write(line + '\r\n')
  reply('220 local-sandbox')
  socket.on('data', chunk => {
    pending += chunk
    for (let end; (end = pending.indexOf('\r\n')) >= 0;) {
      const line = pending.slice(0, end)
      pending = pending.slice(end + 2)
      if (receiving) {
        if (line === '.') {
          messages.push({ address, mime: data.join('\r\n') })
          data = []
          receiving = false
          reply('250 accepted by local sandbox')
        } else data.push(line)
      } else if (/^(EHLO|HELO|MAIL FROM|RSET|NOOP)/i.test(line)) reply('250 local-sandbox')
      else if (/^RCPT TO:/i.test(line)) {
        address = line.match(/<([^>]+)>/)?.[1] ?? ''
        if (address.startsWith('reject-')) {
          rejected.push(address)
          reply('550 intentionally rejected by local sandbox')
        } else reply('250 recipient accepted')
      } else if (line === 'DATA') {
        receiving = true
        reply('354 end with a dot')
      } else if (line === 'QUIT') {
        reply('221 goodbye')
        socket.end()
      } else reply('502 unsupported')
    }
  })
})
await new Promise((done, fail) => {
  smtp.once('error', fail)
  smtp.listen(0, '127.0.0.1', done)
})
const backend = spawn('java', ['-jar', 'target/backend-0.0.1-SNAPSHOT.jar', '--server.port=' + port,
  '--spring.profiles.active=dev', '--spring.datasource.hikari.maximum-pool-size=2', '--debug=false'], {
  env: { ...process.env, MAIL_ENABLED: 'true', MAIL_HOST: '127.0.0.1', MAIL_PORT: String(smtp.address().port),
    MAIL_SMTP_AUTH: 'false', MAIL_STARTTLS: 'false', MAIL_USERNAME: '', MAIL_PASSWORD: '',
    MAIL_FROM: 'events@example.com', APP_FRONTEND_URL: 'https://events.example.com', MAIL_POLL_MS: '200' },
  windowsHide: true,
  stdio: ['ignore', 'pipe', 'pipe'],
})
let started = false
backend.stdout.on('data', chunk => {
  if (String(chunk).includes('Started BackendApplication')) started = true
})
backend.stderr.resume()
const waitFor = async (predicate, label) => {
  for (let i = 0; i < 400; i++) {
    try { const result = await predicate(); if (result) return result } catch {}
    if (backend.exitCode !== null) throw new Error('Test backend stopped during ' + label)
    await delay(200)
  }
  throw new Error('Timed out: ' + label + (started ? '' : ' (backend startup incomplete)'))
}

let cookie = ''
async function call(path, method = 'GET', body, headers = {}) {
  const response = await fetch(api + path, { method, body, headers: { cookie, ...headers }, signal: AbortSignal.timeout(15000) })
  for (const value of response.headers.getSetCookie()) if (value.startsWith('JSESSIONID=')) cookie = value.split(';')[0]
  return { status: response.status, value: (response.headers.get('content-type') ?? '').includes('json')
    ? await response.json() : await response.text() }
}
async function send(path, payload) {
  const csrf = (await call('/auth/csrf')).value
  const form = payload instanceof URLSearchParams
  return call(path, 'POST', form ? payload : JSON.stringify(payload), {
    [csrf.headerName]: csrf.token, 'content-type': form ? 'application/x-www-form-urlencoded' : 'application/json',
  })
}
const expected = (result, code) => { assert.equal(result.status, code, result.value?.message); return result.value }
const tag = randomUUID().slice(0, 10)
const local = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
const event = title => ({ title, description: 'Fictional mail test', venue: 'Sandbox Hall', date: local,
  startTime: '00:00', endTime: '23:59:59', status: 'PUBLISHED', capacity: 1 })
const attendee = name => ({ fullName: 'Sandbox ' + name, email: name + '-' + tag + '@example.com', mobile: '09171234567' })
const mimeText = mime => mime.replace(/=\r?\n/g, '').replace(/=([a-f0-9]{2})/gi,
  (_, hex) => String.fromCharCode(Number.parseInt(hex, 16)))
const events = []
try {
  await waitFor(async () => (await call('/health')).status === 200, 'Supabase connection')
  expected(await send('/auth/login', new URLSearchParams({ username, password })), 204)
  const confirmedEvent = expected(await send('/staff/events', event('SMTP verification ' + tag)), 201)
  events.push(confirmedEvent.id)
  const path = '/events/' + confirmedEvent.id
  const first = attendee('first')
  const ticket = expected(await send(path + '/registrations', first), 201)
  assert.equal(ticket.emailQueued, true)
  const message = await waitFor(() => messages.find(row => row.address === first.email), 'registration email')
  const body = mimeText(message.mime)
  assert.ok(body.includes(confirmedEvent.title) && body.includes('Sandbox Hall') && body.includes('Asia/Manila'))
  assert.ok(body.includes('https://events.example.com/tickets#code=' + ticket.ticketCode))
  assert.match(body, /src="cid:ticket-qr"/i)
  assert.match(message.mime, /Content-Type: image\/png/i)
  assert.match(message.mime, /filename="?ticket-qr\.png/i)
  console.log('PASS local SMTP confirmation content and retrieval instructions')

  const rejectedReg = attendee('no-confirmation')
  expected(await send(path + '/registrations', rejectedReg), 409)
  const queued = attendee('queue')
  const reference = expected(await send(path + '/waitlist', queued), 201)
  assert.equal(reference.status, 'WAITLISTED')
  await delay(800)
  assert.equal(messages.some(row => row.address === queued.email || row.address === rejectedReg.email), false)
  console.log('PASS waitlisted and failed registrations do not send confirmation')
  expected(await send('/tickets/cancel', { email: first.email, ticketCode: ticket.ticketCode }), 200)
  expected(await send('/staff/events/' + confirmedEvent.id + '/waitlist/promote'), 204)
  const promotion = await waitFor(() => messages.find(row => row.address === queued.email), 'promotion email')
  assert.ok(mimeText(promotion.mime).includes('Your waitlist spot is confirmed'))
  assert.ok(mimeText(promotion.mime).includes(reference.ticketCode))
  assert.match(promotion.mime, /filename="?ticket-qr\.png/i)
  console.log('PASS local SMTP promotion message uses the existing reference')

  const failureEvent = expected(await send('/staff/events', event('SMTP failure verification ' + tag)), 201)
  events.push(failureEvent.id)
  const fail = attendee('reject-smtp')
  const saved = expected(await send('/events/' + failureEvent.id + '/registrations', fail), 201)
  await waitFor(() => rejected.includes(fail.email), 'SMTP rejection')
  const persisted = expected(await send('/tickets/lookup', { ticketCode: saved.ticketCode, email: fail.email }), 200)
  assert.equal(persisted.status, 'CONFIRMED')
  assert.equal(messages.filter(row => row.address === first.email).length, 1)
  console.log('PASS SMTP failure preserves registration and ticket lookup')
  expected(await send('/tickets/cancel', { email: fail.email, ticketCode: saved.ticketCode }), 200)
} finally {
  for (const id of events) await send('/staff/events/' + id + '/close').catch(() => {})
  backend.kill()
  backend.stdout.destroy()
  backend.stderr.destroy()
  backend.unref()
  for (const socket of sockets) socket.destroy()
  smtp.close()
}

