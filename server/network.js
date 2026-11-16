import os from 'node:os';
import { execSync } from 'node:child_process';
import QRCode from 'qrcode';

export async function getNetworkInfo(port = 5050) {
  const interfaces = os.networkInterfaces();
  const addresses = {
    tailscale: [],
    local: [],
    all: []
  };

  const hostname = os.hostname();

  for (const [name, netInterface] of Object.entries(interfaces)) {
    if (!netInterface) continue;
    for (const iface of netInterface) {
      if (iface.family === 'IPv4' && !iface.internal) {
        const url = `http://${iface.address}:${port}`;
        const isTailscale = name.toLowerCase().includes('tailscale') || iface.address.startsWith('100.');

        const item = {
          interface: name,
          address: iface.address,
          url,
          isTailscale
        };

        if (isTailscale) {
          addresses.tailscale.push(item);
        } else {
          addresses.local.push(item);
        }
        addresses.all.push(item);
      }
    }
  }

  // Check Tailscale MagicDNS and HTTPS Serve domain
  let tailscaleHttpsUrl = null;
  try {
    const rawStatus = execSync('tailscale status --json', { encoding: 'utf8', timeout: 1500 });
    const json = JSON.parse(rawStatus);
    const selfNode = json.Self;
    if (selfNode?.DNSName) {
      const cleanDns = selfNode.DNSName.replace(/\.$/, '');
      tailscaleHttpsUrl = `https://${cleanDns}`;
    }
  } catch (_) {}

  const primaryLocal = addresses.local[0] || null;
  // Prefer HTTPS MagicDNS URL if available, otherwise fallback to Tailscale IP
  let primaryTailscale = null;
  if (tailscaleHttpsUrl) {
    primaryTailscale = {
      interface: 'tailscale-https',
      address: tailscaleHttpsUrl.replace('https://', ''),
      url: tailscaleHttpsUrl,
      isTailscale: true
    };
  } else if (addresses.tailscale[0]) {
    primaryTailscale = addresses.tailscale[0];
  }

  let localQr = null;
  let tailscaleQr = null;

  try {
    if (primaryLocal) {
      localQr = await QRCode.toDataURL(primaryLocal.url, {
        margin: 1,
        width: 280,
        color: { dark: '#000000', light: '#ffffff' }
      });
    }
    if (primaryTailscale) {
      tailscaleQr = await QRCode.toDataURL(primaryTailscale.url, {
        margin: 1,
        width: 280,
        color: { dark: '#000000', light: '#ffffff' }
      });
    }
  } catch (err) {
    console.error('Failed generating QR code:', err);
  }

  return {
    hostname,
    port,
    primaryLocal: primaryLocal ? { ...primaryLocal, qr: localQr } : null,
    primaryTailscale: primaryTailscale ? { ...primaryTailscale, qr: tailscaleQr } : null,
    addresses: addresses.all
  };
}
