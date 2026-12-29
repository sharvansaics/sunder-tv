import http from 'node:http'
import os from 'node:os'
import fs from 'node:fs'
import {createHash, randomInt, randomBytes} from 'node:crypto'
import {fileURLToPath} from 'node:url'

const root = fileURLToPath(new URL('./site/', import.meta.url))
const local = process.argv.includes('--local')
const isCloud = !local && Boolean(process.env.RENDER || process.env.PORT)
const lan = Object.values(os.networkInterfaces()).flat().find(a => a && a.family === 'IPv4' && /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address))?.address
const host = local ? '127.0.0.1' : isCloud ? '0.0.0.0' : (lan || '127.0.0.1')
let port = Number(process.env.PORT || 8077)
const allowed = new Set('A D SPACE K J L F U E R ENTER ESCAPE T H M Q'.split(' '))
const mime = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  wasm: 'application/wasm',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  pck: 'application/octet-stream',
  ico: 'image/x-icon',
  txt: 'text/plain; charset=utf-8',
  json: 'application/json'
}

// PIN-keyed rooms. Supports both low-latency WebSocket (/ws) and HTTP SSE/POST fallback.
const rooms = new Map()
const failed = new Map()

function makePin() {
  for (let i = 0; i < 30; i++) {
    const code = String(randomInt(100000, 1000000))
    if (!rooms.has(code)) return code
  }
  return String(randomInt(100000, 1000000))
}

function encodeWsFrame(text) {
  const len = Buffer.byteLength(text)
  const offset = len < 126 ? 2 : len < 65536 ? 4 : 10
  const frame = Buffer.allocUnsafe(offset + len)
  frame[0] = 0x81
  frame[1] = offset === 2 ? len : offset === 4 ? 126 : 127
  if (offset === 4) frame.writeUInt16BE(len, 2)
  if (offset === 10) frame.writeBigUInt64BE(BigInt(len), 2)
  frame.write(text, offset)
  return frame
}

function sendToTv(room, obj) {
  const raw = JSON.stringify(obj)
  if (room.tvWs && !room.tvWs.destroyed) {
    try { room.tvWs.write(encodeWsFrame(raw)) } catch {}
  }
  if (room.tvSse && !room.tvSse.destroyed) {
    try { room.tvSse.write('data: ' + raw + '\n\n') } catch {}
  }
}

function sendToSocket(sock, obj) {
  if (sock?.writable) {
    try { sock.write(encodeWsFrame(JSON.stringify(obj))) } catch {}
  }
}

const closeFrame = Buffer.from([0x88, 0x00])
function closeSocket(socket) {
  if (!socket?.writable) return
  socket.end(closeFrame)
  // A sleeping peer may never complete its half of the close handshake.
  socket.setTimeout(1000, () => socket.destroy())
}

function attachWsDecoder(socket, onMessage, onClose) {
  let buf = Buffer.alloc(0)
  let closed = false
  const finish = () => {
    if (closed) return
    closed = true
    onClose?.()
  }
  socket.on('data', chunk => {
    if (closed) return
    buf = buf.length ? Buffer.concat([buf, chunk]) : chunk
    while (socket.writable && buf.length >= 2) {
      const opcode = buf[0] & 0x0f
      const masked = (buf[1] & 0x80) !== 0
      let len = buf[1] & 0x7f
      let offset = 2
      if (len === 126) {
        if (buf.length < 4) return
        len = buf.readUInt16BE(2)
        offset = 4
      } else if (len === 127) {
        if (buf.length < 10) return
        const big = buf.readBigUInt64BE(2)
        if (big > 8192n) { socket.destroy(); return }
        len = Number(big)
        offset = 10
      }
      if (len > 4096) { socket.destroy(); return }
      const frameEnd = offset + (masked ? 4 : 0) + len
      if (buf.length < frameEnd) return
      const payload = buf.subarray(frameEnd - len, frameEnd)
      if (masked) {
        for (let i = 0; i < len; i++) payload[i] ^= buf[offset + (i & 3)]
      }
      buf = buf.subarray(frameEnd)
      if (opcode === 0x8) { // close
        closeSocket(socket)
        finish()
        return
      }
      if (opcode === 0x9) { // ping -> pong
        const pong = Buffer.allocUnsafe(2 + payload.length)
        pong[0] = 0x8a
        pong[1] = payload.length
        payload.copy(pong, 2)
        try { socket.write(pong) } catch {}
        continue
      }
      if (opcode === 0x1) { // text
        onMessage(payload.toString('utf8'))
      }
    }
  })
  socket.on('close', finish)
  socket.on('end', () => { socket.end(); finish() })
  socket.on('error', finish)
}

function validateInput(msg) {
  const {keys, cut} = msg
  if (!Array.isArray(keys) || keys.length > 16 || !keys.every(k => allowed.has(k))) return null
  if (cut !== null && (!Array.isArray(cut) || cut.length !== 2 || !cut.every((n, i) => Number.isFinite(n) && n >= 0 && n <= [1280, 720][i]))) return null
  return {keys, cut}
}

function releasePad(room) {
  if (!room.peerId) return
  const pad = room.padWs
  room.padWs = null
  room.peerId = ''
  closeSocket(pad)
  sendToTv(room, {keys: [], cut: null, disconnect: true})
}

function closeRoom(room) {
  if (rooms.get(room.pin) !== room) return
  rooms.delete(room.pin)
  closeSocket(room.padWs)
  room.padWs = null
  room.tvSse?.end()
  closeSocket(room.tvWs)
}

setInterval(() => {
  const now = Date.now()
  for (const room of rooms.values()) {
    // 4.5s grace period prevents brief Wi-Fi spikes from pausing the game mid-jump.
    if (room.peerId && now - room.last > 4500) {
      releasePad(room)
    }
    if (now - room.created > 2 * 60 * 60 * 1000) {
      closeRoom(room)
      continue
    }
    if (room.tvSse && !room.tvSse.destroyed) {
      try { room.tvSse.write(': ping\n\n') } catch {}
    }
  }
  for (const [k, until] of failed) {
    if (until < now) failed.delete(k)
  }
}, 900).unref()

const server = http.createServer((req, res) => {
  const done = (n, msg = '', type = 'text/plain; charset=utf-8') => {
    res.writeHead(n, {'Content-Type': type, 'Cache-Control': 'no-store'})
    res.end(msg)
  }
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')

  const reqHost = req.headers.host || ''
  if (!isCloud && reqHost !== host + ':' + port && reqHost !== 'localhost:' + port && reqHost !== '127.0.0.1:' + port) {
    return done(403, 'Forbidden host')
  }

  const path = (req.url || '/').split('?')[0]
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim()
  const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http'
  const ownOrigin = proto + '://' + reqHost
  if (req.headers.origin && req.headers.origin !== ownOrigin) {
    return done(403, 'Origin mismatch')
  }

  res.setHeader('Cache-Control', 'no-store')

  if (path === '/healthz') {
    return done(200, JSON.stringify({sunder: 1, rooms: rooms.size, transport: 'ws+sse'}), 'application/json')
  }

  if (path === '/events' && req.method === 'GET') {
    req.socket.setNoDelay(true)
    const pin = makePin()
    const room = {pin, tvSse: res, tvWs: null, padWs: null, peerId: '', last: 0, created: Date.now()}
    rooms.set(pin, room)
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no'
    })
    sendToTv(room, {pin, origin: ownOrigin})
    res.on('close', () => closeRoom(room))
    return
  }

  if (path === '/input' && req.method === 'POST') {
    req.socket.setNoDelay(true)
    if ((failed.get(ip) || 0) > Date.now()) return done(403, 'Too many attempts')
    let raw = ''
    let overflow = false
    req.on('data', chunk => {
      if (raw.length + chunk.length > 1024) { overflow = true; return }
      raw += chunk
    })
    req.on('end', () => {
      if (overflow) return done(400, 'Payload too large')
      try {
        const msg = JSON.parse(raw)
        const code = msg.pin
        const cid = typeof msg.cid === 'string' && msg.cid.length >= 6 && msg.cid.length <= 64 ? msg.cid : ip
        if (typeof code !== 'string' || !/^[0-9]{6}$/.test(code)) return done(403, 'Invalid PIN')
        const room = rooms.get(code)
        if (!room) {
          failed.set(ip, Date.now() + 700)
          return done(404, 'Room not found')
        }
        if (room.peerId && cid !== room.peerId) {
          failed.set(ip, Date.now() + 700)
          return done(403, 'Controller already paired')
        }
        if (msg.unpair === true) {
          releasePad(room)
          return done(204)
        }
        const clean = validateInput(msg)
        if (!clean) return done(400, 'Invalid input')
        room.peerId = cid
        room.last = Date.now()
        sendToTv(room, clean)
        done(204)
      } catch {
        done(400, 'Bad JSON')
      }
    })
    return
  }

  if (!['GET', 'HEAD'].includes(req.method)) return done(405)
  const name = path === '/' ? 'index.html' : path === '/godot' ? 'game.html' : path === '/phone' ? 'phone.html' : path.slice(1)
  if (!/^(index\.html|sunder\.js|levels\.js|audio\.js|phone\.html|bridge\.js|qr\.js|credits\.txt|art\/[A-Za-z0-9_-]+\.(png|jpg|jpeg|webp)|game(\.[A-Za-z0-9-]+)+)$/.test(name) || !fs.existsSync(root + name)) {
    return done(404, 'Not found')
  }
  const length = fs.statSync(root + name).size
  if (name.startsWith('art/')) res.setHeader('Cache-Control', 'public, max-age=86400')
  res.writeHead(200, {
    'Content-Length': length,
    'Content-Type': mime[name.split('.').pop()] || 'application/octet-stream'
  })
  if (req.method === 'HEAD') return res.end()
  fs.createReadStream(root + name).pipe(res)
})

// Native RFC 6455 WebSocket upgrade for ultra-low-latency TV <-> Phone link (Nagle disabled).
server.on('upgrade', (req, socket) => {
  socket.on('error', () => socket.destroy())
  let url
  try { url = new URL(req.url || '/', 'http://localhost') }
  catch { socket.destroy(); return }
  if (url.pathname !== '/ws') { socket.destroy(); return }
  const key = req.headers['sec-websocket-key']
  if (!key) { socket.destroy(); return }
  socket.setNoDelay(true)
  const accept = createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\n' +
    'Connection: Upgrade\r\n' +
    'Sec-WebSocket-Accept: ' + accept + '\r\n\r\n'
  )

  const role = url.searchParams.get('role')
  const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http'
  const ownOrigin = proto + '://' + (req.headers.host || (host + ':' + port))

  if (role === 'tv') {
    const pin = makePin()
    const room = {pin, tvWs: socket, tvSse: null, padWs: null, peerId: '', last: 0, created: Date.now()}
    rooms.set(pin, room)
    sendToSocket(socket, {pin, origin: ownOrigin, transport: 'ws'})
    attachWsDecoder(socket, raw => {
      try {
        const msg = JSON.parse(raw)
        if (msg.ping) sendToSocket(socket, {pong: msg.ping})
      } catch {}
    }, () => closeRoom(room))
    return
  }

  if (role === 'pad') {
    const code = url.searchParams.get('pin') || ''
    const cid = url.searchParams.get('cid') || randomBytes(8).toString('hex')
    if (!/^[0-9]{6}$/.test(code)) {
      sendToSocket(socket, {err: 403, msg: 'Invalid PIN'})
      closeSocket(socket)
      return
    }
    const room = rooms.get(code)
    if (!room) {
      sendToSocket(socket, {err: 404, msg: 'No TV room found for that PIN.'})
      closeSocket(socket)
      return
    }
    if (room.peerId && room.peerId !== cid) {
      sendToSocket(socket, {err: 403, msg: 'Another phone is already paired.'})
      closeSocket(socket)
      return
    }
    closeSocket(room.padWs)
    room.peerId = cid
    room.padWs = socket
    room.last = Date.now()
    sendToSocket(socket, {ok: true, transport: 'ws'})
    sendToTv(room, {paired: true})

    attachWsDecoder(socket, raw => {
      if (room.padWs !== socket) return
      let msg
      try { msg = JSON.parse(raw) } catch { return }
      if (!msg || typeof msg !== 'object') return
      if (msg.ping) {
        room.last = Date.now()
        sendToSocket(socket, {pong: msg.ping})
        return
      }
      if (msg.unpair) {
        releasePad(room)
        return
      }
      const clean = validateInput(msg)
      if (!clean) return
      room.last = Date.now()
      sendToTv(room, clean)
    }, () => {
      if (room.padWs === socket) releasePad(room)
    })
    return
  }

  socket.destroy()
})

server.listen(port, host, () => {
  port = server.address().port
  const display = isCloud ? `http://localhost:${port}` : `http://${host}:${port}`
  console.log(`SUNDER TV (WebSocket + SSE) listening on ${display}\nTV      ${display}/\nPhone   ${display}/phone\nKeep this window open during play. Press Ctrl+C to stop.`)
})
