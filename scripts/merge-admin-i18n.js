/**
 * Merge admin i18n keys into main ar.json / en.json files.
 *
 * Run: node scripts/merge-admin-i18n.js
 */
const fs = require('fs');
const path = require('path');

function mergeDeep(target, source) {
  for (const key of Object.keys(source)) {
    if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
      if (!target[key]) target[key] = {};
      mergeDeep(target[key], source[key]);
    } else {
      target[key] = source[key];
    }
  }
  return target;
}

const i18nDir = path.join(__dirname, '..', 'i18n');

// Arabic
const arMain = JSON.parse(fs.readFileSync(path.join(i18nDir, 'ar.json'), 'utf-8'));
const arAdmin = JSON.parse(fs.readFileSync(path.join(i18nDir, 'admin-ar.json'), 'utf-8'));
const arMerged = mergeDeep(arMain, arAdmin);
fs.writeFileSync(path.join(i18nDir, 'ar.json'), JSON.stringify(arMerged, null, 2), 'utf-8');
console.log('✅ Merged admin keys into ar.json');

// English
const enMain = JSON.parse(fs.readFileSync(path.join(i18nDir, 'en.json'), 'utf-8'));
const enAdmin = JSON.parse(fs.readFileSync(path.join(i18nDir, 'admin-en.json'), 'utf-8'));
const enMerged = mergeDeep(enMain, enAdmin);
fs.writeFileSync(path.join(i18nDir, 'en.json'), JSON.stringify(enMerged, null, 2), 'utf-8');
console.log('✅ Merged admin keys into en.json');

console.log('\n🎉 Admin i18n merge complete!');