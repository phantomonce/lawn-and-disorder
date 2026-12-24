// Messages relayed through Firebase Realtime Database: works on any internet connection.
import { firebaseConfig } from '../firebase-config.js';
import { readMessage } from './code.js';

export const firebaseReady = () => !!(window.FIREBASE_CONFIG || firebaseConfig);

// Signed in without an account: Firebase gives this phone an anonymous id.
export async function openFirebase() {
  const [{ initializeApp, getApps }, auth, db] = await Promise.all([
    import('../../vendor/firebase/firebase-app.js'),
    import('../../vendor/firebase/firebase-auth.js'),
    import('../../vendor/firebase/firebase-database.js'),
  ]);
  const config = window.FIREBASE_CONFIG || firebaseConfig;
  const fresh = !getApps().length;
  const app = fresh ? initializeApp(config) : getApps()[0];
  const session = auth.getAuth(app);
  const database = db.getDatabase(app);
  // Test hook: local emulators instead of the live project.
  const emu = window.FIREBASE_EMULATOR;
  if (emu && fresh) {
    auth.connectAuthEmulator(session, `http://${emu.host}:${emu.auth}`, { disableWarnings: true });
    db.connectDatabaseEmulator(database, emu.host, emu.database);
  }
  const { user } = await auth.signInAnonymously(session);
  return { db, database, user, uid: user.uid };
}

export async function connectFirebase({ code, isHost, onMessage }) {
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('Could not reach Firebase. Check your internet connection.')), 20000));
  const { db, database } = await Promise.race([openFirebase(), timeout]);
  const room = db.ref(database, `rooms/${code}`);
  const host = db.child(room, 'host'), msgs = db.child(room, 'msgs');
  const existing = await Promise.race([db.get(host), timeout]);
  if (isHost && existing.exists()) throw new Error('That code is in use. Try again.');
  if (!isHost && !existing.exists()) throw new Error('No room with that code.');

  // Keys already there are old news.
  const old = new Set();
  (await db.get(msgs)).forEach(c => { old.add(c.key); });
  const mine = new Set();
  const stop = db.onChildAdded(msgs, snap => {
    const msg = !old.has(snap.key) && !mine.has(snap.key) && readMessage(snap.val());
    if (msg) onMessage(msg);
  }, console.error);

  // Re-mark the room every time the link comes back.
  let online = true;
  const mark = () => db.onDisconnect(host).remove().then(() => db.set(host, true)).catch(console.error);
  const stopLink = db.onValue(db.ref(database, '.info/connected'), snap => {
    online = !!snap.val();
    if (online && isHost) mark();
  });
  // An old, dead connection can time out late and delete the marker; put it back.
  const stopHost = isHost ? db.onValue(host, snap => { if (!snap.exists() && online) mark(); }) : () => {};

  return {
    send(msg) {
      // Shots queued while offline would all land at once on reconnect.
      if (!online && (msg.type === 'hit' || msg.type === 'shot')) return;
      const ref = db.push(msgs);
      mine.add(ref.key);
      db.onDisconnect(ref).remove();
      db.set(ref, JSON.stringify(msg)).catch(console.error);
      setTimeout(() => db.remove(ref).catch(() => {}), 10000);
    },
    close() {
      stop();
      stopLink();
      stopHost();
      // Give the goodbye message a moment to arrive.
      if (isHost) setTimeout(() => db.remove(host).catch(() => {}), 500);
    },
  };
}
