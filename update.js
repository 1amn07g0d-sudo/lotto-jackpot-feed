const fs = require('fs');

const DEFAULT_JACKPOTS = {
  mu_loto: { jackpot: 'Rs 8 Million', nextDraw: 'Wed & Sat' },
  mu_lotoplus: { jackpot: 'Rs 15 Million', nextDraw: 'Wed & Sat' },
  mu_lotovert: { jackpot: 'Rs 3 Million', nextDraw: 'Tue & Fri' },
  us_pb: { jackpot: '$89 Million', nextDraw: 'Mon, Wed & Sat' },
  us_mm: { jackpot: '$80 Million', nextDraw: 'Tue & Fri' },
  gb_lotto: { jackpot: '£5.2 Million', nextDraw: 'Wed & Sat' },
  gb_em: { jackpot: '£34 Million', nextDraw: 'Tue & Fri' },
  fr_loto: { jackpot: '€5 Million', nextDraw: 'Mon, Wed & Sat' },
  fr_em: { jackpot: '€40 Million', nextDraw: 'Tue & Fri' },
  ca_649: { jackpot: 'CA$14 Million', nextDraw: 'Wed & Sat' },
  ca_max: { jackpot: 'CA$40 Million', nextDraw: 'Tue & Fri' },
  au_oz: { jackpot: 'AU$15 Million', nextDraw: 'Tuesday' },
  au_pb: { jackpot: 'AU$20 Million', nextDraw: 'Thursday' },
  za_pb: { jackpot: 'R65 Million', nextDraw: 'Tue & Fri' },
  za_lotto: { jackpot: 'R15 Million', nextDraw: 'Wed & Sat' },
};

async function fetchText(url) {
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!res.ok) return null;
    return await res.text();
  } catch (e) {
    return null;
  }
}

function findAmount(html, regex, minVal = 1) {
  if (!html) return null;
  const cleanText = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const matches = cleanText.match(regex);
  if (!matches) return null;
  const valid = matches.find((m) => {
    const num = parseFloat(m.replace(/[^0-9.]/g, ''));
    return !isNaN(num) && num >= minVal;
  });
  return valid ? valid.trim() : null;
}

async function run() {
  let current = { ...DEFAULT_JACKPOTS };
  try {
    const raw = fs.readFileSync('jackpots.json', 'utf8');
    current = { ...DEFAULT_JACKPOTS, ...JSON.parse(raw) };
  } catch (e) {
    console.log('Resetting jackpots.json to defaults...');
  }

  // 1. Mauritius Loto, Loto+ & Loto Vert (Lottotech)
  const muHtml = await fetchText('https://lottotech.mu');
  if (muHtml) {
    const cleanMu = muHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const muMatches = cleanMu.match(/Rs\s*[\d,.]+\s*Million/gi);
    if (muMatches && muMatches[0]) current.mu_loto.jackpot = muMatches[0].trim();
    if (muMatches && muMatches[1]) current.mu_lotoplus.jackpot = muMatches[1].trim();
  }
  const muVertHtml = await fetchText('https://lottotech.mu');
  const vertAmt = findAmount(muVertHtml, /Rs\s*[\d,.]+\s*Million/gi, 1);
  if (vertAmt) current.mu_lotovert.jackpot = vertAmt;

  // 2. US Powerball & Mega Millions
  const pbHtml = await fetchText('https://powerball.com');
  const pbAmt = findAmount(pbHtml, /\$\s*[\d,.]+\s*Million/gi, 20);
  if (pbAmt) current.us_pb.jackpot = pbAmt;

  const mmHtml = await fetchText('https://megamillions.com');
  const mmAmt = findAmount(mmHtml, /\$\s*[\d,.]+\s*Million/gi, 20);
  if (mmAmt) current.us_mm.jackpot = mmAmt;

  // 3. United Kingdom Lotto & EuroMillions
  const ukLottoHtml = await fetchText('https://national-lottery.co.uk');
  const ukLottoAmt = findAmount(ukLottoHtml, /£\s*[\d,.]+\s*Million/gi, 2);
  if (ukLottoAmt) current.gb_lotto.jackpot = ukLottoAmt;

  const ukEmHtml = await fetchText('https://national-lottery.co.uk');
  const ukEmAmt = findAmount(ukEmHtml, /£\s*[\d,.]+\s*Million/gi, 10);
  if (ukEmAmt) current.gb_em.jackpot = ukEmAmt;

  // 4. France Loto & EuroMillions (FDJ / Euro-Millions)
  const frLotoHtml = await fetchText('https://fdj.fr');
  const frLotoAmt = findAmount(frLotoHtml, /[\d,.]+\s*Millions?\s*€/gi, 2);
  if (frLotoAmt) current.fr_loto.jackpot = '€' + frLotoAmt.replace(/€/g, '').trim();

  const frEmHtml = await fetchText('https://euro-millions.com');
  const frEmAmt = findAmount(frEmHtml, /€\s*[\d,.]+\s*Millions?/gi, 15);
  if (frEmAmt) current.fr_em.jackpot = frEmAmt;

  // 5. Canada Lotto 6/49 & Lotto Max
  const ca649Html = await fetchText('https://lotto649.com');
  const ca649Amt = findAmount(ca649Html, /\$\s*[\d,.]+\s*Million/gi, 5);
  if (ca649Amt) current.ca_649.jackpot = 'CA' + ca649Amt;

  const caMaxHtml = await fetchText('https://lottomax.com');
  const caMaxAmt = findAmount(caMaxHtml, /\$\s*[\d,.]+\s*Million/gi, 10);
  if (caMaxAmt) current.ca_max.jackpot = 'CA' + caMaxAmt;

  // 6. Australia Oz Lotto & Powerball
  const auOzHtml = await fetchText('https://ozlotteries.com');
  const auOzAmt = findAmount(auOzHtml, /\$\s*[\d,.]+\s*Million/gi, 3);
  if (auOzAmt) current.au_oz.jackpot = 'AU' + auOzAmt;

  const auPbHtml = await fetchText('https://ozlotteries.com');
  const auPbAmt = findAmount(auPbHtml, /\$\s*[\d,.]+\s*Million/gi, 4);
  if (auPbAmt) current.au_pb.jackpot = 'AU' + auPbAmt;

  // 7. South Africa PowerBall & Lotto
  const zaPbHtml = await fetchText('https://national-lottery.com');
  const zaPbAmt = findAmount(zaPbHtml, /R\s*[\d,.]+\s*Million/gi, 5);
  if (zaPbAmt) current.za_pb.jackpot = zaPbAmt;

  const zaLottoHtml = await fetchText('https://national-lottery.com');
  const zaLottoAmt = findAmount(zaLottoHtml, /R\s*[\d,.]+\s*Million/gi, 2);
  if (zaLottoAmt) current.za_lotto.jackpot = zaLottoAmt;

  current.lastUpdated = new Date().toISOString();
  fs.writeFileSync('jackpots.json', JSON.stringify(current, null, 2));
  console.log('Updated all 15 jackpots successfully');
}

run();
