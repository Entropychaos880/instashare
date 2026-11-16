export function getDeviceName() {
  const stored = localStorage.getItem('instashare_device_name');
  if (stored) return stored;

  const ua = navigator.userAgent;
  let name = 'Web Client';

  if (/iPhone/i.test(ua)) {
    name = 'iPhone';
  } else if (/iPad/i.test(ua)) {
    name = 'iPad';
  } else if (/Android/i.test(ua)) {
    name = 'Android Phone';
  } else if (/Macintosh/i.test(ua)) {
    name = 'MacBook';
  } else if (/Windows/i.test(ua)) {
    name = 'Windows PC';
  } else if (/Linux/i.test(ua)) {
    name = 'Linux Laptop';
  }

  // Add random 2-digit suffix for easy distinction
  const randomSuffix = Math.floor(10 + Math.random() * 90);
  const fullName = `${name} #${randomSuffix}`;
  localStorage.setItem('instashare_device_name', fullName);
  return fullName;
}

export function setDeviceName(name) {
  if (name && name.trim()) {
    localStorage.setItem('instashare_device_name', name.trim());
  }
}
