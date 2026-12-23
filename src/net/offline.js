// No internet: the two phones swap connection details by scanning each other's QR codes,
// then talk directly over the shared Wi-Fi or hotspot.
import { readMessage } from './code.js';

const toBase64 = bytes => btoa(String.fromCharCode(...bytes));
const fromBase64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
const through = async (bytes, stream) =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

export const pack = async description => 'LD1' + toBase64(await through(
  new TextEncoder().encode(JSON.stringify({ type: description.type, sdp: description.sdp })),
  new CompressionStream('deflate-raw')));

export async function unpack(text) {
  if (!text.startsWith('LD1')) throw new Error('That is not a Lawn & Disorder pairing code.');
  return JSON.parse(new TextDecoder().decode(await through(fromBase64(text.slice(3)), new DecompressionStream('deflate-raw'))));
}

const gathered = pc => new Promise(resolve => {
  if (pc.iceGatheringState === 'complete') return resolve();
  const timer = setTimeout(resolve, 3000);
  pc.addEventListener('icegatheringstatechange', () => {
    if (pc.iceGatheringState === 'complete') { clearTimeout(timer); resolve(); }
  });
});

function link(channel, pc, onMessage, onLost) {
  channel.addEventListener('message', e => {
    const msg = readMessage(e.data);
    if (msg) onMessage(msg);
  });
  // There is no way to reconnect without scanning again, so say when the line is gone.
  let closing = false;
  const lost = () => { if (!closing) { closing = true; onLost?.(); } };
  channel.addEventListener('close', lost);
  pc.addEventListener('connectionstatechange', () => pc.connectionState === 'failed' && lost());
  return {
    send: msg => channel.readyState === 'open' && channel.send(JSON.stringify(msg)),
    // Let a goodbye leave before the line is cut.
    close: () => { closing = true; setTimeout(() => pc.close(), 300); },
    opened: new Promise(resolve => channel.readyState === 'open' ? resolve() : channel.addEventListener('open', resolve)),
  };
}

// Host: show `offer`, then feed the guest's answer to accept().
export async function hostOffline({ onMessage, onLost }) {
  const pc = new RTCPeerConnection({ iceServers: [] });
  const net = link(pc.createDataChannel('game'), pc, onMessage, onLost);
  await pc.setLocalDescription(await pc.createOffer());
  await gathered(pc);
  return {
    offer: await pack(pc.localDescription),
    async accept(text) { await pc.setRemoteDescription(await unpack(text)); await net.opened; },
    net,
    close: () => pc.close(),
  };
}

// Guest: feed the host's offer in, show `answer`, await `connected`.
export async function joinOffline({ offer, onMessage, onLost }) {
  const pc = new RTCPeerConnection({ iceServers: [] });
  let net;
  const connected = new Promise(resolve => pc.addEventListener('datachannel', e => {
    net = link(e.channel, pc, onMessage, onLost);
    net.opened.then(() => resolve(net));
  }));
  await pc.setRemoteDescription(await unpack(offer));
  await pc.setLocalDescription(await pc.createAnswer());
  await gathered(pc);
  return { answer: await pack(pc.localDescription), connected, close: () => pc.close() };
}
