// The Christmas gift message. It shows:
//  - straight away when the game is opened from the card's QR code (?card), whatever the date
//  - otherwise once per phone, the first time the game is opened on or after GIFT.showFrom,
//    and only on the owner's phone: the family board says who is signed in (see isOwner)
// Preview any time with ?gift (doesn't use it up).

export const GIFT = {
  owner: 'Heidi', // their name on the family board (unique there; their card's link signs them in as it)
  showFrom: '2026-12-25', // local date
  heading: 'Happy Christmas, Heidi! 🎄',
  message: [
    'A new Sudoku every morning, at four levels from a gentle Sketch to a fiendish Masterpiece. Take your time: the coffee can wait.',
    'Every grid you finish becomes a painting, in the day\'s colours. Ziggy\'s on hand if you get stuck. By next Christmas you\'ll have a whole exhibition.',
    'Mel\'s doing them too, so the family board will show who\'s quickest. No pressure, darl. ❤️',
  ],
  signature: 'Love from Tim, Mel, Faith & Blake',
};

const SEEN_KEY = 'gw.giftSeen';
// Read once at load: the address is tidied up afterwards (see main.js).
const PARAMS = new URLSearchParams(location.search);

export const giftPreview = () => PARAMS.has('gift');
export const fromCard = () => PARAMS.has('card');

/** Is this family-board player (Family.player, or null) the person the present is for? */
export const isOwner = (player) => (player?.name || '').trim().toLowerCase() === GIFT.owner.toLowerCase();

/** The card always opens the present, even if its sign-in didn't work. Without the card it's the
 *  owner's alone, so nobody else opening the game at Christmas gets someone else's message. */
export function shouldShowGift(player = null, now = new Date()) {
  if (giftPreview() || fromCard()) return true;
  try { if (localStorage.getItem(SEEN_KEY) === '1') return false; } catch { /* ignore */ }
  const [y, m, d] = GIFT.showFrom.split('-').map(Number);
  return isOwner(player) && now >= new Date(y, m - 1, d);
}

export function markGiftSeen() {
  if (giftPreview()) return;
  try { localStorage.setItem(SEEN_KEY, '1'); } catch { /* ignore */ }
}
