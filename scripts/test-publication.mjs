import assert from 'node:assert/strict';
import { publishedEntries } from '../src/lib/publication.js';

// Synthetic entries keep this regression check independent from the live
// collection and dist output.
const projects = [
  { id: 'public-project', data: { title: 'Public project', draft: false } },
  { id: 'draft-project', data: { title: 'Synthetic unpublished project', draft: true } },
];
const notes = [
  { id: 'public-note', data: { title: 'Public note', draft: false } },
  { id: 'draft-note', data: { title: 'Synthetic private note', draft: true } },
];

const publicProjects = publishedEntries(projects);
const publicNotes = publishedEntries(notes);

assert.deepEqual(publicProjects.map(({ id }) => id), ['public-project']);
assert.deepEqual(publicNotes.map(({ id }) => id), ['public-note']);

// Model the route families that share these lists: pages/static paths, feeds,
// graph and agent/search exports must all receive only the published entries.
for (const output of [
  [...publicProjects, ...publicNotes], // home and collection pages
  [...publicProjects, ...publicNotes], // static route and OG image paths
  publicNotes, // RSS and note listing
  [...publicProjects, ...publicNotes], // graph, llms and agent exports
]) {
  const serialized = JSON.stringify(output);
  assert.equal(serialized.includes('Synthetic unpublished project'), false);
  assert.equal(serialized.includes('Synthetic private note'), false);
}

// Existing entries without a draft field remain published by default.
assert.deepEqual(publishedEntries([{ id: 'legacy', data: {} }]).map(({ id }) => id), ['legacy']);

console.log('Publication rule regression checks passed (synthetic fixtures only).');
