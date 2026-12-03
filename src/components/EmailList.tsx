import { Color, getPreferenceValues, Icon, List } from "@raycast/api";
import { getAvatarIcon, type MutatePromise } from "@raycast/utils";
import type { ReactNode } from "react";
import { byDay, longWhen, parseAddress, shortWhen } from "../lib/format";
import type { Email } from "../lib/types";
import { EmailActions, type OnChange } from "./EmailActions";

/** A change that shows straight away, then reloads to be sure. */
export function changer(mutate: MutatePromise<Email[] | undefined>): OnChange {
  return async (change, update) => {
    await mutate(change, update ? { optimisticUpdate: (emails) => update(emails ?? []) } : undefined);
  };
}

interface Props {
  emails: Email[];
  onChange: OnChange;
  /** Actions about the whole list, at the bottom of every email's menu. */
  listActions?: ReactNode;
}

/** Emails grouped by day, newest first, each with the whole ⌘K menu. */
export function EmailSections({ emails, onChange, listActions }: Props) {
  const { showPreview } = getPreferenceValues<Preferences>();
  return byDay(emails).map((group) => (
    <List.Section key={group.title} title={group.title} subtitle={String(group.emails.length)}>
      {group.emails.map((email) => (
        <EmailItem
          key={email.id}
          email={email}
          showPreview={showPreview}
          actions={<EmailActions email={email} onChange={onChange} siblings={group.emails} listActions={listActions} />}
        />
      ))}
    </List.Section>
  ));
}

function EmailItem({ email, showPreview, actions }: { email: Email; showPreview: boolean; actions: ReactNode }) {
  const from = parseAddress(email.from);
  const subject = email.subject || "(No Subject)";

  // Beside the preview the list is narrow: just who and when, as the preview shows the rest.
  const accessories: List.Item.Accessory[] = [];
  if (email.flagged) accessories.push({ icon: { source: Icon.Flag, tintColor: Color.Orange }, tooltip: "Flagged" });
  if (!showPreview) {
    if (email.has_attachments) accessories.push({ icon: Icon.Paperclip, tooltip: "Has attachments" });
    for (const name of email.labels.slice(0, 2)) accessories.push({ tag: name });
    if (email.snoozed_until)
      accessories.push({ icon: Icon.Alarm, tooltip: `Snoozed until ${longWhen(email.snoozed_until)}` });
  }
  accessories.push({ text: shortWhen(email.date), tooltip: longWhen(email.date) });

  return (
    <List.Item
      id={email.id}
      icon={
        email.unread
          ? { source: Icon.CircleFilled, tintColor: Color.Blue, tooltip: "Unread" }
          : getAvatarIcon(from.name)
      }
      title={from.name}
      subtitle={showPreview ? undefined : subject}
      keywords={[from.address, subject, ...email.labels]}
      accessories={accessories}
      detail={
        showPreview && (
          <List.Item.Detail
            markdown={`## ${subject}\n\n${email.preview}`}
            metadata={
              <List.Item.Detail.Metadata>
                <List.Item.Detail.Metadata.Label title="From" text={email.from} />
                <List.Item.Detail.Metadata.Label title="Date" text={longWhen(email.date)} />
                <List.Item.Detail.Metadata.Label title="Account" text={email.account} />
                {email.has_attachments && (
                  <List.Item.Detail.Metadata.Label title="Attachments" icon={Icon.Paperclip} text="Yes" />
                )}
                {email.snoozed_until && (
                  <List.Item.Detail.Metadata.Label title="Snoozed Until" text={longWhen(email.snoozed_until)} />
                )}
                {email.labels.length > 0 && (
                  <List.Item.Detail.Metadata.TagList title="Labels">
                    {email.labels.map((name) => (
                      <List.Item.Detail.Metadata.TagList.Item key={name} text={name} />
                    ))}
                  </List.Item.Detail.Metadata.TagList>
                )}
              </List.Item.Detail.Metadata>
            }
          />
        )
      }
      actions={actions}
    />
  );
}
