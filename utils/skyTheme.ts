const SKY_STOPS: Array<{ top: string; bottom: string; lightText: boolean }> = [
  { top: '#020111', bottom: '#1b1f3b', lightText: true },  // 00
  { top: '#03031a', bottom: '#242a52', lightText: true },  // 01
  { top: '#05051f', bottom: '#2f3564', lightText: true },  // 02
  { top: '#0a0d2e', bottom: '#3f4b78', lightText: true },  // 03
  { top: '#1b1e3a', bottom: '#5f7fa6', lightText: true },  // 04
  { top: '#2c3e6e', bottom: '#9db7d5', lightText: true },  // 05
  { top: '#ffb56b', bottom: '#6a82fb', lightText: false }, // 06
  { top: '#ffcc88', bottom: '#b7dcff', lightText: false }, // 07
  { top: '#87ceeb', bottom: '#e6f7ff', lightText: false }, // 08
  { top: '#6ec6ff', bottom: '#f0fbff', lightText: false }, // 09
  { top: '#59b7ff', bottom: '#e0f4ff', lightText: false }, // 10
  { top: '#4aaeff', bottom: '#d9f0ff', lightText: false }, // 11
  { top: '#3fa9ff', bottom: '#bde4ff', lightText: false }, // 12
  { top: '#48b0ff', bottom: '#d4f1ff', lightText: false }, // 13
  { top: '#55b8ff', bottom: '#e2f6ff', lightText: false }, // 14
  { top: '#66c2ff', bottom: '#f0fbff', lightText: false }, // 15
  { top: '#7acbff', bottom: '#ffffff', lightText: false }, // 16
  { top: '#ffb46b', bottom: '#ffd699', lightText: false }, // 17
  { top: '#ff9966', bottom: '#ffcc70', lightText: true },  // 18
  { top: '#ff7043', bottom: '#3a3a6a', lightText: true },  // 19
  { top: '#ff512f', bottom: '#1b2735', lightText: true },  // 20
  { top: '#2c3e50', bottom: '#0f1724', lightText: true },  // 21
  { top: '#16222a', bottom: '#0b1320', lightText: true },  // 22
  { top: '#0f2027', bottom: '#2c5364', lightText: true },  // 23
];

const mixHex = (a: string, b: string): string => {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round((((pa >> 16) & 255) + ((pb >> 16) & 255)) / 2);
  const g = Math.round((((pa >> 8) & 255) + ((pb >> 8) & 255)) / 2);
  const bl = Math.round(((pa & 255) + (pb & 255)) / 2);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1).toUpperCase()}`;
};

export const getSkyColorsForClass = (timeClass: string): {
  topColor: string;
  bottomColor: string;
  isLightText: boolean;
} => {
  const match = /^sky-(\d{2})(?:-(\d{2}))?$/.exec(timeClass || '');
  const now = new Date();
  const hour = match ? Math.min(23, Math.max(0, parseInt(match[1], 10))) : now.getHours();
  const isHalf = match ? match[2] === '30' : now.getMinutes() >= 30;

  const curr = SKY_STOPS[hour];
  if (!isHalf) {
    return {
      topColor: curr.top,
      bottomColor: curr.bottom,
      isLightText: curr.lightText,
    };
  }

  const next = SKY_STOPS[(hour + 1) % 24];
  const halfLightText = hour === 5 ? false : (hour === 17 ? true : next.lightText);
  return {
    topColor: mixHex(curr.top, next.top),
    bottomColor: mixHex(curr.bottom, next.bottom),
    isLightText: halfLightText,
  };
};
