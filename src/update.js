// Offers a new version of the app once it has finished downloading in the background.
export function registerUpdates(offer) {
  const sw = navigator.serviceWorker;
  if (!sw) return;
  let asked = false;
  sw.addEventListener('controllerchange', () => { if (asked) location.reload(); });

  sw.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    if (!reg) return;   // some browsers block service workers without failing
    // Wait a moment: a worker that installs itself straight away needs no banner.
    const check = () => setTimeout(() => {
      const worker = reg.waiting;
      if (!worker || !sw.controller) return;
      offer(() => {
        asked = true;
        if (reg.waiting) reg.waiting.postMessage('install');
        else location.reload();
      });
    }, 800);
    const follow = worker => worker?.addEventListener('statechange', () => { if (worker.state === 'installed') check(); });
    reg.addEventListener('updatefound', () => follow(reg.installing));
    follow(reg.installing);
    check();
    // An installed app is often resumed rather than reopened, so ask again then.
    const look = () => { if (!document.hidden) reg.update().catch(() => {}); };
    document.addEventListener('visibilitychange', look);
    look();
    setInterval(look, 30 * 60 * 1000);
  }).catch(console.error);
}
