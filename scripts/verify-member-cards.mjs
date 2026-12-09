import assert from 'node:assert/strict';
import * as htmlParser from 'next/dist/compiled/node-html-parser/index.js';
import { memberAlternateName, memberResources } from '../src/data/content.ts';
import { memberGroups, roleHeadings, studentStatuses } from '../src/data/member-roles.ts';
import { profileRelatedRecords, recordAnchor } from '../src/data/records.ts';
import { sitePath } from '../src/data/site.ts';

export function verifyMemberCards(html, snapshot) {
  const parse = htmlParser.parse ?? htmlParser.default.parse;
  const page = parse(html);
  const groups = memberGroups(snapshot.people);
  const sections = page.querySelectorAll('[data-record-group]');
  assert.deepEqual(sections.map(section => section.querySelector('h2')?.text), groups.map(([role]) => roleHeadings[role]), 'Member role order');
  const members = groups.flatMap(([, records]) => records);
  const cards = page.querySelectorAll('[data-record]');
  assert.deepEqual(cards.map(card => card.id), members.map(person => recordAnchor(person.id)), 'Member IDs and order');
  for (const [index, section] of sections.entries()) {
    assert.deepEqual(section.querySelectorAll('[data-record]').map(card => card.id),
      groups[index][1].map(person => recordAnchor(person.id)), 'Members under each role');
  }
  for (const [index, person] of members.entries()) {
    const card = cards[index];
    const heading = card.querySelector('h3');
    const alternate = memberAlternateName(person.name, person.alternateName);
    assert.equal(heading?.text, person.name, person.id);
    assert.equal(heading.parentNode.querySelector('p')?.text, alternate, person.id);
    assert.deepEqual(card.querySelectorAll('dd').map(node => node.text),
      [person.studentId, person.nationality, person.status && studentStatuses[person.status]].filter(Boolean), person.id);
    assert.equal(card.querySelector('h4 + p')?.text, person.interests, person.id);
    assert.deepEqual(card.querySelectorAll('[aria-label="Skills"] li').map(node => node.text), [...new Set(person.skills)], person.id);
    const { groups, morePublications } = profileRelatedRecords(snapshot, person.id);
    const related = groups.flatMap(group => group.records);
    const links = groups.flatMap(group => [
      ...group.records.filter(record => record.href).map(({ label, href }) => [label, sitePath(href)]),
      ...(group.kind === 'publications' && morePublications ? [[morePublications.label, sitePath(morePublications.href)]] : []),
    ]);
    assert.deepEqual(card.querySelectorAll('[data-related-member]').map(node => node.text), related.filter(record => !record.href).map(record => record.label), person.id);
    assert.equal(card.querySelector('button[aria-label^="Copy email"]'), null, person.id);
    if (person.email) links.push([person.email, 'mailto:' + person.email]);
    links.push(...memberResources(person).map(({ label, href }) => [label, href]));
    assert.deepEqual(card.querySelectorAll('a').map(link => [link.text, link.getAttribute('href')]), links, person.id);
    const image = card.querySelector('img');
    assert.equal(image?.getAttribute('src'), person.photo && sitePath(person.photo.src), person.id);
    assert.equal(image?.getAttribute('alt'), person.photo?.alt, person.id);
    assert.equal(card.querySelector('span[aria-hidden="true"]')?.text, person.initials || Array.from(person.name)[0], person.id);
  }
}
