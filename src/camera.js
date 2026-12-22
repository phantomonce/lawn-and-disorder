// onEnded runs if the system takes the camera away (another app, a call).
export async function startCamera(video, onEnded) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('This browser cannot open the camera. Open the game in Chrome (Android) or Safari (iPhone).');
  }
  try {
    stopCamera(video);
    video.srcObject = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
    });
  } catch (e) {
    throw new Error(e.name === 'NotAllowedError'
      ? 'Camera access was refused. Allow the camera for this site in your browser settings, then try again.'
      : `The camera could not be opened (${e.name}).`);
  }
  video.srcObject.getTracks().forEach(t => t.addEventListener('ended', () => onEnded?.()));
  await video.play().catch(() => {});
}

export function stopCamera(video) {
  video.srcObject?.getTracks().forEach(t => t.stop());
  video.srcObject = null;
}

export const cameraLive = video => video.srcObject?.getTracks().some(t => t.readyState === 'live' && !t.muted) ?? false;
