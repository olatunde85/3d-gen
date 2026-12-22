/** The Privacy page's switch for usage counts in this browser (see src/core/usage.ts). */
import { setUsageOn, usageOn } from '../core/usage';

const button = document.getElementById('usage-toggle') as HTMLButtonElement;
const state = document.getElementById('usage-state')!;
const asked = () => {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return nav.globalPrivacyControl === true || nav.doNotTrack === '1';
};
function paint() {
  if (asked()) {
    button.hidden = true;
    state.textContent = 'Your browser asks sites not to track, so this browser never sends usage counts.';
    return;
  }
  const on = usageOn();
  button.hidden = false;
  button.textContent = on ? 'Turn off usage counts' : 'Turn usage counts back on';
  state.textContent = on ? 'Usage counts are on in this browser.' : 'Usage counts are off in this browser.';
}
button.addEventListener('click', () => { setUsageOn(!usageOn());paint(); });
paint();
