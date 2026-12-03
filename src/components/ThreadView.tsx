import { Detail } from "@raycast/api";
import { usePromise } from "@raycast/utils";
import * as bloop from "../lib/bloop";
import { longWhen, parseAddress } from "../lib/format";
import type { Email } from "../lib/types";
import { asText } from "./EmailDetail";
import { EmailActions, type OnChange } from "./EmailActions";

/** The whole conversation, oldest first, each email in its own words without the quoted ones. */
export function ThreadView({ email, onChange }: { email: Email; onChange: OnChange }) {
  const { data, isLoading } = usePromise(bloop.readThread, [email.id]);

  const markdown = [
    `# ${email.subject || "(No Subject)"}`,
    ...(data ?? []).map((one) => {
      const from = parseAddress(one.from);
      const text = asText(one.text ?? one.preview ?? "").trim() || "_No text._";
      return `**${from.name}** · ${longWhen(one.date)}\n\n${text}`;
    }),
  ].join("\n\n---\n\n");

  return (
    <Detail
      isLoading={isLoading}
      navigationTitle={`Conversation · ${data?.length ?? "…"} emails`}
      markdown={markdown}
      actions={<EmailActions email={email} onChange={onChange} inDetail />}
    />
  );
}
