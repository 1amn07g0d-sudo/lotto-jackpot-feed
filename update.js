const fs = require('fs');

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,*/*',
};

async function getCleanText(url) {
  try {
    const res = await fetch(url, { headers: HEADERS });
    if (!res.ok) return '';
    const html = await res.text();
    return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  } catch (e) {
    return '';
  }
}

function extract(text, regex, minVal = 1) {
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

  // 1. USA (Powerball & Mega Millions)
  const pb = await getCleanText('https://www.' + 'lottery.net/powerball');
  save('us_pb', extract(pb, /Next Jackpot:?\s*(\$[\d,.]+\s*(?:Million|Billion))/i, 20));

  const mm = await getCleanText('https://www.' + 'lottery.net/mega-millions');
  save('us_mm', extract(mm, /Next Jackpot:?\s*(\$[\d,.]+\s*(?:Million|Billion))/i, 20));

  // 2. EuroMillions (Exact next draw jackpot)
  const em = await getCleanText('https://www.' + 'https://euro-millions.com');
  const emEur = extract(em, /estimated EuroMillions jackpot:\s*(€[\d,.]+\s*Million)/i, 17);
  ['fr_em', 'es_em', 'ie_em', 'ch_em'].forEach((id) => save(id, emEur));
  save('gb_em', extract(em, /(£[\d,.]+\s*Million)/i, 14) || emEur);

  // 3. UK, France, Germany, Italy, Spain, Ireland
  const uk = await getCleanText('https://www.' + 'lottery.co.uk/lotto');
  save('gb_lotto', extract(uk, /(£[\d,.]+\s*Million)/i, 2));

  const fr = await getCleanText('https://www.' + 'lottery.co.uk/french-loto');
  save('fr_loto', extract(fr, /(€[\d,.]+\s*Million)/i, 2));

  const de = await getCleanText('https://www.' + 'lottery.co.uk/german-lotto');
  save('de_6aus49', extract(de, /(€[\d,.]+\s*Million)/i, 1));

  const ej = await getCleanText('https://www.' + 'https://euro-millions.com');
  const ejVal = extract(ej, /(€[\d,.]+\s*Million)/i, 10);
  save('de_ej', ejVal);
  save('it_ej', ejVal);

  const it = await getCleanText('https://www.' + 'lottery.co.uk/superenalotto');
  save('it_super', extract(it, /(€[\d,.]+\s*Million)/i, 5));

  const es = await getCleanText('https://www.' + 'lottery.co.uk/la-primitiva');
  save('es_primi', extract(es, /(€[\d,.]+\s*Million)/i, 2));

  const ie = await getCleanText('https://www.' + 'lottery.co.uk/irish-lotto');
  save('ie_lotto', extract(ie, /(€[\d,.]+\s*Million)/i, 2));

  // 4. Canada, Australia, New Zealand, South Africa
  const ca649 = await getCleanText('https://www.' + 'lottery.net/canada/lotto-649');
  const ca649Val = extract(ca649, /(\$[\d,.]+\s*Million)/i, 5);
  save('ca_649', ca649Val ? 'CA' + ca649Val : null);

  const caMax = await getCleanText('https://www.' + 'lottery.net/canada/lotto-max');
  const caMaxVal = extract(caMax, /(\$[\d,.]+\s*Million)/i, 10);
  save('ca_max', caMaxVal ? 'CA' + caMaxVal : null);

  const auOz = await getCleanText('https://www.' + 'lottery.net/australia/oz-lotto');
  const auOzVal = extract(auOz, /(\$[\d,.]+\s*Million)/i, 3);
  save('au_oz', auOzVal ? 'AU' + auOzVal : null);

  const auPb = await getCleanText('https://www.' + 'lottery.net/australia/powerball');
  const auPbVal = extract(auPb, /(\$[\d,.]+\s*Million)/i, 4);
  save('au_pb', auPbVal ? 'AU' + auPbVal : null);

  const nzPb = await getCleanText('https://www.' + 'lottery.net/new-zealand/powerball');
  const nzPbVal = extract(nzPb, /(\$[\d,.]+\s*Million)/i, 4);
  save('nz_pb', nzPbVal ? 'NZ' + nzPbVal : null);

  const zaPb = await getCleanText('https://www.' + 'lottery.net/south-africa/powerball');
  save('za_pb', extract(zaPb, /(R[\d,.]+\s*Million)/i, 5));

  const zaLotto = await getCleanText('https://www.' + 'lottery.net/south-africa/lotto');
  save('za_lotto', extract(zaLotto, /(R[\d,.]+\s*Million)/i, 2));

  updated.lastUpdated = new Date().toISOString();
  fs.writeFileSync('jackpots.json', JSON.stringify(updated, null, 2));
}

run();
