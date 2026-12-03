# Bloop for Raycast

Search, read, send and organize your [Bloop.email](https://bloop.email/) mail without leaving Raycast.

## Commands

| Command | What it does |
|---|---|
| **Inbox** | Your newest mail from every account, or one account, grouped by day. Press ⌘⌥U for unread only. |
| **Search Mail** | Bloop's own search, in plain words: “invoice from Stripe this month”, “Ada last week”. |
| **Compose Email** | Write an email from any of your accounts, with Markdown, attachments, templates and signatures. Send it now, schedule it, or open it as a draft in Bloop. |

## Actions

Press ⌘K on any email:

| Action | Shortcut |
|---|---|
| Read Email | ↵ |
| Open in Bloop | ⌘O |
| View Conversation | ⌘T |
| Reply / Reply All / Forward | ⌘R / ⇧⌘R / ⇧⌘F |
| Archive | ⌘E |
| Mark as Read / Unread | ⇧⌘U |
| Flag / Unflag | ⇧⌘L |
| Snooze: later today, tomorrow, this weekend, next week, or a date you pick | ⇧⌘S |
| Move to a folder | ⇧⌘M |
| Add or remove a label | ⇧⌘B |
| Move to Junk / Not Spam | ⇧⌘J |
| Move to Trash | ⌃X |
| Save Attachments to Downloads | ⌥⌘S |
| Copy Sender Address / Subject | ⇧⌘C / ⌘. |
| Undo Last Change | ⌘Z |

Unsubscribe shows on newsletters and promotions, and Mark All as Read and Archive All work on a whole day at once. Every change shows a toast with an Undo button.

## Setup

1. Install [Bloop.email](https://bloop.email/) and add your accounts.
2. In Bloop.email, open **Settings → Command Line** and turn on **Let the command line use your mail**. To send and organize from Raycast, also allow sending and changing emails there.
3. Open **Inbox** in Raycast.

You don't need to install the `bloop` command in Terminal: the extension uses the copy inside Bloop.email.

## Privacy

The extension talks only to the Bloop.email app on your Mac, through its command line. It never sees your passwords, and your mail never passes through any server of ours or Raycast's. Bloop.email does the signing in, syncing and sending, as it always does.

## Preferences

- **Show the email beside the list**: a preview next to Inbox and Search. Turn it off for a full-width list with subjects.
- **Mark emails as read when opened**: on by default, as in Bloop.
- **Bloop Command Path**: only needed if Bloop.email isn't in Applications. The path to `Bloop.email.app`, or to a `bloop` command.

## Development

```bash
npm install
npm run dev     # loads the extension into Raycast, and reloads it on every change
npm run lint    # Raycast's checks, which the Store runs too
npm run build
```

To test against a build of Bloop from Xcode, set **Bloop Command Path** to its `Bloop.email.app`, for example `~/Library/Developer/Xcode/DerivedData/bloop-…/Build/Products/Debug/Bloop.email.app`, and keep that build running.

How it's put together:

- `src/lib/bloop.ts` finds Bloop and runs `bloop … --json`. Every call to Bloop goes through here.
- `src/lib/types.ts` has the shapes of Bloop's JSON.
- `src/components/` has the shared screens: the email list, the ⌘K actions, the reader, the conversation, the compose form, and the setup screens.
- `src/inbox.tsx`, `src/search-mail.tsx` and `src/compose-email.tsx` are the commands.

## Publishing

`npm run publish` opens a pull request to [raycast/extensions](https://github.com/raycast/extensions). Raycast reviews it, and once it's merged it's in the Store. Before each release, add an entry to `CHANGELOG.md`.

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md), and report security problems privately as [SECURITY.md](SECURITY.md) explains.

## License

[MIT](LICENSE)
