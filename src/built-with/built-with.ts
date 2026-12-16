/**
 * Built with Ara: the site menu, and a larger view of any picture in a card's strip. Clicking a picture opens it with its
 * caption; a click anywhere, Close or Escape closes it.
 */
import { siteMenu } from '../landing/nav';

siteMenu();

const zoom = document.querySelector<HTMLDialogElement>('#bw-zoom')!;
const big = zoom.querySelector('img')!, caption = zoom.querySelector('p')!;
document.addEventListener('click', (e) => {
  const img = (e.target as HTMLElement).closest<HTMLImageElement>('.bw-strip img');
  if (img) { big.src = img.currentSrc || img.src;big.alt = img.alt;caption.textContent = img.alt;zoom.showModal();return; }
  if (zoom.open && zoom.contains(e.target as Node)) zoom.close();
});
