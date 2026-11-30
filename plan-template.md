# <App name>: Build Plan

## Goal
<What it is, in 2–3 sentences.>

**One sentence:** For <who>, it <does what> so they can <outcome>.

## How to work (instructions for the AI)
1. Read this whole plan first.
2. Build one slice at a time, in order. Stop after each slice and summarize what changed and how to test it.
3. Don't add anything from "Not in this version".
4. Ask instead of guessing when something is unclear.

## Must have
- <feature>

## Not in this version
- <good idea for later>

## Tech stack and limits
- <framework, language, libraries>
- No new dependencies without asking first.

## Data model
<The main pieces of data and their fields.>

## Tricky rules (with test cases)
- <rule in plain words>
- Test cases: <list>

## Screens
1. <screen>: <what's on it, what you can do>

## Build slices
1. Setup
2. Core logic + tests
3. ...
N. Ship: production build, deploy, README.
N+1. Engineering document: `docs/ENGINEERING.md`, linked from the README. Covers the architecture, every module and exported function (signatures matching the code), the core rules and their order, design decisions, a change history mapping each slice tag to its commit and files, a troubleshooting guide (symptom → file → slice), and how to rebuild the app. Read every source file first; check every name in the doc against the code.

## Definition of done
- All tests pass
- No errors in the console
- Works on phone and desktop widths
- Usable with the keyboard
- `docs/ENGINEERING.md` matches the shipped code and lists every slice tag

## Suggested CLAUDE.md
<Commands and coding rules for the project.>

## Changes during the build
<Added during the build, one line each: `- Nb · <title>: <what changed>, from my slice N note`. Empty at the start.>
