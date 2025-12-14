// utils.js
export function parseSize(sizeStr, fallback = { rows: 3, cols: 4 }) {
  const norm = String(sizeStr).toLowerCase().replace(/\s+/g, "");
  const m = norm.match(/^(\d+)x(\d+)$/);
  if (!m) return { ...fallback };
  return { rows: parseInt(m[1], 10), cols: parseInt(m[2], 10) };
}

export function cardsMatch(cardA, cardB) {
  return cardA.type === cardB.type && cardA.colour === cardB.colour;
}
