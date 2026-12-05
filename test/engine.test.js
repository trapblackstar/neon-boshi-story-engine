import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { timelineInStoryOrder, validateStory } from '../src/engine.js';

const examplePath = new URL('../examples/clocktower.json', import.meta.url);
const cliPath = fileURLToPath(new URL('../bin/neon-boshi.js', import.meta.url));
const example = () => JSON.parse(readFileSync(examplePath, 'utf8'));
const codes = (story) => validateStory(story).errors.map(({ code }) => code);
const cli = (...args) => spawnSync(process.execPath, [cliPath, ...args], { encoding: 'utf8' });

test('synthetic example validates with one open setup', () => {
  assert.deepEqual(validateStory(example()), { errors: [], openForeshadowing: ['blue-envelope'] });
});

test('timeline sorts flashbacks and preserves input order on a tie', () => {
  const story = example();
  story.timeline[2].tick = 4;
  assert.deepEqual(timelineInStoryOrder(story).map(({ id }) => id), ['loan-key', 'find-reed', 'hear-note']);
  assert.deepEqual(story.timeline.map(({ id }) => id), ['hear-note', 'loan-key', 'find-reed']);
});

test('unknown chapter and character references identify their fields', () => {
  const story = example();
  story.timeline[0].chapter = 'missing';
  story.timeline[0].characters.push('missing');
  assert.deepEqual(validateStory(story).errors.map(({ path }) => path),
    ['timeline[0].chapter', 'timeline[0].characters[1]']);
});

test('duplicate IDs and chapter positions are rejected', () => {
  const story = example();
  story.characters.push({ ...story.characters[0] });
  story.chapters[1].order = 1;
  assert.deepEqual(codes(story), ['DUPLICATE_ID', 'DUPLICATE_ORDER']);
});

test('payoff before setup is rejected and payoff in the same chapter is permitted', () => {
  const story = example();
  story.foreshadowing[0].setup = 'first-bell';
  assert.deepEqual(codes(story), []);
  story.foreshadowing[0].payoff = 'night-shift';
  assert.deepEqual(codes(story), ['PAYOFF_ORDER']);
});

test('inclusive overlaps conflict only for distinct values of the same fact', () => {
  const story = example();
  story.canon[1].from = 3;
  assert.deepEqual(codes(story), ['CANON_CONTRADICTION']);
  story.canon[1].value = 'held';
  assert.deepEqual(codes(story), []);
  story.canon[1].value = 'loaned';
  story.canon[1].character = 'mina';
  assert.deepEqual(codes(story), []);
});

test('unbounded facts conflict with differing bounded facts', () => {
  const story = example();
  delete story.canon[1].from;
  assert.deepEqual(codes(story), ['CANON_CONTRADICTION']);
});

test('malformed story, malformed rows, and reversed canon intervals produce diagnostics', () => {
  assert.deepEqual(codes(null), ['TYPE']);
  assert.equal(codes({}).length, 5);
  const story = example();
  story.timeline.push(null);
  story.canon[1].to = 0;
  assert.deepEqual(codes(story), ['TYPE', 'CANON_RANGE']);
});

test('CLI validates and prints a chronological timeline', () => {
  const story = fileURLToPath(examplePath);
  const validation = cli('validate', story);
  assert.equal(validation.status, 0, validation.stderr);
  assert.match(validation.stdout, /Open foreshadowing: blue-envelope/);
  const timeline = cli('timeline', story);
  assert.equal(timeline.status, 0, timeline.stderr);
  assert.deepEqual(timeline.stdout.trim().split('\n').map((line) => line.split('\t')[0]), ['4', '10', '12']);
});

test('CLI distinguishes continuity failures from input and usage errors', (context) => {
  const directory = mkdtempSync(join(tmpdir(), 'neon-boshi-'));
  context.after(() => rmSync(directory, { recursive: true, force: true }));
  const file = join(directory, 'story.json');
  const story = example();
  story.canon[1].from = 3;
  writeFileSync(file, JSON.stringify(story));
  const contradiction = cli('validate', file);
  assert.equal(contradiction.status, 1);
  assert.match(contradiction.stderr, /CANON_CONTRADICTION/);
  writeFileSync(file, '{');
  assert.equal(cli('validate', file).status, 2);
  assert.equal(cli('validate').status, 2);
});
