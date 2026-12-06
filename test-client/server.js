// Small manual-test server for lan-peer-node.
//
//   node test-client/server.js
//   open http://localhost:4100/#role=board
//   open http://localhost:4100/#role=player
//
// Mounts the signaling relay, serves the browser JS and a tiny page
// that lets you take either side of the WebRTC data channel. No
// gameplay — the only payload is a timestamped {type:'buzz'} message.

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const lanPeer = require('..');

const PORT = Number(process.env.PORT || 4100);

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Everyone joins the room they declared in socket.io auth. We don't
// care about passphrases here; this host is a dev tool, not a game.
io.use((sock, next) => {
  const room = (sock.handshake.auth && sock.handshake.auth.room) || 'TEST';
  sock.data.room = String(room);
  sock.join(sock.data.room);
  next();
});

lanPeer.mount(io, { roomOf: (s) => s.data && s.data.room });

app.use('/lan-peer', express.static(path.join(__dirname, '..', 'browser')));
app.use('/', express.static(__dirname));

server.listen(PORT, () => {
  console.log(`lan-peer-node test client listening on http://localhost:${PORT}`);
  console.log(`  board: http://localhost:${PORT}/#role=board`);
  console.log(`  player: http://localhost:${PORT}/#role=player`);
});
