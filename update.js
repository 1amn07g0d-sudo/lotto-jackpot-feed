const fs = require('fs');

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'application/json,text/html,*/*',
};

async function getRaw(url) {
  try {
    const res = await fetch(url, { headers: HEADERS });
    if (!res.ok) return '';
    return await res.text();
  } catch (e) {
    return '';
  }
}

function findMoney(raw, regex, minVal = 1) {
  if (!raw) return null;
  const text = raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const m = text.match(regex);
  if (!m || !m[1]) return null;
  const num = parseFloat(m[1].replace(/[^0-9.]/g, ''));
  if (isNaN(num) || num < minVal) return null;
  return m[1].trim();
}

async function run() {
  let updated = {};
  try {
    updated = JSON.parse(fs.readFileSync('jackpots.json', 'utf8'));
  } catch (e) {}

  const today = new Date().toISOString().split('T')[0];

  const save = (id, val) => {
    if (val) {
      updated[id] = { jackpot: val, updatedAt: today };
      console.log(`✓ ${id}: ${val}`);
    } else {
      console.log(`~ ${id}: kept previous (${updated[id]?.jackpot || 'none'})`);
    }
  };

  // 1. US Powerball & Mega Millions (Official + Lottery.net homepage fallback)
  const usHome = await getRaw('https://www.' + 'lottery.net' + '/');
  const pbApi = await getRaw('https://www.' + 'powerball.com' + '/api/v1/estimates/powerball?_format=json');
  save(
    'us_pb',
    findMoney(pbApi, /(\$[\d,.]+\s*(?:Million|Billion))/i, 20) ||
      findMoney(usHome, /Powerball[\s\S]{0,180}?Next Jackpot:\s*(\$[\d,.]+\s*(?:Million|Billion))/i, 20)
  );

  const mmApi = await getRaw('https://www.' + 'megamillions.com' + '/cmspages/utilservice.asmx/GetLatestDrawData');
  save(
    'us_mm',
    findMoney(mmApi, /(\$[\d,.]+\s*(?:Million|Billion))/i, 20) ||
      findMoney(usHome, /Mega Millions[\s\S]{0,180}?Next Jackpot:\s*(\$[\d,.]+\s*(?:Million|Billion))/i, 20)
  );

  // 2. EuroMillions (UK, FR, ES, IE, CH)
  const emRaw = await getRaw('https://www.' + 'euro-millions.com' + '/');
  const emEur = findMoney(emRaw, /estimated EuroMillions jackpot:\s*(€[\d,.]+\s*Million)/i, 17);
  ['fr_em', 'es_em', 'ie_em', 'ch_em'].forEach((id) => save(id, emEur));
  save('gb_em', findMoney(emRaw, /(£[\d,.]+\s*Million)/i, 14) || emEur);

  // 3. Germany 6aus49 & Eurojackpot (DE, IT)
  const deRaw = await getRaw('https://www.' + 'lotto.de' + '/lotto-6aus49');
  save('de_6aus49', findMoney(deRaw, /([\d,.]+\s*Mio\.?\s*€)/i, 1));

  const ejRaw = await getRaw('https://www.' + 'eurojackpot.de' + '/');
  const ejVal = findMoney(ejRaw, /([\d,.]+\s*Mio\.?\s*€)/i, 10);
  save('de_ej', ejVal);
  save('it_ej', ejVal);

  // 4. UK, France, Italy, Spain, Ireland, Canada, Australia, New Zealand, South Africa
  const feeds = [
    { id: 'gb_lotto', host: 'lottery.co.uk', path: '/lotto', rx: /(£[\d,.]+\s*Million)/i, min: 2 },
    { id: 'fr_loto', host: 'lottery.co.uk', path: '/french-loto', rx: /(€[\d,.]+\s*Million)/i, min: 2 },
    { id: 'it_super', host: 'lottery.co.uk', path: '/superenalotto', rx: /(€[\d,.]+\s*Million)/i, min: 5 },
    { id: 'es_primi', host: 'lottery.co.uk', path: '/la-primitiva', rx: /(€[\d,.]+\s*Million)/i, min: 2 },
    { id: 'ie_lotto', host: 'lottery.co.uk', path: '/irish-lotto', rx: /(€[\d,.]+\s*Million)/i, min: 2 },
    { id: 'ca_649', host: 'lottery.net', path: '/canada/lotto-649', rx: /(\$[\d,.]+\s*Million)/i, min: 5, pre: 'CA' },
    { id: 'ca_max', host: 'lottery.net', path: '/canada/lotto-max', rx: /(\$[\d,.]+\s*Million)/i, min: 10, pre: 'CA' },
    { id: 'au_oz', host: 'lottery.net', path: '/australia/oz-lotto', rx: /(\$[\d,.]+\s*Million)/i, min: 3, pre: 'AU' },
    { id: 'au_pb', host: 'lottery.net', path: '/australia/powerball', rx: /(\$[\d,.]+\s*Million)/i, min: 4, pre: 'AU' },
    { id: 'nz_pb', host: 'lottery.net', path: '/new-zealand/powerball', rx: /(\$[\d,.]+\s*Million)/i, min: 4, pre: 'NZ' },
    { id: 'za_pb', host: 'lottery.net', path: '/south-africa/powerball', rx: /(R[\d,.]+\s*Million)/i, min: 5 },
    { id: 'za_lotto', host: 'lottery.net', path: '/south-africa/lotto', rx: /(R[\d,.]+\s*Million)/i, min: 2 },
  ];

  for (const item of feeds) {
    const raw = await getRaw('https://www.' + item.host + item.path);
    const val = findMoney(raw, item.rx, item.min);
    save(item.id, val ? (item.pre || '') + val : null);
  }

  updated.lastUpdated = new Date().toISOString();
  fs.writeFileSync('jackpots.json', JSON.stringify(updated, null, 2));
}

run();
