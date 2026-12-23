const fs = require('fs');
const { chromium } = require('playwright');

function matchClean(text, regex, minVal = 1) {
  if (!text) return null;
  const clean = text.replace(/\s+/g, ' ');
  const m = clean.match(regex);
  if (!m || !m[1]) return null;
  const num = parseFloat(m[1].replace(/[^0-9.]/g, ''));
  if (isNaN(num) || num < minVal) return null;
  return m[1].replace(/\s+/g, ' ').trim();
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  });
  const page = await context.newPage();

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

  async function getPageText(url) {
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.waitForTimeout(2500);
      return await page.evaluate(() => document.body.innerText);
    } catch (e) {
      console.log(`Failed ${url}: ${e.message}`);
      return '';
    }
  }

  // 1. Mauritius — Lottotech (Loto, Loto+, Loto Vert)
  const muText = await getPageText('https://lottotech.mu');
  save('mu_loto', matchClean(muText, /Loto\b(?!\s*\+|\s*Vert)[\s\S]{0,120}?(Rs\.?\s*[\d,.]+\s*Million)/i, 4));
  save('mu_lotoplus', matchClean(muText, /Loto\+[\s\S]{0,120}?(Rs\.?\s*[\d,.]+\s*Million)/i, 4));
  save('mu_lotovert', matchClean(muText, /Loto\s*Vert[\s\S]{0,120}?(Rs\.?\s*[\d,.]+\s*Million)/i, 1));

  // 2. USA — Powerball & Mega Millions
  const pbText = await getPageText('https://powerball.com');
  save('us_pb', matchClean(pbText, /Estimated Jackpot[\s\S]{0,80}?(\$[\d,.]+\s*(?:Million|Billion))/i, 20));

  const mmText = await getPageText('https://megamillions.com');
  save('us_mm', matchClean(mmText, /Estimated Jackpot[\s\S]{0,80}?(\$[\d,.]+\s*(?:Million|Billion))/i, 20));

  // 3. EuroMillions (Exact Next Draw Jackpot, ignoring static €17M minimum text)
  const emText = await getPageText('https://euro-millions.com');
  const emEur = matchClean(emText, /estimated EuroMillions jackpot:\s*(€[\d,.]+\s*Million)/i, 17);
  ['fr_em', 'es_em', 'ie_em', 'ch_em'].forEach((id) => save(id, emEur));

  const ukEmText = await getPageText('https://national-lottery.co.uk');
  save('gb_em', matchClean(ukEmText, /(£[\d,.]+\s*M(?:illion)?)/i, 14));

  const ukLottoText = await getPageText('https://national-lottery.co.uk');
  save('gb_lotto', matchClean(ukLottoText, /(£[\d,.]+\s*M(?:illion)?)/i, 2));

  // 4. France, Germany, Italy, Spain, Ireland, Switzerland
  const fdjText = await getPageText('https://fdj.fr');
  save('fr_loto', matchClean(fdjText, /Jackpot\s*:\s*([\d,.]+\s*millions?\s*€)/i, 2));

  const deText = await getPageText('https://lotto.de');
  save('de_6aus49', matchClean(deText, /([\d,.]+\s*Mio\.?\s*€)/i, 1));

  const ejText = await getPageText('https://eurojackpot.de');
  const ejVal = matchClean(ejText, /([\d,.]+\s*Mio\.?\s*€)/i, 10);
  save('de_ej', ejVal);
  save('it_ej', ejVal);

  const itText = await getPageText('https://superenalotto.it');
  save('it_super', matchClean(itText, /([\d,.]+\s*milioni\s*€|€\s*[\d,.]+\s*Million)/i, 5));

  const esText = await getPageText('https://loteriasyapuestas.es');
  save('es_primi', matchClean(esText, /(€[\d,.]+\s*Million|[\d,.]+\s*millones)/i, 2));

  const ieText = await getPageText('https://lottery.ie');
  save('ie_lotto', matchClean(ieText, /Lotto[\s\S]{0,100}?(€[\d,.]+\s*Million)/i, 2));

  const chText = await getPageText('https://swisslos.ch');
  save('ch_lotto', matchClean(chText, /(CHF\s*[\d,.]+\s*Million)/i, 1.5));

  // 5. Canada, Australia, New Zealand, South Africa, Brazil, Japan, Philippines
  const ca649Text = await getPageText('https://lotto649.com');
  const ca649Val = matchClean(ca649Text, /(\$[\d,.]+\s*Million)/i, 5);
  save('ca_649', ca649Val ? 'CA' + ca649Val : null);

  const caMaxText = await getPageText('https://lottomax.com');
  const caMaxVal = matchClean(caMaxText, /(\$[\d,.]+\s*Million)/i, 10);
  save('ca_max', caMaxVal ? 'CA' + caMaxVal : null);

  const auText = await getPageText('https://ozlotteries.com');
  const auOzVal = matchClean(auText, /Oz Lotto[\s\S]{0,100}?(\$[\d,.]+\s*Million)/i, 3);
  const auPbVal = matchClean(auText, /Powerball[\s\S]{0,100}?(\$[\d,.]+\s*Million)/i, 4);
  save('au_oz', auOzVal ? 'AU' + auOzVal : null);
  save('au_pb', auPbVal ? 'AU' + auPbVal : null);

  const nzText = await getPageText('https://mylotto.co.nz');
  const nzPbVal = matchClean(nzText, /Powerball[\s\S]{0,100}?(\$[\d,.]+\s*Million)/i, 4);
  save('nz_pb', nzPbVal ? 'NZ' + nzPbVal : null);

  const zaText = await getPageText('https://nationallottery.co.za');
  save('za_pb', matchClean(zaText, /PowerBall[\s\S]{0,120}?(R[\d,.]+\s*Million)/i, 5));
  save('za_lotto', matchClean(zaText, /LOTTO[\s\S]{0,120}?(R[\d,.]+\s*Million)/i, 2));

  await browser.close();

  updated.lastUpdated = new Date().toISOString();
  fs.writeFileSync('jackpots.json', JSON.stringify(updated, null, 2));
}

run();
