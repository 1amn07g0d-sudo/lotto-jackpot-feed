import fs from 'node:fs/promises';

const TARGET_URL = 'https://loterienationale.mu'; // Replace with the exact URL you are scraping
const OUTPUT_FILE = 'jackpots.json';

async function scrapeJackpots() {
  try {
    // 1. Fetch the page (mimic a standard browser User-Agent to avoid basic blocks)
    const response = await fetch(TARGET_URL, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP error! Status: ${response.status}`);
    }

    const html = await response.text();

    // 2. Extract the jackpot values
    // Replace these regex patterns with the exact HTML structure of your target site.
    // Example: looks for "Rs 15,000,000" or "Rs 15M"
    const lotoMatch = html.match(/Loto[\s\S]*?(Rs\s?[\d,.]+\s?(?:Million|M)?)/i);
    const lotoPlusMatch = html.match(/Loto\s?Plus[\s\S]*?(Rs\s?[\d,.]+\s?(?:Million|M)?)/i);

    const data = {
      lastUpdated: new Date().toISOString(),
      jackpots: {
        loto: lotoMatch ? lotoMatch[1].trim() : null,
        lotoPlus: lotoPlusMatch ? lotoPlusMatch[1].trim() : null,
      },
    };

    // 3. Guard against empty scrapes before overwriting your JSON file
    if (!data.jackpots.loto) {
      throw new Error('Failed to parse jackpot amount from HTML. Check your selectors.');
    }

    // 4. Write formatted JSON for clean git diffs
    await fs.writeFile(OUTPUT_FILE, JSON.stringify(data, null, 2) + '\n', 'utf8');
    console.log('Successfully updated jackpots.json:', data);

  } catch (error) {
    console.error('Scrape failed:', error.message);
    // Exiting with code 1 alerts GitHub Actions that the job failed
    process.exit(1);
  }
}

scrapeJackpots();
