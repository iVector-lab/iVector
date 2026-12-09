import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import parser from 'next/dist/compiled/node-html-parser/index.js';
import { approved } from '../src/data/approved-content.ts';
import { navigation, sitePath } from '../src/data/site.ts';
import { verifyAcademicPages } from './verify-academic-pages.mjs';

const prefix = sitePath('/');
const routes = [...navigation.map(({ href }) => href), '/dashboard/', '/404.html'];
const pages = new Map();
for (const route of routes) {
  const file = `out${route.endsWith('/') ? route + 'index.html' : route}`;
  const html = readFileSync(file, 'utf8');
  pages.set(route, html);
  const page = parser.parse(html);
  assert.ok(page.querySelector('main'), `Missing main landmark in ${file}`);
  for (const element of page.querySelectorAll('a[href], img[src], script[src], link[href]')) {
    if (element.getAttribute('rel') === 'preconnect') continue;
    const url = element.getAttribute('href') ?? element.getAttribute('src');
    if (!url?.startsWith('/') || url.startsWith('//')) continue;
    assert.ok(url.startsWith(prefix), `${file} points outside ${prefix}: ${url}`);
    const path = decodeURIComponent(new URL(url, 'https://example.test').pathname.slice(prefix.length));
    assert.ok(existsSync(`out/${path}`) || existsSync(`out/${path}.html`), `${file} references missing output: ${url}`);
  }
}
verifyAcademicPages(pages, approved);
console.log('Pages export matches the approved snapshot and all local links and assets resolve.');
