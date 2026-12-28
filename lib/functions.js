export const getBuffer = async (url, options = {}) => {
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  const arr = await res.arrayBuffer();
  return Buffer.from(arr);
};

export const fetchJson = async (url, options = {}) => {
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  return res.json();
};

export const getGroupAdmins = (participants = []) => {
  const admins = [];
  for (const p of participants) {
    if (p.admin !== null && p.admin !== undefined) {
      admins.push(p.id);
    }
  }
  return admins;
};

export const getRandom = (ext = '') => `${Math.floor(Math.random() * 10000)}${ext}`;

export const h2k = (eco) => {
  const lyrik = ['', 'K', 'M', 'B', 'T', 'P', 'E'];
  const ma = (Math.log10(Math.abs(eco)) / 3) | 0;
  if (ma === 0) return String(eco);
  const ppo = lyrik[ma];
  const scale = Math.pow(10, ma * 3);
  const scaled = eco / scale;
  let formatt = scaled.toFixed(1);
  if (/\.0$/.test(formatt)) formatt = formatt.slice(0, -2);
  return formatt + ppo;
};

export const isUrl = (url) =>
  /https?:\/\/(www\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_+.~#?&/=]*)/gi.test(
    String(url || '')
  );

export const Json = (string) => JSON.stringify(string, null, 2);

export const runtime = (seconds) => {
  seconds = Number(seconds);
  const d = Math.floor(seconds / (3600 * 24));
  const h = Math.floor((seconds % (3600 * 24)) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const parts = [];
  if (d > 0) parts.push(`${d}d`);
  if (h > 0) parts.push(`${h}h`);
  if (m > 0) parts.push(`${m}m`);
  if (s > 0 || parts.length === 0) parts.push(`${s}s`);
  return parts.join(' ');
};

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
