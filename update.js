const fs = require('fs');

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
  const current = JSON.parse(fs.readFileSync('jackpots.json', 'utf8'));

  // 1. Mauritius Loto (Lottotech)
  const muHtml = await fetchText('https://lottotech.mu');
  if (muHtml) {
    const muMatch = muHtml.match(/Rs\s*[\d,.]+\s*Million/i);
    if (muMatch) current.mu_loto.jackpot = muMatch[0].replace(/\s+/g, ' ');
  }

  // 2. US Powerball
  const pbHtml = await fetchText('https://powerball.com');
  if (pbHtml) {
    const pbMatch = pbHtml.match(/\$\s*[\d,.]+\s*Million/i);
    if (pbMatch) current.us_pb.jackpot = pbMatch[0].replace(/\s+/g, ' ');
  }

  // 3. US Mega Millions
  const mmHtml = await fetchText('https://megamillions.com');
  if (mmHtml) {
    const mmMatch = mmHtml.match(/\$\s*[\d,.]+\s*Million/i);
    if (mmMatch) current.us_mm.jackpot = mmMatch[0].replace(/\s+/g, ' ');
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
