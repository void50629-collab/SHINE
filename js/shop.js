// The Gumroad button. With no link the page says "Coming soon" and shows no button.
// When it goes live, also change "Coming soon for $4.99" in the og:description of index.html.
export const LINK = '';  // https://NAME.gumroad.com/l/PRODUCT
export const PRICE = '4.99';  // the same price as on Gumroad and in index.html

/** Only a real Gumroad address becomes a button, so a typo can't send anyone somewhere else. */
export function product(link) {
  try { const u = new URL(link); return u.protocol === 'https:' && /^(?:[a-z0-9-]+\.)?gumroad\.com$/.test(u.hostname) && /^\/l\/[\w-]+$/.test(u.pathname) ? u.href : null; } catch { return null; }
}

export function openShop(link = LINK) {
  const href = product(link); if (!href) return false;
  const $ = s => document.querySelector(s), discord = $('.end .pill');
  const buy = document.createElement('a'); buy.id = 'buy'; buy.className = 'pill solid big'; buy.href = href; buy.target = '_blank'; buy.rel = 'noopener'; buy.textContent = `Buy on Gumroad for $${PRICE}`;
  const row = document.createElement('div'); row.className = 'row'; discord.before(row); row.append(buy, discord); discord.classList.remove('solid');
  $('#priceTitle').textContent = 'Out now';
  $('.end .say').textContent = 'The button opens Gumroad. Questions go on the Discord.';
  $('.foot .say b').textContent = `Out now for $${PRICE}.`;
  return true;
}

/** What to say about locked modules: "Buy SHINE to unlock it." and how, or that it isn't out yet. */
export const locked = (what = 'it', link = LINK) => `Buy SHINE to unlock ${what}. ${product(link) ? `<a href="${product(link)}" target="_blank" rel="noopener">$${PRICE} on Gumroad</a>` : `Coming soon for $${PRICE}.`}`;
