const fs = require('fs');

const SOURCES = {
  // Mauritius (Lottotech)
  mu_loto: { url: 'https://lottotech.mu', regex: /Loto[\s\S]{0,160}?(Rs\.?\s*[\d,.]+\s*Million)/i, min: 4 },
  mu_lotoplus: { url: 'https://lottotech.mu', regex: /Loto\+[\s\S]{0,160}?(Rs\.?\s*[\d,.]+\s*Million)/i, min: 4 },
  mu_lotovert: { url: 'https://lottotech.mu', regex: /Loto\s*Vert[\s\S]{0,160}?(Rs\.?\s*[\d,.]+\s*Million)/i, min: 1 },

  // USA
  us_pb: { url: 'https://powerball.com', regex: /Estimated Jackpot[\s\S]{0,120}?(\$[\d,.]+\s*(?:Million|Billion))/i, min: 20 },
  us_mm: { url: 'https://megamillions.com', regex: /Estimated Jackpot[\s\S]{0,120}?(\$[\d,.]+\s*(?:Million|Billion))/i, min: 20 },

  // UK & EuroMillions
  gb_lotto: { url: 'https://national-lottery.co.uk', regex: /(£[\d,.]+\s*M(?:illion)?)/i, min: 2 },
  gb_em: { url: 'https://national-lottery.co.uk', regex: /(£[\d,.]+\s*M(?:illion)?)/i, min: 10 },
  fr_em: { url: 'https://euro-millions.com', regex: /(€[\d,.]+\s*Million)/i, min: 15 },
  es_em: { url: 'https://euro-millions.com', regex: /(€[\d,.]+\s*Million)/i, min: 15 },
  ie_em: { url: 'https://euro-millions.com', regex: /(€[\d,.]+\s*Million)/i, min: 15 },
  ch_em: { url: 'https://euro-millions.com', regex: /(€[\d,.]+\s*Million)/i, min: 15 },

  // France, Spain, Germany, Italy, Ireland, Switzerland
  fr_loto: { url: 'https://fdj.fr', regex: /([\d,.]+\s*millions?\s*€)/i, min: 2 },
  es_primi: { url: 'https://loteriasyapuestas.es', regex: /(€[\d,.]+\s*Million|[\d,.]+\s*millones)/i, min: 2 },
  de_6aus49: { url: 'https://lotto.de', regex: /([\d,.]+\s*Mio\.?\s*€)/i, min: 1 },
  de_ej: { url: 'https://eurojackpot.de', regex: /([\d,.]+\s*Mio\.?\s*€)/i, min: 10 },
  it_ej: { url: 'https://eurojackpot.de', regex: /([\d,.]+\s*Mio\.?\s*€)/i, min: 10 },
  it_super: { url: 'https://superenalotto.it', regex: /([\d,.]+\s*milioni\s*€|€\s*[\d,.]+\s*Million)/i, min: 5 },
  ie_lotto: { url: 'https://lottery.ie', regex: /(€[\d,.]+\s*Million)/i, min: 2 },
  ch_lotto: { url: 'https://swisslos.ch', regex: /(CHF\s*[\d,.]+\s*Million)/i, min: 1.5 },

  // Canada, Australia, New Zealand
  ca_649: { url: 'https://lotto649.com', regex: /(\$[\d,.]+\s*Million)/i, min: 5, prefix: 'CA' },
  ca_max: { url: 'https://lottomax.com', regex: /(\$[\d,.]+\s*Million)/i, min: 10, prefix: 'CA' },
  au_oz: { url: 'https://ozlotteries.com', regex: /(\$[\d,.]+\s*Million)/i, min: 3, prefix: 'AU' },
  au_pb: { url: 'https://ozlotteries.com', regex: /(\$[\d,.]+\s*Million)/i, min: 4, prefix: 'AU' },
  nz_pb: { url: 'https://mylotto.co.nz', regex: /(\$[\d,.]+\s*Million)/i, min: 4, prefix: 'NZ' },
  nz_lotto: { url: 'https://mylotto.co.nz', regex: /(\$[\d,.]+\s*Million)/i, min: 1, prefix: 'NZ' },

  // India, Brazil, Japan, Philippines, South Africa
  in_lotto: { url: 'https://lottoindia.com', regex: /(₹[\d,.]+\s*Crore)/i, min: 1 },
  br_mega: { url: 'https://caixa.gov.br', regex: /(R\$\s*[\d,.]+\s*milhões)/i, min: 3 },
  br_quina: { url: 'https://caixa.gov.br', regex: /(R\$\s*[\d,.]+\s*milhões)/i, min: 0.5 },
  jp_loto6: { url: 'https://takarakuji-official.jp', regex: /(¥[\d,.]+\s*Million|[\d,.]+\s*million\s*yen)/i, min: 100 },
  jp_loto7: { url: 'https://takarakuji-official.jp', regex: /(¥[\d,.]+\s*Million|[\d,.]+\s*Billion)/i, min: 300 },
  ph_ultra: { url: 'https://pcso.gov.ph', regex: /(₱[\d,.]+|Php\s*[\d,.]+)/i, min: 49500000 },
  ph_grand: { url: 'https://pcso.gov.ph', regex: /(₱[\d,.]+|Php\s*[\d,.]+)/i, min: 29700000 },
  za_pb: { url: 'https://national-lottery.com', regex: /(R\s*[\d,.]+\s*Million)/i, min: 5 },
  za_lotto: { url: 'https://national-lottery.com', regex: /(R\s*[\d,.]+\s*Million)/i, min: 2 },
};

async function run() {
  let existing = {};
  try {
    existing = JSON.parse(fs.readFileSync('jackpots.json', 'utf8'));
  } catch (e) {}

  const updated = {};
  const today = new Date().toISOString().split('T')[0];

  for (const [id, cfg] of Object.entries(SOURCES)) {
    try {
      const res = await fetch(cfg.url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml',
        },
      });
      if (!res.ok) continue;
      const html = await res.text();
      const cleanText = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
      const match = cleanText.match(cfg.regex);

      if (match && match[1]) {
        const val = parseFloat(match[1].replace(/[^0-9.]/g, ''));
        if (!isNaN(val) && (!cfg.min || val >= cfg.min)) {
          const formatted = (cfg.prefix || '') + match[1].replace(/\s+/g, ' ').trim();
          updated[id] = { jackpot: formatted, updatedAt: today };
          console.log(`Updated ${id}: ${formatted}`);
          continue;
        }
      }
      if (existing[id] && existing[id].updatedAt === today) {
        updated[id] = existing[id];
      }
    } catch (err) {
      console.log(`Skipped ${id}: ${err.message}`);
    }
  }

  updated.lastUpdated = new Date().toISOString();
  fs.writeFileSync('jackpots.json', JSON.stringify(updated, null, 2));
}

run();
