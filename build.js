import { readFileSync, writeFileSync } from 'fs';

const src = readFileSync('index.js', 'utf-8');
writeFileSync('dist/index.js', src);
console.log('Build complete');
