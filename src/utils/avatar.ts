/* 低饱和矿物与编辑部色板，避免刺眼的荧光彩虹 */
const AVATAR_PALETTES = [
  { bg: 'bg-[#b84a1e]/12 dark:bg-[#e58555]/16', text: 'text-[#9a3b15] dark:text-[#f0a57f]' },
  { bg: 'bg-[#3f624d]/12 dark:bg-[#6fa082]/16', text: 'text-[#2f4d3b] dark:text-[#9bc5aa]' },
  { bg: 'bg-[#9a6b24]/12 dark:bg-[#d9a452]/16', text: 'text-[#7c5318] dark:text-[#ecc47e]' },
  { bg: 'bg-[#7c3f4d]/12 dark:bg-[#c77d8d]/16', text: 'text-[#662f3c] dark:text-[#e1a5b2]' },
  { bg: 'bg-[#3c5a6e]/12 dark:bg-[#779eb8]/16', text: 'text-[#2d4657] dark:text-[#a4c4d9]' },
  { bg: 'bg-stone-500/12 dark:bg-stone-400/16', text: 'text-stone-700 dark:text-stone-300' },
] as const;

export function getMonogramStyle(seed: string): { bg: string; text: string } {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const index = Math.abs(hash) % AVATAR_PALETTES.length;
  return AVATAR_PALETTES[index]!;
}

export function getDisplayHost(url: string): string {
  try {
    const parsed = new URL(url.startsWith('http') ? url : `https://${url}`);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
