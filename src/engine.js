function record(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function nonempty(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function positiveInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

export function validateStory(story) {
  const errors = [];
  const openForeshadowing = [];
  const issue = (code, path, message) => errors.push({ code, path, message });

  if (!record(story)) {
    issue('TYPE', '$', 'Expected a story object.');
    return { errors, openForeshadowing };
  }

  function rows(section) {
    if (!Array.isArray(story[section])) {
      issue('TYPE', section, 'Expected an array.');
      return [];
    }
    return story[section].flatMap((value, index) => {
      const path = `${section}[${index}]`;
      if (record(value)) return [{ value, path }];
      issue('TYPE', path, 'Expected an object.');
      return [];
    });
  }

  function indexById(entries) {
    const index = new Map();
    for (const { value, path } of entries) {
      if (!nonempty(value.id)) issue('FIELD', `${path}.id`, 'Expected a nonempty ID.');
      else if (index.has(value.id)) issue('DUPLICATE_ID', `${path}.id`, 'ID already used in this section.');
      else index.set(value.id, value);
    }
    return index;
  }

  function requireText(value, path) {
    if (!nonempty(value)) issue('FIELD', path, 'Expected nonempty text.');
  }

  function reference(index, id, path) {
    if (index.has(id)) return index.get(id);
    issue('REFERENCE', path, `Unknown ID ${JSON.stringify(id) ?? '(missing)'}.`);
  }

  const characters = rows('characters');
  const chapters = rows('chapters');
  const timeline = rows('timeline');
  const foreshadowing = rows('foreshadowing');
  const canon = rows('canon');
  const characterIds = indexById(characters);
  const chapterIds = indexById(chapters);
  indexById(timeline);
  indexById(foreshadowing);
  indexById(canon);

  for (const { value, path } of characters) requireText(value.name, `${path}.name`);

  const chapterOrders = new Set();
  for (const { value, path } of chapters) {
    requireText(value.title, `${path}.title`);
    if (!positiveInteger(value.order)) {
      issue('FIELD', `${path}.order`, 'Expected a positive safe integer.');
    } else if (chapterOrders.has(value.order)) {
      issue('DUPLICATE_ORDER', `${path}.order`, 'Chapter order already used.');
    } else {
      chapterOrders.add(value.order);
    }
  }

  for (const { value, path } of timeline) {
    requireText(value.summary, `${path}.summary`);
    reference(chapterIds, value.chapter, `${path}.chapter`);
    if (!Number.isSafeInteger(value.tick)) {
      issue('FIELD', `${path}.tick`, 'Expected a safe integer story tick.');
    }
    if (!Array.isArray(value.characters)) {
      issue('TYPE', `${path}.characters`, 'Expected an array of character IDs.');
    } else {
      value.characters.forEach((id, index) => reference(characterIds, id, `${path}.characters[${index}]`));
    }
  }

  for (const { value, path } of foreshadowing) {
    requireText(value.summary, `${path}.summary`);
    const setup = reference(chapterIds, value.setup, `${path}.setup`);
    if (value.payoff === undefined || value.payoff === null) {
      if (setup && nonempty(value.id)) openForeshadowing.push(value.id);
      continue;
    }
    const payoff = reference(chapterIds, value.payoff, `${path}.payoff`);
    if (positiveInteger(setup?.order) && positiveInteger(payoff?.order) && payoff.order < setup.order) {
      issue('PAYOFF_ORDER', `${path}.payoff`, 'Payoff chapter precedes its setup.');
    }
  }

  const factsByCharacter = new Map();
  for (const { value, path } of canon) {
    const character = reference(characterIds, value.character, `${path}.character`);
    requireText(value.key, `${path}.key`);
    requireText(value.value, `${path}.value`);
    const from = value.from ?? -Infinity;
    const to = value.to ?? Infinity;
    const validStart = value.from == null || Number.isSafeInteger(value.from);
    const validEnd = value.to == null || Number.isSafeInteger(value.to);
    if (!validStart || !validEnd || from > to) {
      issue('CANON_RANGE', path, 'Expected an inclusive, non-reversed range of safe integer ticks.');
      continue;
    }
    if (!character || !nonempty(value.key) || !nonempty(value.value)) continue;

    if (!factsByCharacter.has(value.character)) factsByCharacter.set(value.character, new Map());
    const factsByKey = factsByCharacter.get(value.character);
    if (!factsByKey.has(value.key)) factsByKey.set(value.key, []);
    const previous = factsByKey.get(value.key);
    for (const fact of previous) {
      if (fact.value !== value.value && from <= fact.to && fact.from <= to) {
        issue('CANON_CONTRADICTION', path, `Conflicts with ${fact.path} for ${value.character}.${value.key}.`);
      }
    }
    previous.push({ from, to, value: value.value, path });
  }

  return { errors, openForeshadowing };
}

export function timelineInStoryOrder(story) {
  return [...story.timeline].sort((left, right) => left.tick - right.tick);
}
