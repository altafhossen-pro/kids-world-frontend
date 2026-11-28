/**
 * Frontend IPv4 CIDR helper for computing normalized subnet ranges (/24, /23, /22, /16, or custom).
 */

export const CIDR_PRESETS = [
  { prefix: 24, label: '/24', desc: '256 IPs' },
  { prefix: 23, label: '/23', desc: '512 IPs' },
  { prefix: 22, label: '/22', desc: '1,024 IPs' },
  { prefix: 16, label: '/16', desc: '65,536 IPs' },
];

export function cleanIpv4(ip) {
  if (!ip) return null;
  const clean = String(ip).split('/')[0].replace(/^::ffff:/, '').trim();
  const parts = clean.split('.');
  if (parts.length !== 4 || parts.some(p => !/^\d{1,3}$/.test(p) || Number(p) > 255)) {
    return null;
  }
  return clean;
}

export function computeIpv4Cidr(ip, prefix) {
  const clean = cleanIpv4(ip);
  const p = Number(prefix);
  if (!clean || Number.isNaN(p) || p < 1 || p > 32) return null;

  const parts = clean.split('.').map(Number);
  const ipInt = (((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0);
  const mask = (0xffffffff << (32 - p)) >>> 0;
  const net = (ipInt & mask) >>> 0;

  return `${(net >>> 24) & 255}.${(net >>> 16) & 255}.${(net >>> 8) & 255}.${net & 255}/${p}`;
}
