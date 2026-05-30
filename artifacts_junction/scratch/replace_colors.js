const fs = require('fs');
const path = require('path');

const srcDir = 'd:\\workspace-ai\\ipcc\\frontend\\src';

function walk(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      walk(fullPath);
    } else if (file.endsWith('.tsx') || file.endsWith('.ts')) {
      let content = fs.readFileSync(fullPath, 'utf8');
      let replaced = false;

      // Replace hardcoded color codes
      if (content.includes('#0F6FDE')) {
        content = content.replace(/#0F6FDE/g, 'var(--primary-color)');
        replaced = true;
      }
      if (content.includes('#0f6fde')) {
        content = content.replace(/#0f6fde/g, 'var(--primary-color)');
        replaced = true;
      }
      // Let's also check if there are other hardcoded primary color indicators, like button styles that specify background: '#0F6FDE'
      // We can also replace them.

      if (replaced) {
        fs.writeFileSync(fullPath, content, 'utf8');
        console.log(`Updated: ${fullPath}`);
      }
    }
  }
}

walk(srcDir);
console.log('Color replacement complete!');
