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

  // 1. Mauritius — Lottotech (via Cloudflare Worker edge proxy)
  const muRaw = await getRaw('https://lottotech-proxy.1amn07g0d.workers.dev/');
  if (muRaw) {
    try {
      const muData = JSON.parse(muRaw);
      save('mu_loto', muData.mu_loto?.jackpot);
      save('mu_lotoplus', muData.mu_lotoplus?.jackpot);
      save('mu_lotovert', muData.mu_lotovert?.jackpot);
    } catch (e) {}
  }

  // 2. US Powerball & Mega Millions
  const usHome = await getRaw('https://lottery.net');
  const pbPage = await getRaw('https://powerball.com');
  save(
    'us_pb',
    findMoney(pbPage, /Estimated Jackpot\s*(\$[\d,.]+\s*(?:Million|Billion))/i, 20) ||
      findMoney(usHome, /Powerball[\s\S]{0,900}?Next Jackpot:\s*(\$[\d,.]+\s*(?:Million|Billion))/i, 20)
  );

  const mmPage = await getRaw('https://megamillions.com');
  save(
    'us_mm',
    findMoney(mmPage, /Estimated Jackpot\s*(\$[\d,.]+\s*(?:Million|Billion))/i, 20) ||
      findMoney(usHome, /Mega Millions[\s\S]{0,900}?Next Jackpot:\s*(\$[\d,.]+\s*(?:Million|Billion))/i, 20)
  );

  // 3. EuroMillions (UK, FR, ES, IE, CH)
  const emRaw = await getRaw('https://euro-millions.com');
  const emEur = findMoney(emRaw, /estimated jackpot:\s*(€[\d,.]+\s*Million)/i, 17);
  ['fr_em', 'es_em', 'ie_em', 'ch_em'].forEach((id) => save(id, emEur));

  // 4. UK Lotto, UK EuroMillions & Irish Lotto
  const ukHome = await getRaw('https://lottery.co.uk');
  save('gb_lotto', findMoney(ukHome, /Next Estimated Jackpot:\s*(£[\d,.]+\s*Million)/i, 2));
  save('gb_em', findMoney(ukHome, /EuroMillions[\s\S]{0,250}?Jackpot:\s*(£[\d,.]+\s*Million)/i, 14) || emEur);
  save('ie_lotto', findMoney(ukHome, /Irish Lotto Jackpot:\s*(€[\d,.]+\s*Million)/i, 2));

  // 5. Germany 6aus49 & Eurojackpot (DE, IT)
  const deRaw = await getRaw('https://lotto.de');
  save('de_6aus49', findMoney(deRaw, /([\d,.]+\s*Mio\.?\s*€)/i, 1));

  const ejRaw = await getRaw('https://eurojackpot.de');
  const ejVal = findMoney(ejRaw, /(?:Jackpot\s*rd\.?\s*)?([\d,.]+\s*Mio\.?\s*€)/i, 10);
  save('de_ej', ejVal);
  save('it_ej', ejVal);

  updated.lastUpdated = new Date().toISOString();
  fs.writeFileSync('jackpots.json', JSON.stringify(updated, null, 2));
}

run();
