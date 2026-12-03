import {
  Action,
  ActionPanel,
  Alert,
  Color,
  confirmAlert,
  Form,
  Icon,
  Keyboard,
  showToast,
  Toast,
  useNavigation,
} from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import { useState } from "react";
import * as bloop from "../lib/bloop";
import { parseAddress, shortWhen, snoozeTimes } from "../lib/format";
import type { Email } from "../lib/types";
import { ComposeForm } from "./ComposeForm";
import { EmailDetail } from "./EmailDetail";
import { ThreadView } from "./ThreadView";

/**
 * How a list keeps up with a change: `update` is what the list should look like straight away, before
 * Bloop answers, and the list reloads after either way.
 */
export type OnChange = (change: Promise<unknown>, update?: (emails: Email[]) => Email[]) => Promise<void>;

/** Runs a change with a toast that says what happened, with Undo where Bloop can undo it. */
export async function perform(
  title: string,
  work: () => Promise<string>,
  onChange: OnChange,
  update?: (emails: Email[]) => Email[],
  undoable = true,
) {
  const toast = await showToast({ style: Toast.Style.Animated, title });
  try {
    const promise = work();
    await onChange(promise, update);
    const message = await promise;
    toast.style = Toast.Style.Success;
    toast.title = message;
    if (undoable) {
      toast.primaryAction = {
        title: "Undo",
        shortcut: { modifiers: ["cmd"], key: "z" },
        onAction: () => perform("Undoing…", bloop.undo, onChange, undefined, false),
      };
    }
  } catch (error) {
    toast.style = Toast.Style.Failure;
    toast.title = "Couldn't do that";
    toast.message = error instanceof Error ? error.message : String(error);
  }
}

const without = (ids: string[]) => (emails: Email[]) => emails.filter((email) => !ids.includes(email.id));
const patched = (ids: string[], patch: Partial<Email>) => (emails: Email[]) =>
  emails.map((email) => (ids.includes(email.id) ? { ...email, ...patch } : email));

const shortcut = (key: Keyboard.KeyEquivalent, ...modifiers: Keyboard.KeyModifier[]): Keyboard.Shortcut => ({
  modifiers,
  key,
});

interface Props {
  email: Email;
  onChange: OnChange;
  /** The emails beside it, for Mark All as Read and Archive All. */
  siblings?: Email[];
  /** Shown on the email itself, so going back after it leaves the list. */
  inDetail?: boolean;
  /** List-wide actions, like Refresh and Show Unread Only. */
  listActions?: React.ReactNode;
}

/** Everything you can do to an email: the ⌘K menu on every list and on the email itself. */
export function EmailActions({ email, onChange, siblings, inDetail, listActions }: Props) {
  const { pop } = useNavigation();
  const ids = [email.id];
  const sender = parseAddress(email.from);
  const leaves = (title: string, work: () => Promise<string>) => async () => {
    await perform(title, work, onChange, without(ids));
    if (inDetail) pop();
  };

  const unreadSiblings = siblings?.filter((other) => other.unread) ?? [];

  return (
    <ActionPanel title={email.subject || "(No Subject)"}>
      <ActionPanel.Section>
        {!inDetail && (
          <Action.Push title="Read Email" icon={Icon.Eye} target={<EmailDetail email={email} onChange={onChange} />} />
        )}
        <Action
          title="Open in Bloop"
          icon={Icon.AppWindow}
          shortcut={shortcut("o", "cmd")}
          onAction={() => perform("Opening…", () => bloop.openInBloop(email.id), onChange, undefined, false)}
        />
        <Action.Push
          title="View Conversation"
          icon={Icon.SpeechBubble}
          shortcut={shortcut("t", "cmd")}
          target={<ThreadView email={email} onChange={onChange} />}
        />
      </ActionPanel.Section>

      <ActionPanel.Section title="Respond">
        <Action.Push
          title="Reply"
          icon={Icon.Reply}
          shortcut={shortcut("r", "cmd")}
          target={<ComposeForm mode="reply" email={email} onSent={() => onChange(Promise.resolve())} />}
        />
        <Action.Push
          title="Reply All"
          icon={Icon.Reply}
          shortcut={shortcut("r", "cmd", "shift")}
          target={<ComposeForm mode="reply-all" email={email} onSent={() => onChange(Promise.resolve())} />}
        />
        <Action.Push
          title="Forward"
          icon={Icon.ArrowRight}
          shortcut={shortcut("f", "cmd", "shift")}
          target={<ComposeForm mode="forward" email={email} onSent={() => onChange(Promise.resolve())} />}
        />
      </ActionPanel.Section>

      <ActionPanel.Section title="Organize">
        {email.mailbox !== "archive" && (
          <Action
            title="Archive"
            icon={Icon.Tray}
            shortcut={shortcut("e", "cmd")}
            onAction={leaves("Archiving…", () => bloop.archive(ids))}
          />
        )}
        <Action
          title={email.unread ? "Mark as Read" : "Mark as Unread"}
          icon={email.unread ? Icon.Envelope : Icon.CircleFilled}
          shortcut={shortcut("u", "cmd", "shift")}
          onAction={() =>
            perform(
              "Marking…",
              () => bloop.mark(email.unread ? "read" : "unread", ids),
              onChange,
              patched(ids, { unread: !email.unread }),
            )
          }
        />
        <Action
          title={email.flagged ? "Unflag" : "Flag"}
          icon={{ source: Icon.Flag, tintColor: email.flagged ? undefined : Color.Orange }}
          shortcut={shortcut("l", "cmd", "shift")}
          onAction={() =>
            perform(
              email.flagged ? "Unflagging…" : "Flagging…",
              () => bloop.mark(email.flagged ? "unflagged" : "flagged", ids),
              onChange,
              patched(ids, { flagged: !email.flagged }),
            )
          }
        />
        {email.snoozed_until ? (
          <Action
            title="Unsnooze"
            icon={Icon.Alarm}
            shortcut={shortcut("s", "cmd", "shift")}
            onAction={leaves("Bringing back…", () => bloop.unsnooze(ids))}
          />
        ) : (
          <SnoozeMenu ids={ids} onChange={onChange} inDetail={inDetail} />
        )}
        <MoveMenu email={email} onChange={onChange} inDetail={inDetail} />
        <LabelMenu email={email} onChange={onChange} />
        {email.mailbox === "junk" ? (
          <Action
            title="Not Spam"
            icon={Icon.CheckCircle}
            shortcut={shortcut("j", "cmd", "shift")}
            onAction={leaves("Moving to Inbox…", () => bloop.notSpam(ids))}
          />
        ) : (
          <Action
            title="Move to Junk"
            icon={Icon.XMarkTopRightSquare}
            shortcut={shortcut("j", "cmd", "shift")}
            onAction={leaves("Moving to Junk…", () => bloop.junk(ids))}
          />
        )}
        {email.mailbox === "sent" && (
          <Action
            title="Stop Waiting for a Reply"
            icon={Icon.CheckCircle}
            onAction={() => perform("Marking done…", () => bloop.markDone(ids), onChange)}
          />
        )}
        <Action
          title="Move to Trash"
          icon={Icon.Trash}
          style={Action.Style.Destructive}
          shortcut={Keyboard.Shortcut.Common.Remove}
          onAction={leaves("Moving to Trash…", () => bloop.trash(ids))}
        />
      </ActionPanel.Section>

      {(unreadSiblings.length > 1 || (siblings && siblings.length > 1)) && (
        <ActionPanel.Section title="Everything Listed">
          {unreadSiblings.length > 0 && (
            <Action
              title={`Mark All as Read (${unreadSiblings.length})`}
              icon={Icon.CheckList}
              onAction={() => {
                const all = unreadSiblings.map((other) => other.id);
                return perform(
                  "Marking all as read…",
                  () => bloop.mark("read", all),
                  onChange,
                  patched(all, { unread: false }),
                );
              }}
            />
          )}
          {siblings && siblings.length > 1 && (
            <Action
              title={`Archive All (${siblings.length})`}
              icon={Icon.Tray}
              onAction={async () => {
                const sure = await confirmAlert({
                  title: `Archive ${siblings.length} emails?`,
                  message: "Everything listed here goes to the Archive. You can undo it straight after.",
                  primaryAction: { title: "Archive All", style: Alert.ActionStyle.Destructive },
                });
                if (!sure) return;
                const all = siblings.map((other) => other.id);
                await perform("Archiving all…", () => bloop.archive(all), onChange, without(all));
              }}
            />
          )}
        </ActionPanel.Section>
      )}

      <ActionPanel.Section>
        {email.has_attachments && (
          <Action
            title="Save Attachments to Downloads"
            icon={Icon.Download}
            shortcut={shortcut("s", "cmd", "opt")}
            onAction={() => perform("Saving…", () => bloop.saveAttachments(email.id), onChange, undefined, false)}
          />
        )}
        {(email.category === "newsletters" || email.category === "promotions") && (
          <UnsubscribeAction sender={sender.address} name={sender.name} onChange={onChange} />
        )}
        <Action.CopyToClipboard
          title="Copy Sender Address"
          content={sender.address}
          shortcut={shortcut("c", "cmd", "shift")}
        />
        <Action.CopyToClipboard title="Copy Subject" content={email.subject} shortcut={shortcut(".", "cmd")} />
        <Action
          title="Undo Last Change"
          icon={Icon.Undo}
          shortcut={shortcut("z", "cmd")}
          onAction={() => perform("Undoing…", bloop.undo, onChange, undefined, false)}
        />
      </ActionPanel.Section>

      {listActions && <ActionPanel.Section>{listActions}</ActionPanel.Section>}
    </ActionPanel>
  );
}

function SnoozeMenu({ ids, onChange, inDetail }: { ids: string[]; onChange: OnChange; inDetail?: boolean }) {
  const { pop } = useNavigation();
  const snooze = async (date: Date) => {
    await perform("Snoozing…", () => bloop.snooze(date, ids), onChange, without(ids));
    if (inDetail) pop();
  };
  return (
    <ActionPanel.Submenu title="Snooze…" icon={Icon.Clock} shortcut={shortcut("s", "cmd", "shift")}>
      {snoozeTimes().map(({ title, date }) => (
        <Action key={title} title={`${title} · ${shortWhen(date.toISOString())}`} onAction={() => snooze(date)} />
      ))}
      <Action.Push title="Pick a Date…" icon={Icon.Calendar} target={<SnoozeForm onPick={snooze} />} />
    </ActionPanel.Submenu>
  );
}

function SnoozeForm({ onPick }: { onPick: (date: Date) => Promise<void> }) {
  const { pop } = useNavigation();
  const [date, setDate] = useState<Date | null>(null);
  return (
    <Form
      navigationTitle="Snooze Until"
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Snooze"
            icon={Icon.Clock}
            onSubmit={async () => {
              if (!date || date.getTime() < Date.now() + 60_000) {
                await showToast({ style: Toast.Style.Failure, title: "Pick a time in the future" });
                return;
              }
              pop();
              await onPick(date);
            }}
          />
        </ActionPanel>
      }
    >
      <Form.DatePicker id="until" title="Bring It Back" value={date} onChange={setDate} />
    </Form>
  );
}

function MoveMenu({ email, onChange, inDetail }: { email: Email; onChange: OnChange; inDetail?: boolean }) {
  const { pop } = useNavigation();
  const [opened, setOpened] = useState(false);
  const { data, isLoading } = useCachedPromise(bloop.listFolders, [email.account || undefined], { execute: opened });
  const folders = (data ?? [])
    .filter((group) => !email.account || group.account === email.account)
    .flatMap((group) => group.folders)
    .filter(
      (folder) =>
        folder.kind !== email.mailbox &&
        folder.name !== email.mailbox &&
        folder.kind !== "flagged" &&
        folder.kind !== "snoozed" &&
        folder.kind !== "all",
    );

  return (
    <ActionPanel.Submenu
      title="Move to…"
      icon={Icon.Folder}
      shortcut={shortcut("m", "cmd", "shift")}
      isLoading={isLoading}
      onOpen={() => setOpened(true)}
    >
      {folders.map((folder) => (
        <Action
          key={folder.name}
          title={folder.name}
          icon={folder.kind === "folder" ? Icon.Folder : Icon.Tray}
          onAction={async () => {
            await perform("Moving…", () => bloop.move(folder.name, [email.id]), onChange, without([email.id]));
            if (inDetail) pop();
          }}
        />
      ))}
    </ActionPanel.Submenu>
  );
}

function LabelMenu({ email, onChange }: { email: Email; onChange: OnChange }) {
  const [opened, setOpened] = useState(false);
  const { data, isLoading } = useCachedPromise(bloop.listLabels, [], { execute: opened });
  const has = (name: string) => email.labels.some((own) => own.toLowerCase() === name.toLowerCase());

  return (
    <ActionPanel.Submenu
      title="Label…"
      icon={Icon.Tag}
      shortcut={shortcut("b", "cmd", "shift")}
      isLoading={isLoading}
      onOpen={() => setOpened(true)}
    >
      {(data ?? []).map((name) => {
        const remove = has(name);
        return (
          <Action
            key={name}
            title={name}
            icon={remove ? Icon.CheckCircle : Icon.Circle}
            onAction={() =>
              perform(
                remove ? "Removing label…" : "Labelling…",
                () => bloop.label(name, [email.id], remove),
                onChange,
                patched([email.id], {
                  labels: remove
                    ? email.labels.filter((own) => own.toLowerCase() !== name.toLowerCase())
                    : [...email.labels, name],
                }),
              )
            }
          />
        );
      })}
    </ActionPanel.Submenu>
  );
}

function UnsubscribeAction({ sender, name, onChange }: { sender: string; name: string; onChange: OnChange }) {
  const ask = async (alsoArchive: boolean) => {
    const sure = await confirmAlert({
      title: `Unsubscribe from ${name}?`,
      message: alsoArchive ? "Their emails in your Inbox are archived too." : undefined,
      primaryAction: { title: "Unsubscribe", style: Alert.ActionStyle.Destructive },
    });
    if (sure) await perform("Unsubscribing…", () => bloop.unsubscribe(sender, alsoArchive), onChange, undefined, false);
  };
  return (
    <ActionPanel.Submenu title="Unsubscribe…" icon={Icon.BellDisabled}>
      <Action title="Unsubscribe" onAction={() => ask(false)} />
      <Action title="Unsubscribe and Archive Their Emails" onAction={() => ask(true)} />
    </ActionPanel.Submenu>
  );
}
