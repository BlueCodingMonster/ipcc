const fs = require('fs');
const path = require('path');
const http = require('https');

const FONT_DIR = 'd:\\workspace-ai\\ipcc\\frontend\\src\\assets\\fonts';
const CSS_PATH = 'd:\\workspace-ai\\ipcc\\frontend\\src\\fonts.css';

// Make sure target directory exists
if (!fs.existsSync(FONT_DIR)) {
  fs.mkdirSync(FONT_DIR, { recursive: true });
}

// Google Fonts CSS URL
const fontsCssUrl = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap';

// User Agent to simulate modern browser (so we get woff2)
const options = {
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  }
};

function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    http.get(url, (response) => {
      if (response.statusCode !== 200) {
        reject(new Error(`Failed to download ${url}: ${response.statusCode}`));
        return;
      }
      response.pipe(file);
      file.on('finish', () => {
        file.close(resolve);
      });
    }).on('error', (err) => {
      fs.unlink(dest, () => reject(err));
    });
  });
}

http.get(fontsCssUrl, options, (res) => {
  let body = '';
  res.on('data', (chunk) => body += chunk);
  res.on('end', async () => {
    // Parse font URLs
    const regex = /url\((https:\/\/fonts\.gstatic\.com\/s\/[^)]+)\)/g;
    let match;
    const urls = [];
    while ((match = regex.exec(body)) !== null) {
      urls.push(match[1]);
    }

    console.log(`Found ${urls.length} font files to download.`);
    
    // We will download each font file and rewrite the CSS
    let localCss = body;
    for (let i = 0; i < urls.length; i++) {
      const url = urls[i];
      const filename = path.basename(url);
      const destPath = path.join(FONT_DIR, filename);
      
      console.log(`Downloading (${i + 1}/${urls.length}): ${filename}...`);
      try {
        await downloadFile(url, destPath);
        // Replace remote URL with local path
        localCss = localCss.replace(url, `./assets/fonts/${filename}`);
      } catch (err) {
        console.error(`Failed to download ${url}:`, err.message);
      }
    }

    // Save the local fonts CSS
    fs.writeFileSync(CSS_PATH, localCss);
    console.log(`Saved local fonts CSS to ${CSS_PATH}`);
  });
}).on('error', (err) => {
  console.error('Error fetching Google Fonts CSS:', err.message);
});
