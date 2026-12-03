import { Action, ActionPanel, Form, Icon, showHUD, showToast, Toast, useNavigation } from "@raycast/api";
import { useCachedPromise, useForm } from "@raycast/utils";
import * as bloop from "../lib/bloop";
import { parseAddress, prefixed } from "../lib/format";
import type { Email } from "../lib/types";

export type ComposeMode = "new" | "reply" | "reply-all" | "forward";

interface Values {
  from: string;
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  template: string;
  body: string;
  attachments: string[];
  signature: string;
  later: boolean;
  sendAt: Date | null;
}

const titles: Record<ComposeMode, string> = {
  new: "New Email",
  reply: "Reply",
  "reply-all": "Reply All",
  forward: "Forward",
};

/** The signature choice that means "whatever Bloop would use". */
const usual = "";

/**
 * Writing an email: a new one, a reply or a forward. Sending goes through Bloop, so it's in Sent, has
 * Bloop's Undo Send, and uses your signatures and templates.
 */
export function ComposeForm({ mode, email, onSent }: { mode: ComposeMode; email?: Email; onSent?: () => void }) {
  const { pop } = useNavigation();
  const isNew = mode === "new";
  const isReply = mode === "reply" || mode === "reply-all";

  const { data: accounts, isLoading: loadingAccounts } = useCachedPromise(bloop.listAccounts, [], { execute: isNew });
  const { data: templates } = useCachedPromise(bloop.listTemplates, [], { execute: isNew });

  const { handleSubmit, itemProps, values, reset } = useForm<Values>({
    initialValues: { later: false, attachments: [], signature: usual, template: "" },
    validation: {
      to: (value): string | undefined => (!isReply && !value?.trim() ? "Who should it go to?" : undefined),
      body: (value): string | undefined =>
        isNew && !values.template && !value?.trim() ? "Write something, or pick a template" : undefined,
      sendAt: (value): string | undefined =>
        values.later && (!value || value.getTime() <= Date.now()) ? "Pick a time in the future" : undefined,
    },
    onSubmit: (form) => submit(form, "send"),
  });

  const account = isNew ? values.from || accounts?.find((one) => one.selected)?.email : email?.account;
  const { data: signatures } = useCachedPromise(bloop.listSignatures, [account ?? ""], { execute: !!account });

  async function submit(form: Values, how: "send" | "draft") {
    const message: bloop.Message = {
      to: form.to,
      cc: form.cc,
      bcc: form.bcc,
      from: isNew ? form.from : undefined,
      subject: isNew ? form.subject : undefined,
      body: form.body,
      template: form.template || undefined,
      signature: form.signature || undefined,
      sendAt: form.later && form.sendAt ? form.sendAt : undefined,
      attachments: form.attachments,
      markdown: true,
    };
    const toast = await showToast({
      style: Toast.Style.Animated,
      title: how === "draft" ? "Opening draft in Bloop…" : message.sendAt ? "Scheduling…" : "Sending…",
    });
    try {
      let said: string;
      if (how === "draft") {
        said = await bloop.draft(message, isReply && email ? { id: email.id, all: mode === "reply-all" } : undefined);
      } else if (isReply && email) {
        said = await bloop.reply(email.id, mode === "reply-all", message);
      } else if (mode === "forward" && email) {
        said = await bloop.forward(email.id, message);
      } else {
        said = await bloop.send(message);
      }
      if (onSent) {
        toast.style = Toast.Style.Success;
        toast.title = how === "draft" ? "Draft open in Bloop" : message.sendAt ? "Scheduled" : "Sent";
        toast.message = said;
        onSent();
        pop();
      } else {
        await toast.hide();
        reset({
          later: false,
          attachments: [],
          signature: usual,
          template: "",
          to: "",
          cc: "",
          bcc: "",
          subject: "",
          body: "",
        });
        await showHUD(how === "draft" ? "Draft open in Bloop" : message.sendAt ? "✉ Scheduled" : "✉ Sent");
      }
    } catch (error) {
      toast.style = Toast.Style.Failure;
      toast.title = how === "draft" ? "Couldn't open the draft" : "Couldn't send";
      toast.message = error instanceof Error ? error.message : String(error);
    }
  }

  const replyingTo = email && isReply ? parseAddress(email.from) : undefined;

  return (
    <Form
      navigationTitle={email ? `${titles[mode]}: ${email.subject || "(No Subject)"}` : titles[mode]}
      isLoading={isNew && loadingAccounts}
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title={values.later ? "Schedule" : "Send"}
            icon={values.later ? Icon.Clock : Icon.Airplane}
            onSubmit={handleSubmit}
          />
          {mode !== "forward" && (
            <Action.SubmitForm
              title="Open as Draft in Bloop"
              icon={Icon.Pencil}
              shortcut={{ modifiers: ["cmd"], key: "d" }}
              onSubmit={(form: Values) => submit(form, "draft")}
            />
          )}
        </ActionPanel>
      }
    >
      {email && !isNew && (
        <Form.Description
          title={mode === "forward" ? "Forwarding" : "Replying To"}
          text={`${replyingTo ? replyingTo.name : parseAddress(email.from).name} — ${prefixed(mode === "forward" ? "Fwd" : "Re", email.subject)}`}
        />
      )}
      {isNew && (
        <Form.Dropdown title="From" {...itemProps.from}>
          {(accounts ?? []).map((one) => (
            <Form.Dropdown.Item
              key={one.email}
              value={one.email}
              title={one.name ? `${one.name} <${one.email}>` : one.email}
            />
          ))}
        </Form.Dropdown>
      )}
      {!isReply && <Form.TextField title="To" placeholder="ada@example.com, grace@example.com" {...itemProps.to} />}
      <Form.TextField title="Cc" placeholder="Optional" {...itemProps.cc} />
      <Form.TextField title="Bcc" placeholder="Optional" {...itemProps.bcc} />
      {isNew && <Form.TextField title="Subject" {...itemProps.subject} />}
      {isNew && templates && templates.templates.length > 0 && (
        <Form.Dropdown title="Template" {...itemProps.template}>
          <Form.Dropdown.Item value="" title="None" />
          {templates.templates.map((template) => (
            <Form.Dropdown.Item key={template.template_id} value={template.template_id} title={template.name} />
          ))}
        </Form.Dropdown>
      )}
      <Form.TextArea
        title={mode === "forward" ? "Note" : "Message"}
        placeholder={
          values.template
            ? "Optional: the template is used when this is empty"
            : "Markdown works: **bold**, _italic_, lists, links"
        }
        enableMarkdown
        {...itemProps.body}
      />
      <Form.FilePicker
        title="Attachments"
        allowMultipleSelection
        canChooseDirectories={false}
        {...itemProps.attachments}
      />
      <Form.Dropdown title="Signature" {...itemProps.signature}>
        <Form.Dropdown.Item value={usual} title="As Usual" />
        {(signatures?.signatures ?? []).map((signature) => (
          <Form.Dropdown.Item key={signature.name} value={signature.name} title={signature.name} />
        ))}
        <Form.Dropdown.Item value="none" title="None" />
      </Form.Dropdown>
      <Form.Separator />
      <Form.Checkbox label="Send later" {...itemProps.later} />
      {values.later && <Form.DatePicker title="Send At" {...itemProps.sendAt} />}
    </Form>
  );
}
