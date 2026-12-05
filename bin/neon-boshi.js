#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { timelineInStoryOrder, validateStory } from '../src/engine.js';

function main([command, file, ...extra]) {
  const usage = 'Usage: neon-boshi <validate|timeline> <story.json>';
  if (command === '--help' && !file) {
    console.log(usage);
    return 0;
  }
  if (!['validate', 'timeline'].includes(command) || !file || extra.length) {
    console.error(usage);
    return 2;
  }

  let story;
  try {
    story = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    console.error(`Could not read story JSON: ${error.message}`);
    return 2;
  }

  const result = validateStory(story);
  if (result.errors.length) {
    for (const { code, path, message } of result.errors) console.error(`${code} ${path}: ${message}`);
    return 1;
  }

  if (command === 'timeline') {
    for (const event of timelineInStoryOrder(story)) {
      console.log(`${event.tick}\t${event.chapter}\t${event.summary}`);
    }
  } else {
    console.log('Story is valid.');
    for (const id of result.openForeshadowing) console.log(`Open foreshadowing: ${id}`);
  }
  return 0;
}

process.exitCode = main(process.argv.slice(2));
