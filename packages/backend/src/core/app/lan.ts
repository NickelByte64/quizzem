import { networkInterfaces } from 'node:os';

/** LAN IPv4 addresses, likely home Wi-Fi first (192.168.x), virtual adapters (WSL, Docker) last. `LAN_IP` overrides. */
export function lanIps(): string[] {
  if (process.env.LAN_IP) return [process.env.LAN_IP];
  const ips = Object.values(networkInterfaces())
    .flat()
    .filter((a) => a?.family === 'IPv4' && !a.internal)
    .map((a) => a!.address);
  const rank = (ip: string) => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : 2);
  return ips.sort((a, b) => rank(a) - rank(b));
}
