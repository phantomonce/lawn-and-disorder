# Security review, 23 Dec 2026 (app-security-guard)

The game is a static site with no server, no payments, no accounts, no uploads and no AI calls.

## Fixed
- **Other phone trusted:** message numbers are now limited and junk is ignored. One forged message could freeze the other player's game.
- **No Content-Security-Policy:** added to `index.html`.
- **Database rules:** messages can no longer be edited after sending, and room codes must have the game's format. Published to the live database on 23 Dec 2026 and checked.

## Passed
- No secret keys in the code or its history (the Firebase web config is public by design).
- Players' names are shown as plain text.
- Libraries are stored in the repository; there are no install-time packages.
- The saved offline copy holds no personal data.

## Known limits (no server to enforce them)
- A player can cheat by changing their own copy of the game.
- Anyone who guesses a live 4-character room code can join or disrupt that room. Firebase sign-in is anonymous.
- There is no rate limit on creating rooms or sending messages.
- GitHub Pages cannot send security headers, so another site could put the game in a frame.
- With the GPS radar switched on, a player's position goes to the other phone. Over Firebase, someone who guessed the live room code could read it too. Off by default.
- 3 to 6 players (checked 23 Dec 2026): names are shown as plain text; looks, scores, health, damage and positions from other phones are limited in `src/squadmatch.js`. Anyone with the room code is trusted as a player: a modified copy of the game could claim hits or change a shirt reading. Play with friends.
- Leaderboard (checked 23 Dec 2026): needs the new rules in `database.rules.json`. One line per anonymous phone id per board, only its owner can write it, it can only go up, name up to 16 characters, score a whole number under a fixed limit, no other fields; rooms stay as before. Names are shown as plain text and only posted if the player ticks the box.
- **Accepted limit:** a score cannot be proved without a paid server. Someone who edits the game, or scripts new anonymous ids, can post false or rude entries up to the limit. Remove them in the Firebase console. Keep the project on the free plan.
- Privacy (checked 24 Dec 2026): the detection library sent usage figures to `odml.pa.googleapis.com` from its worker, which the page's security policy does not cover. Blocked in `src/detect-worker.js`; the page policy now allows only the two Firebase sign-in addresses at Google. Check this again when MediaPipe is updated.
- Leaderboard entries can be deleted by their owner (needs the updated `database.rules.json`).
