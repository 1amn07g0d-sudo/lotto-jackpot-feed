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

function normalizeMur(val) {
  if (!val) return null;
  const m = val.match(/([\d,.]+)/);
  if (!m) return val.trim();
  const rawNum = parseFloat(m[1].replace(/,/g, ''));
  if (isNaN(rawNum)) return val.trim();
  // Convert "18,000,000" -> "Rs 18 Million" or keep "18" -> "Rs 18 Million"
  const millions = rawNum >= 1000000 ? rawNum / 1000000 : rawNum;
  return `Rs ${millions} Million`;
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

  // 1. Mauritius — Lottotech (/loto/ and /loto-vert/ subpages via headless Chromium)
  let lotoPageText = '';
  let lotoVertPageText = '';
  try {
    const { chromium } = require('playwright');
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ userAgent: HEADERS['User-Agent'] });

    await page.goto('https://lottotech.mu', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(3000);
    lotoPageText = await page.evaluate(() => document.body.innerText || '');

    await page.goto('https://lottotech.mu', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(3000);
    lotoVertPageText = await page.evaluate(() => document.body.innerText || '');

    await browser.close();
  } catch (e) {
    console.log('Playwright fallback for MU:', e.message);
    lotoPageText = await getRaw('https://lottotech.mu');
    lotoVertPageText = await getRaw('https://lottotech.mu');
  }

  // Match all "Rs XX Million" or "Rs XX,000,000" amounts on /loto/ (1st = Loto, 2nd = Loto+)
  const lotoMatches = [...lotoPageText.matchAll(/Rs\.?\s*([\d,.]+\s*(?:Million|M)?)/gi)]
    .map((m) => m[1].trim())
    .filter((s) => {
      const n = parseFloat(s.replace(/,/g, ''));
      return !isNaN(n) && ((n >= 4 && n <= 500) || n >= 4000000);
    });

  save('mu_loto', normalizeMur(lotoMatches[0]));
  save('mu_lotoplus', normalizeMur(lotoMatches[1]));

  const vertMatches = [...lotoVertPageText.matchAll(/Rs\.?\s*([\d,.]+\s*(?:Million|M)?)/gi)]
    .map((m) => m[1].trim())
    .filter((s) => {
      const n = parseFloat(s.replace(/,/g, ''));
      return !isNaN(n) && ((n >= 1 && n <= 200) || n >= 1000000);
    });

  save('mu_lotovert', normalizeMur(vertMatches[0]));

  // 2. US Powerball & Mega Millions
  const usHome = await getRaw('https://lottery.net');
  const pbPage = await getRaw('https://powerball.com');
  save(
    'us_pb',
    findMoney(pbPage, /Estimated Jackpot\s*(\$[\d,.]+\s*(?:Million|Billion))/i, 20) ||
      findMoney(usHome, /Powerball[\s\S]{0,350}?Next Jackpot:\s*(\$[\d,.]+\s*(?:Million|Billion))/i, 20)
  );

  const mmPage = await getRaw('https://megamillions.com');
  save(
    'us_mm',
    findMoney(mmPage, /Estimated Jackpot\s*(\$[\d,.]+\s*(?:Million|Billion))/i, 20) ||
      findMoney(usHome, /Mega Millions[\s\S]{0,350}?Next Jackpot:\s*(\$[\d,.]+\s*(?:Million|Billion))/i, 20)
  );

  // 3. EuroMillions (UK, FR, ES, IE, CH)
  const emRaw = await getRaw('https://euro-millions.com');
  const emEur = findMoney(emRaw, /estimated EuroMillions jackpot:\s*(€[\d,.]+\s*Million)/i, 17);
  ['fr_em', 'es_em', 'ie_em', 'ch_em'].forEach((id) => save(id, emEur));

  // 4. UK Lotto, UK EuroMillions & Irish Lotto
  const ukHome = await getRaw('https://lottery.co.uk');
  save('gb_lotto', findMoney(ukHome, /Next Estimated Jackpot:\s*(£[\d,.]+\s*Million)/i, 2));
  save('gb_em', findMoney(ukHome, /EuroMillions[\s\S]{0,150}?Jackpot:\s*(£[\d,.]+\s*Million)/i, 14) || emEur);
  save('ie_lotto', findMoney(ukHome, /Irish Lotto Jackpot:\s*(€[\d,.]+\s*Million)/i, 2));

  // 5. Germany 6aus49 & Eurojackpot (DE, IT)
  const deRaw = await getRaw('https://lotto.de');
  save('de_6aus49', findMoney(deRaw, /([\d,.]+\s*Mio\.?\s*€)/i, 1));

  const ejRaw = await getRaw('https://eurojackpot.de');
  const ejVal = findMoney(ejRaw, /(?:Jackpot\s*rd\.?\s*)?([\d,.]+\s*Mio\.?\s*€)/i, 10);
  save('de_ej', ejVal);
  save('it_ej', ejVal);

  // 6. France, Italy, Spain, Canada, Australia, New Zealand, South Africa
  const feeds = [
    { id: 'fr_loto', url: 'https://lottery.co.uk', rx: /(€[\d,.]+\s*Million)/i, min: 2 },
    { id: 'it_super', url: 'https://lottery.co.uk', rx: /(€[\d,.]+\s*Million)/i, min: 5 },
    { id: 'es_primi', url: 'https://lottery.co.uk', rx: /(€[\d,.]+\s*Million)/i, min: 2 },
    { id: 'ca_649', url: 'https://lottery.net', rx: /(\$[\d,.]+\s*Million)/i, min: 5, pre: 'CA' },
    { id: 'ca_max', url: 'https://lottery.net', rx: /(\$[\d,.]+\s*Million)/i, min: 10, pre: 'CA' },
    { id: 'au_oz', url: 'https://lottery.net', rx: /(\$[\d,.]+\s*Million)/i, min: 3, pre: 'AU' },
    { id: 'au_pb', url: 'https://lottery.net', rx: /(\$[\d,.]+\s*Million)/i, min: 4, pre: 'AU' },
    { id: 'nz_pb', url: 'https://lottery.net', rx: /(\$[\d,.]+\s*Million)/i, min: 4, pre: 'NZ' },
    { id: 'za_pb', url: 'https://lottery.net', rx: /(R[\d,.]+\s*Million)/i, min: 5 },
    { id: 'za_lotto', url: 'https://lottery.net', rx: /(R[\d,.]+\s*Million)/i, min: 2 },
  ];

  for (const item of feeds) {
    const raw = await getRaw(item.url);
    const val = findMoney(raw, item.rx, item.min);
    save(item.id, val ? (item.pre || '') + val : null);
  }

  updated.lastUpdated = new Date().toISOString();
  fs.writeFileSync('jackpots.json', JSON.stringify(updated, null, 2));
}

run();
