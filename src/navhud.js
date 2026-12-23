// The compass strip at the top and the radar in the corner.
import { between, cardinal } from './nav.js';

const PX = 2;            // pixels for each degree of the compass strip
const PING_MS = 3000;

export function createNavHud(compass, radar) {
  const strip = compass.querySelector('.strip'), number = compass.querySelector('b'), dots = radar.querySelector('.dots');
  let ping = null;
  const label = radar.querySelector('small');

  for (let d = -90; d <= 450; d += 15) {
    const mark = document.createElement('span'), at = (d + 360) % 360;
    mark.style.left = `${(d + 90) * PX}px`;
    if (at % 45 === 0) mark.textContent = cardinal(at);
    else mark.className = 'tick';
    strip.append(mark);
  }

  return {
    stop() { ping = null; compass.hidden = radar.hidden = true; dots.replaceChildren(); },
    // from: compass bearing towards whoever just hit us.
    ping(from, now) { ping = from == null ? null : { from, until: now + PING_MS }; },

    // heading: null when the phone has no compass. blips: [{ angle, range, friend }] relative to the view.
    draw(now, heading, showRadar, blips, note = '') {
      compass.hidden = heading == null;
      if (heading != null) {
        strip.style.transform = `translateX(${-(heading + 90) * PX}px)`;
        number.textContent = Math.round(heading) % 360;
      }
      radar.hidden = !showRadar;
      label.textContent = note;
      if (!showRadar) return;
      const all = [...blips];
      if (ping && now < ping.until && heading != null) all.push({ angle: between(heading, ping.from), range: 1 });
      while (dots.children.length < all.length) dots.append(document.createElement('i'));
      while (dots.children.length > all.length) dots.lastChild.remove();
      all.forEach(({ angle, range, friend }, i) => {
        dots.children[i].className = friend ? 'friend' : '';
        const r = 8 + Math.min(1, range) * 34, a = angle * Math.PI / 180, style = dots.children[i].style;
        style.transform = `translate(${Math.sin(a) * r}px, ${-Math.cos(a) * r}px)`;
      });
    },
  };
}
