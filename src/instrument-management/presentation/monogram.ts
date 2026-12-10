/** Two-letter badge for an instrument: "Velvet Keys" → "VK", "Bass" → "BA". */
export function monogram(name: string): string {
  const words = name.trim().split(/[\s_-]+/).filter(Boolean);
  if (words.length === 0) return '?';
  const letters = words.length === 1 ? words[0].slice(0, 2) : words[0][0] + words[1][0];
  return letters.toUpperCase();
}
