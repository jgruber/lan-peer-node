# lan-peer-node

The Node implementation of `lan-peer`: a tiny Socket.IO + WebRTC layer
that lets a LAN-local peer (typically the big-screen display of a game)
act as the authoritative judge of latency-sensitive events (buzz-in
races, "first correct guess" windows), with graceful per-player
fallback to the Socket.IO server when a WebRTC data channel can't be
established.

The protocol is implementation-agnostic — a future `lan-peer-python`
sibling can serve the same browser JS at the same URL (`/lan-peer/…`)
so a Python game picks up fairness without porting.

This is a private workspace package. No npm, no community support,
no stability guarantees.

## Shape

- **Topology**: one board, N players. Asymmetric. Not a mesh.
- **Signaling**: through the host app's existing Socket.IO server.
  No STUN/TURN. ICE picks host (LAN) candidates.
- **Transport**: WebRTC `RTCDataChannel`, `ordered: false, maxRetransmits: 0`
  (UDP-like). Falls back to Socket.IO when a channel can't open.
- **Authority**: the board stamps `Date.now()` on arrival and forwards
  that timestamp to the server; the server treats it as the race time.
- **Opinionated**: the player client auto-connects on load, auto-falls-back
  on failure. Games call `send(obj)` and don't care which transport
  carried it.

## Server

```js
const { mount } = require('lan-peer/server');

mount(io, {
  roomOf: (socket) => socket.data.room,   // how to find a socket's room
});
```

Adds signaling events only. Does not inspect SDP. Does not know about
games.

## Browser — board

```html
<script src="/lan-peer/lan-peer-board.js"></script>
<script>
  const peer = LanPeer.board(sock);
  peer.on('message', (fromSocketId, msg, meta) => {
    // meta: { transport: 'rtc', receivedAt: performance.now() }
  });
  peer.on('peerState', (socketId, state) => { /* 'connecting'|'open'|'closed'|'failed' */ });
</script>
```

## Browser — player

```html
<script src="/lan-peer/lan-peer-player.js"></script>
<script>
  const peer = LanPeer.player(sock, {
    mode: 'prefer',            // 'off' | 'prefer' | 'require'
    timeoutMs: 2500,
    fallbackEmit: (msg) => sock.emit('player:buzz', msg),
    onTransportChange: (t) => { /* 'ws' | 'rtc' */ },
  });

  // Transport-agnostic send. Returns the transport that carried it:
  //   'rtc'  — data channel
  //   'ws'   — Socket.IO fallback
  //   'blocked' — mode==='require' and no data channel
  peer.send({ type: 'buzz' });
</script>
```

## Not in v0.1

- Host-side UI mode toggle (off/prefer/require)
- Multiple boards in one room (first board wins; others are ignored)
- STUN/TURN config
- Re-handshake on ICE restart
- Any upstream publishing
