import { Action, ActionPanel, getPreferenceValues, Icon, Keyboard, List } from "@raycast/api";
import { useCachedPromise, useCachedState } from "@raycast/utils";
import { ComposeForm } from "./components/ComposeForm";
import { changer, EmailSections } from "./components/EmailList";
import { needsSetup, SetupNeeded, toastUnlessSetup } from "./components/SetupNeeded";
import * as bloop from "./lib/bloop";

/** Every account's inbox together, or one account's, newest first. */
export default function Inbox() {
  const { showPreview } = getPreferenceValues<Preferences>();
  const [account, setAccount] = useCachedState("inbox-account", "");
  const [unreadOnly, setUnreadOnly] = useCachedState("inbox-unread-only", false);

  const { data: accounts } = useCachedPromise(bloop.listAccounts, [], { onError: () => undefined });
  const { data, isLoading, error, revalidate, mutate } = useCachedPromise(
    (account: string, unread: boolean) => bloop.listEmails({ account: account || undefined, unread }),
    [account, unreadOnly],
    { keepPreviousData: true, onError: toastUnlessSetup("Couldn't load your inbox") },
  );

  if (needsSetup(error)) return <SetupNeeded error={error} onRetry={revalidate} />;

  const emails = data ?? [];
  const listActions = (
    <>
      <Action
        title={unreadOnly ? "Show All Emails" : "Show Unread Only"}
        icon={unreadOnly ? Icon.Envelope : Icon.CircleFilled}
        shortcut={{ modifiers: ["cmd", "opt"], key: "u" }}
        onAction={() => setUnreadOnly(!unreadOnly)}
      />
      <Action.Push
        title="Compose Email"
        icon={Icon.NewDocument}
        shortcut={Keyboard.Shortcut.Common.New}
        target={<ComposeForm mode="new" onSent={revalidate} />}
      />
      <Action
        title="Check for New Mail"
        icon={Icon.ArrowClockwise}
        shortcut={{ modifiers: ["cmd", "opt"], key: "r" }}
        onAction={async () => {
          await bloop.sync().catch(() => undefined);
          revalidate();
        }}
      />
    </>
  );

  return (
    <List
      isLoading={isLoading}
      isShowingDetail={showPreview && emails.length > 0}
      searchBarPlaceholder={unreadOnly ? "Filter unread emails…" : "Filter emails…"}
      navigationTitle={unreadOnly ? "Inbox · Unread" : "Inbox"}
      searchBarAccessory={
        <List.Dropdown tooltip="Account" value={account} onChange={setAccount}>
          <List.Dropdown.Item title="All Inboxes" value="" icon={Icon.Tray} />
          {accounts && accounts.length > 1 && (
            <List.Dropdown.Section title="Accounts">
              {accounts.map((one) => (
                <List.Dropdown.Item
                  key={one.email}
                  title={one.unread_in_inbox ? `${one.email} (${one.unread_in_inbox})` : one.email}
                  value={one.email}
                  icon={Icon.Person}
                />
              ))}
            </List.Dropdown.Section>
          )}
        </List.Dropdown>
      }
    >
      <List.EmptyView
        icon={Icon.CheckCircle}
        title={unreadOnly ? "Nothing unread" : "You're all caught up"}
        description={unreadOnly ? "Press ⌘⌥U to see every email." : "Your inbox is empty."}
        actions={<ActionPanel>{listActions}</ActionPanel>}
      />
      <EmailSections emails={emails} onChange={changer(mutate)} listActions={listActions} />
    </List>
  );
}
