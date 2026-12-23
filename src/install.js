// The "Install app" button for the browser version. The installed app never shows it.
export function offerInstall(button, explain) {
  const installed = navigator.standalone
    || ['standalone', 'fullscreen', 'minimal-ui'].some(mode => matchMedia(`(display-mode: ${mode})`).matches);
  if (installed) return;
  let ask = null;
  button.hidden = false;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; });
  addEventListener('appinstalled', () => { button.hidden = true; });
  button.addEventListener('click', async () => {
    // iPhone, and browsers that give no prompt, get the steps instead.
    if (!ask) return explain();
    const prompt = ask;
    ask = null;   // it can only be used once
    prompt.prompt();
    if ((await prompt.userChoice).outcome === 'accepted') button.hidden = true;
  });
}
