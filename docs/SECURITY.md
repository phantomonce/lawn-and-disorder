# Security review, 23 Dec 2026 (app-security-guard)

The game is a static site with no server, no payments, no accounts, no uploads and no AI calls.

## Fixed
- **Other phone trusted:** message numbers are now limited and junk is ignored. One forged message could freeze the other player's game.
- **No Content-Security-Policy:** added to `index.html`.
- **Database rules:** messages can no longer be edited after sending, and room codes must have the game's format. These take effect only once `database.rules.json` is published in the Firebase console.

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
