/** What this device is, for the list of the host. */
export function kindOf() {
  const { userAgent: about, maxTouchPoints } = navigator;
  const device = [
    [/iPhone/, 'iPhone'],
    [/iPad/, 'iPad'],
    // An iPad says that it is a Mac, but nobody can touch a Mac.
    [/Macintosh/, maxTouchPoints > 1 ? 'iPad' : 'Mac'],
    [/Android.*Mobile/, 'Android-Handy'],
    [/Android/, 'Android-Tablet'],
    [/Windows/, 'Windows-Rechner'],
    [/CrOS/, 'Chromebook'],
    [/Linux/, 'Linux-Rechner'],
    [/./, 'Gerät'],
  ].find(([sign]) => sign.test(about))?.[1];
  const browser = [
    [/Edg/, 'Edge'],
    [/Firefox|FxiOS/, 'Firefox'],
    [/Chrome|CriOS/, 'Chrome'],
    [/Safari/, 'Safari'],
  ].find(([sign]) => sign.test(about))?.[1];
  return [device, browser].filter(Boolean).join(', ');
}
