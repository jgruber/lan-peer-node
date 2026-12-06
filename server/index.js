/*
 * lan-peer signaling relay.
 *
 * Mounts on an existing Socket.IO server, adds four events, interprets no
 * payloads. SDP and ICE candidates flow through unchanged, routed by
 * {room, target socket id}. The host app's existing Socket.IO handlers
 * still own join / auth / state broadcasting.
 *
 * Events (all namespaced `lanpeer:`):
 *   lanpeer:registerBoard   (none, cb)             — this socket wants to be the board for its room
 *   lanpeer:unregisterBoard (none, cb)             — opposite
 *   lanpeer:listBoards      (none, cb)             — ack returns { ok, boards: [socketId] }
 *   lanpeer:signal          ({ to, kind, data })   — relayed verbatim to {to}
 *
 * Emitted toward clients:
 *   lanpeer:boardAvailable  ({ boardId })
 *   lanpeer:boardGone       ({ boardId })
 *   lanpeer:signal          ({ from, kind, data })
 */

function mount(io, opts = {}) {
  const roomOf = opts.roomOf || ((socket) => socket.data && socket.data.room);

  // room -> Set<socketId>. Multiple boards per room are allowed but
  // players pick the first one; secondary boards get no traffic for now.
  const boardsByRoom = new Map();

  function registerBoard(socket) {
    const room = roomOf(socket);
    if (!room) return { ok: false, error: 'not_in_room' };
    let set = boardsByRoom.get(room);
    if (!set) { set = new Set(); boardsByRoom.set(room, set); }
    if (set.has(socket.id)) return { ok: true, already: true };
    set.add(socket.id);
    io.to(room).emit('lanpeer:boardAvailable', { boardId: socket.id });
    return { ok: true };
  }

  function unregisterBoard(socket) {
    const room = roomOf(socket);
    if (!room) return;
    const set = boardsByRoom.get(room);
    if (!set || !set.has(socket.id)) return;
    set.delete(socket.id);
    io.to(room).emit('lanpeer:boardGone', { boardId: socket.id });
    if (!set.size) boardsByRoom.delete(room);
  }

  io.on('connection', (socket) => {
    socket.on('lanpeer:registerBoard', (_, cb) => {
      const r = registerBoard(socket);
      if (typeof cb === 'function') cb(r);
    });

    socket.on('lanpeer:unregisterBoard', (_, cb) => {
      unregisterBoard(socket);
      if (typeof cb === 'function') cb({ ok: true });
    });

    socket.on('lanpeer:listBoards', (_, cb) => {
      const room = roomOf(socket);
      if (!room) return cb && cb({ ok: false, boards: [] });
      const set = boardsByRoom.get(room);
      cb && cb({ ok: true, boards: set ? [...set] : [] });
    });

    socket.on('lanpeer:signal', (msg) => {
      // Relay only. No inspection. Both ends have already been through the
      // host app's own auth/join flow.
      if (!msg || !msg.to || !msg.kind) return;
      const target = io.sockets.sockets.get(msg.to);
      if (!target) return;
      // Same-room check so a signal can't be used to probe other rooms.
      const srcRoom = roomOf(socket);
      const dstRoom = roomOf(target);
      if (!srcRoom || srcRoom !== dstRoom) return;
      target.emit('lanpeer:signal', { from: socket.id, kind: msg.kind, data: msg.data });
    });

    socket.on('disconnect', () => {
      unregisterBoard(socket);
    });
  });

  return {
    // For tests / introspection.
    boardsFor(roomCode) {
      const set = boardsByRoom.get(roomCode);
      return set ? [...set] : [];
    },
  };
}

module.exports = { mount };
