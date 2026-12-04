# Contributing

Thanks for helping make Bloop for Raycast better.

## Before you start

- For a bug, [open an issue](https://github.com/bloop-email/bloop-raycast/issues/new/choose) with the steps to see it.
- For a new command or a bigger change, open an issue first, so we can agree on it before you write the code.
- Small fixes, like wording, a crash or a typo, can go straight to a pull request.

## Running it

You need [Bloop.email](https://bloop.email/) with **Settings → Command Line → Let the command line use your mail** turned on, [Raycast](https://raycast.com/), and Node 22.

```bash
git clone https://github.com/bloop-email/bloop-raycast.git
cd bloop-raycast
npm install
npm run dev
```

`npm run dev` loads the extension into Raycast and reloads it every time you save.

Be careful while testing: the actions are real. Archive, trash, send and unsubscribe act on your real mail. Send test emails to yourself, and use Undo (⌘Z).

## How it works

The extension never connects to a mail server. It runs the `bloop` command line inside Bloop.email with `--json`, and Bloop does the rest. Every call to Bloop goes through `src/lib/bloop.ts`, and the shapes of Bloop's answers are in `src/lib/types.ts`. Run `bloop help` to see the commands there are.

## Before you open a pull request

- `npm run lint` passes. It's the same check the Raycast Store runs. `npm run fix-lint` fixes most of it.
- `npm run build` passes.
- If people will notice the change, add a line to `CHANGELOG.md` under a new `## [Title] - {PR_MERGE_DATE}` heading.
- Keep to the style around it: Raycast's own components, short plain words in the interface, and an Undo for anything that changes mail.

## Development

```bash
npm install
npm run dev     # loads the extension into Raycast, and reloads it on every change
npm run lint    # Raycast's checks, which the Store runs too
npm run build
```

The extension uses whichever Bloop.email is open, so a build run from Xcode is picked up by itself. The **Bloop App** preference is only for pointing at a copy that isn't running.

How it's put together:

- `src/lib/bloop.ts` finds Bloop and runs `bloop … --json`. Every call to Bloop goes through here.
- `src/lib/types.ts` has the shapes of Bloop's JSON.
- `src/components/` has the shared screens: the email list, the ⌘K actions, the reader, the conversation, the compose form, and the setup screens.
- `src/*.tsx` are the commands, one file each, named as in `package.json`.
- `src/tools/` are the Raycast AI tools, and `src/lib/ai.ts` what they share.

### Publishing

`npm run publish` opens a pull request to [raycast/extensions](https://github.com/raycast/extensions). Raycast reviews it, and once it's merged it's in the Store. Before each release, add an entry to `CHANGELOG.md`.

By contributing, you agree your work is released under the [MIT License](LICENSE).
