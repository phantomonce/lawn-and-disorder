// The online high-score boards, kept in the same free Firebase database as the match rooms.
import { openFirebase } from './firebase.js';
import { BOARDS, cleanName, topList } from '../scores.js';

const within = promise => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('Could not reach the leaderboard. Check your internet connection.')), 15000))]);

// Takes this phone's lines off the boards, then removes its anonymous sign-in.
export async function forgetMe() {
  const { db, database, uid, user } = await within(openFirebase());
  for (const board of Object.keys(BOARDS)) await within(db.remove(db.ref(database, `boards/${board}/${uid}`)));
  await within(user.delete());
}

// Each phone has one line per board, and it can only go up.
export async function postScore(board, name, score) {
  if (!Object.hasOwn(BOARDS, board) || !Number.isInteger(score) || score < 1 || score > BOARDS[board].max) return false;
  const { db, database, uid } = await within(openFirebase());
  const line = db.ref(database, `boards/${board}/${uid}`);
  const old = (await within(db.get(line))).val();
  if (old && old.score >= score) return false;
  await within(db.set(line, { name: cleanName(name), score, at: db.serverTimestamp() }));
  return true;
}

export async function topScores(board) {
  const { db, database, uid } = await within(openFirebase());
  const snap = await within(db.get(db.query(db.ref(database, `boards/${board}`), db.orderByChild('score'), db.limitToLast(20))));
  return topList(board, snap.val(), uid);
}
