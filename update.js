const fs = require('fs');

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/json,*/*',
};

async function getText(url) {
  try {
    const res = await fetch(url, { headers: HEADERS });
    if (!res.ok) return '';
    const raw = await res.text();
    return raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  } catch (e) {
    return '';
  }
}

function findMoney(text, regex, minVal = 1) {
  if (!text) return null;
  const m = text.match(regex);
  if (!m || !m[1]) return null;
  const num = parseFloat(m[1].replace(/[^0-9.]/g, ''));
  if (isNaN(num) || num < minVal) return null;
  return m[1].trim();
}

async function run() {
  const updated = {};
  const today = new Date().toISOString().split('T')[0];

  const save = (id, val) => {
    if (val) {
      updated[id] = { jackpot: val, updatedAt: today };
      console.log(`✓ ${id}: ${val}`);
    } else {
      console.log(`✗ ${id}: unavailable`);
    }
  };

  // 1. USA — Powerball & Mega Millions
  const pbText = await getText('https://powerball.com');
  save('us_pb', findMoney(pbText, /Estimated Jackpot[\s\S]{0,120}?(\$[\d,.]+\s*(?:Million|Billion))/i, 20));

  const mmText = await getText('https://megamillions.com');
  save('us_mm', findMoney(mmText, /Estimated Jackpot[\s\S]{0,120}?(\$[\d,.]+\s*(?:Million|Billion))/i, 20));

  // 2. EuroMillions (UK, FR, ES, IE, CH)
  const emText = await getText('https://euro-millions.com');
  const emEur = findMoney(emText, /estimated EuroMillions jackpot:\s*(€[\d,.]+\s*Million)/i, 17);
  ['fr_em', 'es_em', 'ie_em', 'ch_em'].forEach((id) => save(id, emEur));
  save('gb_em', findMoney(emText, /(£[\d,.]+\s*Million)/i, 14) || emEur);

  // 3. Germany & Italy Eurojackpot / 6aus49
  const deText = await getText('https://lotto.de');
  save('de_6aus49', findMoney(deText, /([\d,.]+\s*Mio\.?\s*€)/i, 1));

  const ejText = await getText('https://eurojackpot.de');
  const ejVal = findMoney(ejText, /([\d,.]+\s*Mio\.?\s*€)/i, 10);
  save('de_ej', ejVal);
  save('it_ej', ejVal);

  // 4. UK, France, Italy, Spain, Ireland, Canada, Australia, New Zealand, South Africa
  const feeds = [
    { id: 'gb_lotto', url: 'https://lottery.co.uk', rx: /Next Jackpot[\s\S]{0,80}?(£[\d,.]+\s*Million)/i, min: 2 },
    { id: 'fr_loto', url: 'https://lottery.co.uk', rx: /Next Jackpot[\s\S]{0,80}?(€[\d,.]+\s*Million)/i, min: 2 },
    { id: 'it_super', url: 'https://lottery.co.uk', rx: /Next Jackpot[\s\S]{0,80}?(€[\d,.]+\s*Million)/i, min: 5 },
    { id: 'es_primi', url: 'https://lottery.co.uk', rx: /Next Jackpot[\s\S]{0,80}?(€[\d,.]+\s*Million)/i, min: 2 },
    { id: 'ie_lotto', url: 'https://lottery.co.uk', rx: /Next Jackpot[\s\S]{0,80}?(€[\d,.]+\s*Million)/i, min: 2 },
    { id: 'ca_649', url: 'https://lottery.net', rx: /Next Jackpot[\s\S]{0,80}?(\$[\d,.]+\s*Million)/i, min: 5, pre: 'CA' },
    { id: 'ca_max', url: 'https://lottery.net', rx: /Next Jackpot[\s\S]{0,80}?(\$[\d,.]+\s*Million)/i, min: 10, pre: 'CA' },
    { id: 'au_oz', url: 'https://lottery.net', rx: /Next Jackpot[\s\S]{0,80}?(\$[\d,.]+\s*Million)/i, min: 3, pre: 'AU' },
    { id: 'au_pb', url: 'https://lottery.net', rx: /Next Jackpot[\s\S]{0,80}?(\$[\d,.]+\s*Million)/i, min: 4, pre: 'AU' },
    { id: 'nz_pb', url: 'https://lottery.net', rx: /Next Jackpot[\s\S]{0,80}?(\$[\d,.]+\s*Million)/i, min: 4, pre: 'NZ' },
    { id: 'za_pb', url: 'https://lottery.net', rx: /Next Jackpot[\s\S]{0,80}?(R[\d,.]+\s*Million)/i, min: 5 },
    { id: 'za_lotto', url: 'https://lottery.net', rx: /Next Jackpot[\s\S]{0,80}?(R[\d,.]+\s*Million)/i, min: 2 },
  ];

  for (const item of feeds) {
    const txt = await getText(item.url);
    const val = findMoney(txt, item.rx, item.min);
    save(item.id, val ? (item.pre || '') + val : null);
  }

  updated.lastUpdated = new Date().toISOString();
  fs.writeFileSync('jackpots.json', JSON.stringify(updated, null, 2));
}

run();
