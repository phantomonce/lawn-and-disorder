# Camera FPS: design ("Lawn & Disorder"; approved 2026-12-22)

## Intent
A free phone game where friends run around a real space, indoors or outdoors, and "shoot" each other through the phone camera. The real world is the game world. It must install on Android and iPhone, and be built and published without a PC.

## Goals
- Camera view, first-person arms and gun, round red crosshair, and a small HUD for health, healing and ammo.
- Three modes: team vs team, free-for-all, co-op against virtual enemies.
- Join a match with a room code. Works on mobile data, Wi-Fi or a shared hotspot, and on a hotspot or Wi-Fi with no internet (Offline option). Works indoors and outdoors.

## Non-goals
App store release, accounts, voice chat, maps/GPS, play with no hotspot or Wi-Fi at all, anti-cheat, leaderboards.

## Constraints
- R0: no paid services.
- Publishing test builds to GitHub Pages was approved after each build step, in a new public repository.
- No iPhone is available for testing: iPhone support stays unproven.
- No PC: built in a cloud session, hosted on the owner's GitHub with GitHub Pages (free Pages needs a public repository). Nothing is published without the owner's yes at the time.
- Camera and motion sensors need HTTPS (Pages provides it) and a permission tap. iPhone has no vibration in web apps and installs through Safari: Share, Add to Home Screen.

## Approaches
| Approach | Trade-off |
|---|---|
| Firebase relay | Dependable on mobile data; needs a free Firebase project |
| Direct phone-to-phone (WebRTC, PeerJS public broker) | No setup; often fails on mobile data; no uptime guarantee |
| Native Android app | Rejected: iPhones must play |

**Chosen: both web options**, selectable when creating a room.

**Offline option (added on request):** phones on the same hotspot or Wi-Fi, no internet. They pair by scanning QR codes (host and joiner scan each other once), then connect directly (WebRTC). Needs internet once beforehand to install. Unproven until tested on phones.

## The game

### Screens
1. Start: name, Create or Join, and a safety note (watch where you run; play where a toy-gun game won't alarm anyone).
2. Lobby: host picks mode and connection; players see the room code and player list; colour scan; Start.
3. Match (landscape). If the phone stays in portrait (iPhone rotation lock), the game draws itself rotated so nobody gets stuck.
4. Results: downs for and against per player and team.

### Match screen
Only: full-screen camera, arms and gun (original art, recoil and reload animation), red circular crosshair, health and armour (bottom left), medkit button with count (beside health), ammo / reload button (bottom right), and a fire button above ammo. Short feedback flashes only: hit marker, red edge when damaged, "Down" countdown, heal progress ring. No timer, map or scoreboard.

### Numbers (starting values, all in one config file)
| Item | Value |
|---|---|
| Health | 100 |
| Armour | Starts at 0, max 100, takes damage before health, lost when down |
| Armour pickup | +25. Floating pickups (default) or printed QR card (menu setting) |
| Damage per hit | 20 |
| Fire rate | 4 shots per second |
| Magazine | 12, endless spare, 1.5 s reload |
| Medkits | 3 per life, +50 health, 3 s to use, cancelled by damage |
| Auto-heal | 2 health per second after 8 s without damage |
| Teammate heal | Aim at teammate and hold medkit button 3 s: +30 to them, costs 1 medkit. On a downed teammate it revives them with 30 |
| Down time | 10 s, then back with full health and medkits |
| Match length | 5 minutes |

Teammate heal works in team and co-op modes only.

### Hit detection
- The phone finds people in the camera picture on the device (MediaPipe object detector, "person" class). Pictures never leave the phone.
- A shot hits if the crosshair is inside a detected person's box, in the middle 60% of its width.
- **Two players:** any detected person counts as the other player.
- **3 to 6 players:** each player wears their own distinct shirt, bib or vest colour. In the lobby, another player aims at them and taps Scan, so the game learns the real colour in that light. In a match the colour under the crosshair's torso area is matched to a player; no confident match means a miss. Teams are chosen in the lobby.
- Detection alternates between a normal view and a zoomed view around the crosshair, to reach distant targets (added after the first phone test).
- Range and colour reliability depend on light and phone; they are tuned after a real-phone test. No distance is promised.

### Co-op mode
Computer-drawn drones appear around you (placed using the phone's motion sensors), fly closer and shoot you. You turn to find them and shoot them. Waves get harder. The team shares the wave progress and kill count, and can heal each other. The game ends when everyone is down at once or after 5 minutes.

Built: solo ("Drone defence") and two players; 3 or more waits for the colour scan. Wave 1 ends after 4 team kills, each later wave needs 2 more. A drone takes 40 damage. Teammate heal: hold the medkit button with the crosshair on your friend for 3 s (+30, costs one medkit, revives a downed friend with 30).

**Limit:** each phone places its own drones. Two players cannot see the same drone in the same real spot. (A web app cannot reliably share positions between phones.)

### Hunting mode (added after the first phone test)
The same detector, set to animals (bird, cat, dog, horse, sheep, cow, elephant, bear, zebra, giraffe). People never count. A hit shows the animal and a hit count. Solo for now. Small or fast birds will be hard to hit.

### Bug Hunt mode (added on request)
Drawn flies, mosquitoes, wasps and beetles stay around the player, placed by the phone's motion sensor. Turn to find them, shoot them; new ones appear. A small arrow points to the nearest when none is in view. No damage to the player. Solo.

### Armour pickups
- **Floating (default):** a vest icon appears around you about every 30 s; turn to it and hold the crosshair on it for 2 s.
- **QR card (toggle in the menu; host's choice applies to the match):** one fixed QR code, the same for every game, so a print can be reused forever. The menu shows it for printing or saving. Aim at it to collect +25. Extra copies work too. Each player waits 30 s before collecting again, so nobody can camp on a card. Turning the card option on turns floating pickups off.

## How it is built
- Plain JavaScript, HTML and CSS; no framework. Libraries and the detector model are stored in the repository.
- Installable web app: manifest, icons, service worker that caches the files to save data.
- Separate modules: camera, detector, colour match, game rules, co-op enemies, HUD/viewmodel, sound, connection.
- One connection interface (join, send, receive, leave) with two implementations: Firebase Realtime Database and PeerJS (host passes messages on).
- Each phone owns its own health. A shooter sends "hit on player X"; X applies it and broadcasts the new state. The host owns the match clock, mode, teams and co-op wave.
- A player who drops can rejoin with the same code and name. If the host leaves, the match ends.
- Firebase: The owner creates a free (Spark, no card) project and pastes its web config, which is not a secret. Database rules limit access to room data. Until then the Firebase option is shown greyed out.

## Platform rules (builder's calls, from the review)
- No friendly fire. Most downs wins. In co-op, shots at people do nothing. Co-op with 3+ players also needs the colour scan (for teammate healing). The lobby rejects a colour too close to one already taken. A co-op wave ends on the team's combined kills.
- The screen is kept awake. A dropped player, including the host, gets a 30 s grace period to reconnect before the match ends.
- Detection runs at a limited rate, on a crop around the crosshair to help range, with a CPU fallback.
- Direct mode has no relay server: if it cannot connect, the game says so and suggests Firebase or the same Wi-Fi.
- Firebase uses Anonymous Auth (free, no login screen) with database rules; the owner enables both during setup. Phones clean up old rooms.
- Players join by typing the room code (this works inside the installed iPhone app).

## Stage 2 (two players)
A duel for exactly two, any detected person counts. Both tap Ready, 5 minutes, most downs wins. Modes, teams and 3 to 6 players arrive with the colour scan.

## Face, armour and looks (added on request)
- An original retro-style face (top left) shows damage in four steps and reacts to being hit, kills, kill streaks (3+), reloading, healing, armour, 4+ misses in a row and a minute of doing nothing.
- Armour pickups are in duel and solo test: one is waiting at the start of each match.
- Arms and gun are rendered from a 3D model; sounds are computed in the browser.

## Testing
- Automated tests for rules (damage, healing, ammo, down, scoring) and colour matching.
- Browser tests with a fake camera feed and two players connected, using a local PeerJS server and the Firebase emulator; live services are checked on phones.
- Final check on the owner's real phones; this cloud session cannot test a real camera, motion sensors or mobile networks.

## Build order
1. Camera, HUD, gun, shooting and person detection (playable solo on one phone).
2. Two players over PeerJS, then Firebase.
3. Colours and teams for 3+, then free-for-all.
4. Co-op drones.

## Menu, operator and loadout (added after the second phone test)
Tabs: Play, Loadout, Operator, Setup, styled on the owner's tactical-shooter references (dark, red accent). Operator: male or female, three looks each, six skin tones; the face, hands and 3D figure all follow it. Loadout: carbine, SMG, marksman, shotgun; sight, fore grip, magazine, muzzle (no silencers), finish. Modes start on one tap.

## Left to the builder
Visual style, sounds, menu layout, file names, message format.
