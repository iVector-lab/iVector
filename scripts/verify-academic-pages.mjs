import assert from 'node:assert/strict';
import * as htmlParser from 'next/dist/compiled/node-html-parser/index.js';
import { recordAnchor, recordHref, relatedRecords } from '../src/data/records.ts';
import { sitePath } from '../src/data/site.ts';
import { verifyMemberCards } from './verify-member-cards.mjs';

const linkValues = links => links.map(link => [link.text.trim(), link.getAttribute('href')]);
const expectedLinks = links => links.map(({ label, href }) => [label, sitePath(href)]);
const texts = (node, selector) => node.querySelectorAll(selector).map(item => item.text);

export function verifyAcademicPages(pages, snapshot) {
  const { homeIntroduction, about, researchAreas, projects, people, publications } = snapshot;
  const equal = (route, field, actual, expected) => assert.deepEqual(actual, expected, `${route} ${field}`);
  const main = route => {
    const parse = htmlParser.parse ?? htmlParser.default.parse;
    const node = parse(pages.get(route)).querySelector('main');
    assert.ok(node, `${route} main landmark`);
    return node;
  };
  const home = main('/');
  equal('/', 'introduction', home.querySelector('section[aria-labelledby="welcome"] p')?.text, homeIntroduction.text);
  const academic = researchAreas.length ? ['Explore Research', sitePath('/research/')] : people.length ? ['Meet the lab', sitePath('/people/')] : null;
  equal('/', 'hero links', linkValues(home.querySelectorAll('section[aria-labelledby="welcome"] a')), [
    ...(academic ? [academic] : []), ['Enter Virtual Lab', sitePath('/virtual-lab/')],
  ]);
  equal('/', 'featured destination', home.querySelector('a[data-featured]')?.getAttribute('href'), academic?.[1] ?? sitePath('/about/'));
  const previews = home.querySelectorAll('a[data-record-preview]');
  equal('/', 'previews', previews.map(link => [link.querySelector('h3')?.text, link.querySelector('p')?.text, link.getAttribute('href')]),
    [['research', researchAreas], ['projects', projects]].flatMap(([kind, records]) => records.slice(0, 3)
      .map(({ id, title, description }) => [title, description, sitePath(recordHref(kind, id))])));

  const aboutPage = main('/about/');
  equal('/about/', 'introduction', aboutPage.querySelector('[data-about-introduction]')?.text, about.introduction);
  const supporting = aboutPage.querySelectorAll('section').filter(section => section.querySelector('h2'));
  equal('/about/', 'supporting copy', supporting.map(section => [section.querySelector('h2').text, texts(section, 'p')]), [
    ...(about.vision || about.mission ? [['Vision and mission', [about.vision, about.mission].filter(Boolean)]] : []),
    ...(about.philosophy ? [['Research philosophy', [about.philosophy]]] : []),
    ...(about.environmentPhoto ? [['Our environment', []]] : []),
  ]);
  equal('/about/', 'actions', linkValues(aboutPage.querySelectorAll('[data-about-actions] a')), [
    ...(researchAreas.length ? [['Explore Research', sitePath('/research/')]] : []),
    ...(people.length ? [['Meet the lab', sitePath('/people/')]] : []),
  ]);
  const image = aboutPage.querySelector('img');
  equal('/about/', 'environment image', image && ['src', 'alt', 'width', 'height'].map(key => image.getAttribute(key)),
    about.environmentPhoto ? [sitePath(about.environmentPhoto.src), about.environmentPhoto.alt, String(about.environmentPhoto.width), String(about.environmentPhoto.height)] : null);

  for (const [route, records, emptyMessage] of [
    ['/research/', researchAreas, 'No research areas listed.'],
    ['/projects/', projects, 'No projects listed.'],
    ['/publications/', publications.toSorted((a, b) => b.year - a.year), 'No publications listed.'],
  ]) {
    const directory = main(route);
    const rows = directory.querySelectorAll('[data-record]');
    equal(route, 'record IDs and order', rows.map(row => row.id), records.map(record => recordAnchor(record.id)));
    if (!records.length) equal(route, 'empty message', texts(directory, 'p'), [emptyMessage]);
    records.forEach((record, index) => {
      const row = rows[index];
      const groups = relatedRecords(snapshot, record.id);
      const related = groups.flatMap(group => group.records);
      const resources = record.links ?? (record.paper ? [record.paper] : []);
      equal(route, `${record.id} title`, row.querySelector('h2')?.text, record.title);
      if (route === '/publications/') {
        equal(route, `${record.id} displayed copy`, texts(row, 'p'), [record.authors.join(', '), record.venue, ...groups.map(group => group.label)]);
      } else {
        equal(route, `${record.id} description`, texts(row, '[data-record-description]'), [record.description]);
        equal(route, `${record.id} subtitle`, texts(row, '[data-record-subtitle]'), record.subtitle ? [record.subtitle] : []);
        equal(route, `${record.id} category`, texts(row, '[data-record-category]'), record.category ? [record.category] : []);
        equal(route, `${record.id} related groups`, texts(row, '[data-related-records] p'), groups.map(group => group.label));
      }
      equal(route, `${record.id} displayed year`, row.querySelector('time')?.text, record.year ? String(record.year) : undefined);
      equal(route, `${record.id} year`, row.querySelector('time')?.getAttribute('datetime'), record.year ? String(record.year) : undefined);
      equal(route, `${record.id} links`, linkValues(row.querySelectorAll('a')), [
        ...expectedLinks(resources), ...expectedLinks(related.filter(item => item.href)),
      ]);
      equal(route, `${record.id} related members`, texts(row, '[data-related-member]'),
        related.filter(item => !item.href).map(item => item.label));
    });
  }
  try { verifyMemberCards(pages.get('/people/'), snapshot); }
  catch (error) { throw new Error(`/people/ ${error.message}`, { cause: error }); }
}
