// Direct phone-to-phone over WebRTC; the free PeerJS broker only introduces the phones.
// Every connector returns { send(object), close() } and calls onMessage(object).
import { loadScript } from './code.js';

const HELP = 'Could not connect directly. Try the same Wi-Fi or hotspot, or another connection type.';
const PREFIX = 'lawn-disorder-';

export async function connectPeer({ code, isHost, onMessage, options = window.PEER_OPTIONS }) {
  if (!window.Peer) await loadScript(new URL('../../vendor/net/peerjs.min.js', import.meta.url).href);
  const conns = new Map();   // one per other phone, newest wins
  let closed = false, settled = false, redial = null, done = () => {};
  const peer = new window.Peer(isHost ? PREFIX + code : undefined, options);

  const wire = conn => {
    conn.on('open', () => {
      conns.get(conn.peer)?.close();
      conns.set(conn.peer, conn);
      done();
    });
    conn.on('data', msg => {
      // The host passes messages between guests.
      if (isHost) conns.forEach(c => c !== conn && c.open && c.send(msg));
      onMessage(msg);
    });
    conn.on('close', () => {
      if (conns.get(conn.peer) !== conn) return;
      conns.delete(conn.peer);
      if (!isHost) again();
    });
    conn.on('error', console.error);
  };

  const linked = () => [...conns.values()].some(c => c.open);

  function dial() {
    if (closed || peer.destroyed || linked()) return;
    const conn = !peer.disconnected && peer.connect(PREFIX + code, { reliable: true });
    if (conn) wire(conn);
    else again();
  }
  function again() {
    if (closed) return;
    clearTimeout(redial);
    redial = setTimeout(dial, 2000);
  }

  const close = () => { closed = true; clearTimeout(redial); peer.destroy(); };

  // Once, not on every 'open': the broker link can reopen many times.
  if (isHost) peer.on('connection', wire);

  await new Promise((resolve, reject) => {
    const fail = message => { clearTimeout(timer); close(); reject(new Error(message)); };
    const timer = setTimeout(() => fail(HELP), 20000);
    done = () => { if (settled) return; settled = true; clearTimeout(timer); resolve(); };
    peer.on('error', e => {
      console.error(e);
      // After setup a broker error must not take down a connection that still works.
      if (settled) { if (!isHost && !linked()) again(); return; }
      if (e.type === 'peer-unavailable') fail('No room with that code.');
      else if (e.type === 'unavailable-id') fail('That code is in use. Try again.');
      else fail(HELP);
    });
    peer.on('open', () => (isHost ? done() : dial()));
  });
  peer.on('disconnected', () => !closed && setTimeout(() => !closed && !peer.destroyed && peer.disconnected && peer.reconnect(), 2000));

  return { send: msg => conns.forEach(c => c.open && c.send(msg)), close };
}
