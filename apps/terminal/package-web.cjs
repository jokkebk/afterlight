const {copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync} = require('node:fs');
const {dirname, join, resolve} = require('node:path');
const {files} = require('./renderer-files.cjs');

const root = resolve(__dirname, '../..');
const output = join(root, '.build');
mkdirSync(output, {recursive:true});
const dest = mkdtempSync(join(output, 'terminal-web-'));
const entry = 'apps/terminal/index.html';
const extra = [
  'apps/terminal/web.mjs', 'apps/terminal/web-shell.mjs', 'apps/terminal/web.css',
  ...['xterm','addon-webgl','addon-unicode11'].map(name =>
    'apps/terminal/node_modules/@xterm/' + name + '/LICENSE'),
  'LICENSE', 'THIRD_PARTY.md', 'lib/crt/cabinets/fonts/README.md', 'lib/crt/cabinets/sounds/README.md'
];

for (const name of [...files, ...extra]) {
  if (name === entry) continue;
  const target = join(dest, name);
  mkdirSync(dirname(target), {recursive:true});
  copyFileSync(join(root, name), target);
}
const html = readFileSync(join(root, entry), 'utf8');
if (!html.includes('<head>') || !html.includes('src="./terminal.mjs"'))
  throw Error('The desktop renderer entry changed; update the browser packager.');
writeFileSync(join(dest, 'index.html'), html
  .replace('<head>', `<head>\n  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; base-uri 'self'; form-action 'none'">\n  <base href="./apps/terminal/">\n  <meta name="viewport" content="width=device-width, initial-scale=1">`)
  .replace('Afterlight · Terminal', 'Afterlight · Browser terminal')
  .replace('</head>', '  <meta name="description" content="Try Afterlight’s simulated shell and seven CRT desks in your browser.">\n  <link rel="stylesheet" href="./web.css">\n</head>')
  .replace('src="./terminal.mjs"', 'src="./web.mjs"'));
console.log(dest);
