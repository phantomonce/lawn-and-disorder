// The version shown in the menu, and what changed in each one, newest first.
// Every release: raise VERSION here and in sw.js, and add its notes.
export const VERSION = '0.8.2';

export const NOTES = [
  { version: '0.8.2', date: '23 Dec 2026',
    improved: ['Each gun has its own shot sound: the SMG snaps, the marksman cracks and echoes, the shotgun booms and pumps'] },
  { version: '0.8.1', date: '23 Dec 2026',
    fixed: ['Floating armour pickups and their loading ring no longer stutter', 'The screen no longer freezes while the game looks for people or animals'] },
  { version: '0.8.0', date: '23 Dec 2026',
    added: ['How to play tab', 'Install app button in the browser version'],
    improved: ['Music starts as the installed app opens (a browser tab still needs one tap first)'] },
  { version: '0.7.0', date: '23 Dec 2026',
    added: ['Menu music', 'Button click sounds', '"Update available" banner with an Install button', 'Version number and this Updates page'],
    improved: ['The app now starts from its saved copy, so it opens faster and only changes when you install an update'],
    fixed: ['Left hand now grips the gun: the fingers sit behind it and the thumb runs along the side',
      'Same clean hold with every fore grip (the grip itself shows on the Loadout screen and your operator)'] },
  { version: '0.6.0', date: '22 Dec 2026',
    added: ['Drone defence (solo) and two-player co-op', 'Waves that grow with the team\'s kills', 'Heal or revive your friend with a medkit'] },
  { version: '0.5.0', date: '22 Dec 2026',
    added: ['Operator creator: male or female, three looks each, six skin tones', 'Loadout: four guns and attachments', 'New app icon and link preview'],
    improved: ['New menu with a 3D operator', 'New reload sound and animation', 'Face moved to the bottom centre'],
    fixed: ['Modes start on one tap', 'Hand skin tone matches the face'] },
  { version: '0.4.0', date: '22 Dec 2026',
    added: ['3D arms and gun', 'Reacting face in the HUD', 'Armour pickups: floating vests or a printed QR card'],
    improved: ['New gun sounds'] },
  { version: '0.3.0', date: '22 Dec 2026',
    added: ['Two-player duel: Direct, Firebase or Offline'] },
  { version: '0.2.0', date: '22 Dec 2026',
    added: ['Hunting mode for animals and birds', 'Bug Hunt mode'],
    improved: ['Longer aiming range', 'Fuller reload animation and sound'] },
  { version: '0.1.0', date: '22 Dec 2026',
    added: ['First build: solo shooting at people seen by the camera, with health, medkits and ammo'] },
];
