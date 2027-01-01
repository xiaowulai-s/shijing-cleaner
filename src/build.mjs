import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '..');
let html = fs.readFileSync(path.join(dir, 'index.template.html'), 'utf8');
const css = fs.readFileSync(path.join(dir, 'styles.css'), 'utf8');
const js = fs.readFileSync(path.join(dir, 'app.js'), 'utf8');

if (js.includes('</script')) throw new Error('app.js contains </script');
html = html.replace('/*__CSS__*/', () => css).replace('/*__JS__*/', () => js);
const out = path.join(root, 'index.html');
fs.writeFileSync(out, html, 'utf8');
const assetsDir = path.join(root, 'assets');
fs.mkdirSync(assetsDir, { recursive: true });
fs.writeFileSync(path.join(assetsDir, 'index_live.html'), html, 'utf8');
fs.copyFileSync(path.join(dir, 'rulepack.json'), path.join(assetsDir, 'rulepack.json'));
console.log('built', out, (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1) + ' KB');
