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
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });
    if (!res.ok) return null;
    return await res.text();
  } catch (e) {
    return null;
  }
}

async function run() {
  let current = { ...DEFAULT_JACKPOTS };
  try {
    const raw = fs.readFileSync('jackpots.json', 'utf8');
    const parsed = JSON.parse(raw);
    current = { ...DEFAULT_JACKPOTS, ...parsed };
  } catch (e) {
    console.log('Resetting jackpots.json to defaults...');
  }

  // 1. Mauritius Loto & Loto+ (Lottotech)
  const muHtml = await fetchText('https://lottotech.mu');
  if (muHtml) {
    const muMatches = muHtml.match(/Rs\s*[\d,.]+\s*Million/gi);
    if (muMatches && muMatches[0]) {
      current.mu_loto.jackpot = muMatches[0].replace(/\s+/g, ' ');
    }
    if (muMatches && muMatches[1]) {
      current.mu_lotoplus.jackpot = muMatches[1].replace(/\s+/g, ' ');
    }
  }

  // 2. US Powerball
  const pbHtml = await fetchText('https://powerball.com');
  if (pbHtml) {
    const pbMatch = pbHtml.match(/\$\s*[\d,.]+\s*Million/i);
    if (pbMatch) current.us_pb.jackpot = pbMatch[0].replace(/\s+/g, ' ');
  }

  // 3. US Mega Millions (skip small "$5 million" secondary prize banner)
  const mmHtml = await fetchText('https://megamillions.com');
  if (mmHtml) {
    const mmMatches = mmHtml.match(/\$\s*[\d,.]+\s*Million/gi);
    if (mmMatches) {
      const validJackpot = mmMatches.find((m) => {
        const val = parseFloat(m.replace(/[^0-9.]/g, ''));
        return val >= 20;
      });
      if (validJackpot) current.us_mm.jackpot = validJackpot.replace(/\s+/g, ' ');
    }
  }

  // 4. South Africa PowerBall
  const zaHtml = await fetchText('https://nationallottery.co.za');
  if (zaHtml) {
    const zaMatch = zaHtml.match(/R\s*[\d,.]+\s*Million/i);
    if (zaMatch) current.za_pb.jackpot = zaMatch[0].replace(/\s+/g, ' ');
  }

  current.lastUpdated = new Date().toISOString();
  fs.writeFileSync('jackpots.json', JSON.stringify(current, null, 2));
  console.log('Updated jackpots.json successfully');
}

run();
