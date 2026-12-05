# Neon Boshi Story Engine

A local continuity checker for writers planning long-form fiction. Record characters, chapters, story events, foreshadowing, and canon facts in JSON. Run the engine to check references, spot conflicting facts, and view events in story order.

This is an early-stage MVP (v0.1.0). Checks use the explicit data you enter. The engine has no prose parser, editor, database, or collaboration features. The example is a fictional clocktower story created for this repository and contains no private Neon Boshi material.

## Quick start

Use Node.js 22 or newer. There are no external dependencies.

```sh
node bin/neon-boshi.js validate examples/clocktower.json
node bin/neon-boshi.js timeline examples/clocktower.json
npm test
```

The example validates successfully and reports `blue-envelope` as open. Its timeline prints the key loan at tick 4 before the bell at tick 10, even though the reader sees the bell first. Events at the same tick retain their input order.

Copy the example to start a new project. To see a contradiction, change the last canon fact's `from` tick from 4 to 3, then validate the copy. Both values apply at tick 3, so the validator reports `CANON_CONTRADICTION`.

## Story format

The root object contains all five arrays. Empty arrays are permitted. Every row requires an `id` that is unique within its array. IDs and canon values are case-sensitive.

| Array | Row fields besides `id` |
| --- | --- |
| `characters` | `name` |
| `chapters` | `title`, unique positive integer `order` |
| `timeline` | `chapter` ID, integer `tick`, `characters` array of IDs, `summary` |
| `foreshadowing` | `setup` chapter ID, optional `payoff` chapter ID, `summary` |
| `canon` | `character` ID, `key`, `value`, optional integer `from` and `to` ticks |

Use nonempty strings for text. Numbers must be safe integers. Ticks can be negative or zero and have whatever unit you choose. A missing or null payoff is open. A payoff can occur in its setup chapter or any later chapter. Canon bounds are inclusive, and omitted or null bounds extend indefinitely. Each character's canon key represents a single-valued attribute. Overlapping intervals with different values for the same character and key are contradictions. An event's summary is descriptive text and does not assert a canon fact.

The CLI returns 0 on success, 1 for validation errors, and 2 for bad usage or unreadable or invalid JSON. Validation errors go to stderr. The JavaScript API exports `validateStory(story)`, which returns `{ errors, openForeshadowing }`, and `timelineInStoryOrder(story)`, which sorts a validated story's events without mutating the input.

## Project files

- [Contribution guide](CONTRIBUTING.md)
- [Roadmap](ROADMAP.md)
- [License scope](LICENSE)

## Neon Boshi reader site

Read the published chapters and listen to the available audiobooks on the [Neon Boshi reader site](https://neonboshi.netlify.app/).
