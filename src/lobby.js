// The "play a friend" screens: connect, wait for both to be ready, show the result.
import { createMatch } from './match.js';
import { createSquadMatch } from './squadmatch.js';
import { colourName, MAX_PLAYERS } from './colour.js';
import { loadCharacter } from './character.js';
import { createFace } from './face.js';
import { roomCode, playerId } from './net/code.js';
import { connectPeer } from './net/peer.js';
import { connectFirebase, firebaseReady } from './net/firebase.js';
import { hostOffline, joinOffline } from './net/offline.js';
import { drawQR, scanQR } from './qr.js';
import { startCamera, stopCamera } from './camera.js';
import { gunStats, loadLoadout } from './loadout.js';
import { waveFor } from './drones.js';
import { geo } from './geo.js';

const $ = id => document.getElementById(id);

const TYPES = { duel: ['1 v 1 · Duel', 'Duel'], coop: ['2 players · Co-op', 'Co-op'], ffa: ['3 to 6 · Free-for-all', 'Free-for-all'], teams: ['3 to 6 · Team vs team', 'Teams'] };
const TEAMS = ['Red team', 'Blue team'];
const isSquad = type => type === 'ffa' || type === 'teams';
const el = (tag, props) => Object.assign(document.createElement(tag), props);

// app: { loadDetector(), scanShirt(name), feed(text), enterFullscreen(), keepAwake(), release(), startMatch(match), endMatch(), damaged() }
export function createLobby(app) {
  let gameType = Object.hasOwn(TYPES, localStorage.getItem('type')) ? localStorage.getItem('type') : 'duel';
  let kind = 'duel', scanNote = '', match = null, offline = false, net = null, timer = null, attempt = 0, detectorOK = false, detectorError = '', linkLost = false, pending = null;
  const scanVideo = $('scan-video');
  const status = text => { $('lobby-status').textContent = text; };
  const show = id => {
    for (const s of ['lobby', 'results']) $(s).hidden = s !== id;
    if (id === 'menu') app.menu.show(); else app.menu.hide();
  };

  // Three to six players: who is here, their shirts, teams, and the host's start button.
  function renderSquad() {
    const all = [match.me, ...match.players.values()];
    $('players').replaceChildren(...all.map(p => {
      const li = el('li');
      const colour = p.sig ? `${colourName(p.sig)} shirt` : 'shirt not scanned';
      li.append(el('span', { textContent: `${p.name}${p === match.me ? ' (you)' : ''} · ${match.mode === 'teams' ? `${TEAMS[p.team]} · ` : ''}${colour}${p.ready ? ' · ✔ ready' : ''}`, className: match.mode === 'teams' ? `team${p.team}` : '' }));
      if (p !== match.me) {
        const b = el('button', { textContent: p.sig ? 'Rescan' : 'Scan', disabled: !detectorOK });
        b.addEventListener('click', () => scanPlayer(p));
        li.append(b);
      }
      return li;
    }));
    $('team-pick').hidden = match.mode !== 'teams';
    for (const [i, b] of [...$('team-pick').children].entries()) b.classList.toggle('on', match.me.team === i);
    const waiting = match.waitingFor();
    $('start').hidden = !match.isHost || match.phase === 'playing';
    $('start').disabled = !!waiting;
    $('ready').hidden = !!detectorError ? false : all.length < 2;
    $('ready').disabled = !detectorError && (match.me.ready || !detectorOK);
    $('ready').textContent = detectorError ? 'Retry download' : !detectorOK ? 'Loading…' : match.me.ready ? 'You are ready' : 'Ready';
    status(detectorError || scanNote || (waiting || (match.isHost ? 'Everyone is ready. Start when you like.' : 'Waiting for the host to start…')));
  }

  async function scanPlayer(player) {
    app.enterFullscreen();   // while this still counts as a tap
    const current = match;
    $('lobby').hidden = true;
    const sig = await app.scanShirt(player.name);
    // The match may have started, or been left, while we were aiming.
    if (match !== current || match.phase === 'playing') return;
    const taken = sig && match.scanned(player.id, sig);
    scanNote = !sig ? '' : taken ? `${player.name}'s shirt is too close to ${taken}'s. One of them needs another colour.` : '';
    show('lobby');
    render();
  }

  function render() {
    if (!match) return;
    const squad = isSquad(kind);
    $('start').hidden = true;
    $('team-pick').hidden = true;
    if (squad) return renderSquad();
    const who = p => `${p.name} ${p.ready ? '✔ ready' : ''}`;
    $('players').replaceChildren(...[match.me, match.other].filter(Boolean)
      .map(p => Object.assign(document.createElement('li'), { textContent: who(p) })));
    if (linkLost) {
      $('ready').hidden = true;
      status('Connection lost. Tap Leave and pair again.');
      return;
    }
    $('ready').hidden = !match.other && !detectorError;
    $('ready').disabled = !detectorError && (match.me.ready || !detectorOK);
    $('ready').textContent = detectorError ? 'Retry download' : !detectorOK ? 'Loading…' : match.me.ready ? 'Waiting for your friend…' : 'Ready';
    if (detectorError) status(detectorError);
    else if (match.other && match.phase === 'lobby') { $('pairing').hidden = true; status(`Connected · ${match.mode === 'coop' ? 'Co-op' : 'Duel'}. Tap Ready.`); }
    else if (!match.other && net) status(offline ? 'Your friend left. Tap Leave and pair again.' : 'Waiting for your friend to join…');
  }

  function onEvent(event, extra) {
    if (event === 'start') { scanNote = ''; show(null); app.startMatch(match); }
    if (event === 'feed') app.feed(extra);
    if (event === 'damaged') app.damaged();
    if (event === 'healed') app.healed();
    if (event === 'full') { leave(); $('status').textContent = isSquad(kind) ? `That room already has ${MAX_PLAYERS} players.` : 'That room already has two players.'; }
    if (event === 'end') {
      app.endMatch();
      const r = match.result, coop = match.mode === 'coop';
      $('board').hidden = !isSquad(kind);
      $('coop-score').hidden = !coop;
      if (isSquad(kind)) return showBoard(r);
      $('result-title').textContent = r.reason === 'left' ? 'Your friend left' : r.reason === 'lost' ? 'Connection lost'
        : coop ? (r.reason === 'wiped' ? 'Squad wiped' : 'You held out!')
        : r.scored > r.conceded ? 'You win!' : r.scored < r.conceded ? 'You lose' : 'Draw';
      $('result-score').textContent = coop
        ? `Wave ${waveFor(r.kills + r.theirKills).wave} · drones destroyed: you ${r.kills}, ${r.opponent || 'your friend'} ${r.theirKills}`
        : `You downed ${r.opponent || 'your friend'} ${r.scored} × · you were downed ${r.conceded} ×`;
      if (coop) app.coopOver(r.kills + r.theirKills);
      show('results');
    }
  }

  // The scoreboard: everyone's look, downs they scored, times they went down.
  function showBoard(r) {
    const [red, blue] = r.teams, mine = r.standings.find(s => s.id === r.me);
    $('result-title').textContent = r.reason === 'lost' ? 'Connection lost'
      : r.mode === 'teams' ? (red === blue ? 'Draw' : `${TEAMS[red > blue ? 0 : 1]} wins`)
      : r.standings[0].id === r.me ? 'You win!' : `${r.standings[0].name} wins`;
    $('result-score').textContent = r.mode === 'teams' ? `Red ${red} · ${blue} Blue. You scored ${mine.scored}.` : `You scored ${mine.scored} and were downed ${mine.downs} ×`;
    $('board').replaceChildren(...r.standings.map((s, i) => {
      const row = el('li', { className: r.mode === 'teams' ? `team${s.team}` : '' });
      const face = el('span', { className: 'portrait' });
      createFace(face, s.look).draw('idle', 100);
      row.append(el('i', { textContent: i + 1 }), face, el('b', { textContent: s.name }), el('span', { textContent: `scored ${s.scored} · downed ${s.downs} ×` }));
      return row;
    }));
    show('results');
  }

  function loadDetector() {
    detectorError = '';
    app.loadDetector().then(() => { detectorOK = true; render(); }, e => { detectorError = e.message; render(); });
  }

  function newMatch(isHost, send) {
    const name = $('name').value.trim().slice(0, 16) || (isHost ? 'Player 1' : 'Player 2');
    localStorage.setItem('name', name);
    // Kept for the tab, so a reload is recognised as the same player.
    const id = sessionStorage.getItem('player') || playerId();
    sessionStorage.setItem('player', id);
    const common = { id, name, isHost, cards: $('cards').checked, mode: kind, gun: gunStats(loadLoadout()), now: performance.now(), send, gps: () => ($('gps').checked ? geo.fix()?.pos ?? null : null), onChange: render, onEvent };
    match = isSquad(kind) ? createSquadMatch({ ...common, look: loadCharacter() }) : createMatch(common);
    match.isHost = isHost;
    clearInterval(timer);
    timer = setInterval(() => match?.tick(performance.now()), 250);
  }

  function leave() {
    attempt++;
    match?.leave();
    net?.close();
    pending?.close();
    clearInterval(timer);
    match = net = pending = null;
    stopCamera(scanVideo);
    app.release();
    show('menu');
  }

  async function open(isHost) {
    const type = $('connection').value;
    if (isHost && type === 'offline' && isSquad(gameType)) { $('status').textContent = 'Offline pairing is for two players. Pick Firebase or Direct.'; return; }
    kind = gameType;
    scanNote = '';
    offline = type === 'offline';
    const code = isHost ? roomCode() : $('code').value.trim().toUpperCase();
    $('status').textContent = '';
    if (!isHost && type !== 'offline' && code.length !== 4) { $('status').textContent = 'Type the 4-letter room code.'; return; }
    const mine = ++attempt, stale = () => mine !== attempt;
    linkLost = false;
    app.keepAwake();
    show('lobby');
    $('players').replaceChildren();
    $('ready').hidden = true;
    $('pairing').hidden = true;
    $('room-code').textContent = type === 'offline' ? 'Offline pairing' : `Room ${code}`;
    status('Connecting…');
    if (!detectorOK) loadDetector();

    const send = msg => net?.send(msg);
    const onMessage = msg => {
      if (stale() || !match) return;
      // A guest takes on the host's kind of game, whatever was picked on this phone.
      const theirs = !isHost && msg?.type === 'beat' && Object.hasOwn(TYPES, msg.mode) ? msg.mode : null;
      if (theirs && isSquad(theirs) !== isSquad(kind)) {
        kind = theirs;
        newMatch(isHost, send);
        match.join();
      }
      match.receive(msg, performance.now());
    };
    newMatch(isHost, send);
    try {
      const made = type === 'offline' ? await pair(isHost, onMessage, stale)
        : await (type === 'firebase' ? connectFirebase : connectPeer)({ code, isHost, onMessage });
      if (stale()) { made?.close(); return; }
      net = made;
      if (!isHost) match.join();
      render();
    } catch (e) {
      console.error(e);
      if (stale()) return;
      leave();
      $('status').textContent = e.message;
    }
  }

  async function scan(stale) {
    $('qr').hidden = true;
    scanVideo.hidden = false;
    await startCamera(scanVideo);
    // Left running: iPhone may only share its local address while the camera is live.
    return scanQR(scanVideo, stale);
  }

  function present(text) {
    drawQR($('qr'), text);
    $('qr').hidden = false;
    scanVideo.hidden = true;
  }

  // Host shows a code, guest scans it and shows one back, host scans that.
  async function pair(isHost, onMessage, stale) {
    $('pairing').hidden = false;
    $('scan-next').hidden = true;
    // Camera first: browsers only share the phone's local address once it is allowed.
    await startCamera(scanVideo);
    const onLost = () => { if (!stale()) { linkLost = true; render(); } };
    if (isHost) {
      const host = await hostOffline({ onMessage, onLost });
      stopCamera(scanVideo);
      if (stale()) { host.close(); return null; }
      pending = host;
      present(host.offer);
      status('1. Let your friend scan this code. 2. Then tap the button and scan theirs.');
      await new Promise(resolve => { $('scan-next').hidden = false; $('scan-next').onclick = resolve; });
      if (stale()) return host.net;
      $('scan-next').hidden = true;
      status("Point your camera at your friend's code.");
      const answer = await scan(stale);
      if (answer) { status('Connecting…'); present(host.offer); stopCamera(scanVideo); $('qr').hidden = true; await within(host.accept(answer)); }
      return host.net;
    }
    status("Point your camera at your friend's code.");
    const offer = await scan(stale);
    if (!offer) return null;
    const guest = await joinOffline({ offer, onMessage, onLost });
    stopCamera(scanVideo);
    if (stale()) { guest.close(); return null; }
    pending = guest;
    present(guest.answer);
    status('Now let your friend scan this code.');
    return within(guest.connected, 120000);
  }

  const within = (promise, ms = 20000) => Promise.race([promise, new Promise((_, reject) =>
    setTimeout(() => reject(new Error('The phones could not reach each other. Check both are on the same hotspot or Wi-Fi.')), ms))]);

  $('name').value = localStorage.getItem('name') || '';
  const firebaseOption = $('connection').querySelector('[value=firebase]');
  firebaseOption.disabled = !firebaseReady();
  if (firebaseReady()) $('connection').value = 'firebase';
  else firebaseOption.textContent += ' (not set up yet)';
  $('connection').addEventListener('change', () => { $('code').hidden = $('connection').value === 'offline'; });
  function pickType(type) {
    gameType = Object.hasOwn(TYPES, type) ? type : 'duel';
    localStorage.setItem('type', type);
    for (const b of $('game-type').children) b.classList.toggle('on', b.dataset.type === type);
    $('cta-type').textContent = TYPES[gameType][0];
  }
  for (const b of $('game-type').children) b.addEventListener('click', () => pickType(b.dataset.type));
  pickType(gameType);
  $('create').addEventListener('click', () => open(true));
  $('join').addEventListener('click', () => open(false));
  $('lobby-leave').addEventListener('click', leave);
  $('results-leave').addEventListener('click', leave);
  $('ready').addEventListener('click', async () => {
    if (detectorError) { loadDetector(); render(); return; }
    app.enterFullscreen();   // first, while this still counts as a tap
    const current = match;
    // Ask for the camera now, not when the other player can already be shooting.
    try {
      await startCamera(scanVideo);
      stopCamera(scanVideo);
    } catch (e) {
      status(e.message);
      return;
    }
    app.prepare();
    if (match === current) match.setReady(performance.now());
  });
  $('start').addEventListener('click', () => { app.enterFullscreen(); match?.start(performance.now()); });
  [...$('team-pick').children].forEach((b, i) => b.addEventListener('click', () => match?.setTeam(i)));
  $('again').addEventListener('click', () => { show('lobby'); $('pairing').hidden = true; render(); });

  return { leave };
}
