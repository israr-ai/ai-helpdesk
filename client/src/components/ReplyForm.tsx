import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import { useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { SparklesIcon } from "lucide-react";
import {
  createTicketReplySchema,
  type CreateTicketReplyInput,
  type ReplySenderType,
} from "core";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ErrorMessage";
import { FORM_LABEL_CLASSNAME } from "@/lib/styles";
import type { Ticket } from "@/types/ticket";

export interface TicketReply {
  id: string;
  body: string;
  bodyHtml: string;
  senderType: ReplySenderType;
  createdAt: string;
  author: { id: string; name: string };
}

const TEXTAREA_CLASSNAME =
  "mt-1.5 w-full resize-y rounded-lg border border-input bg-transparent px-3 py-2 text-sm text-foreground transition-colors outline-none hover:border-foreground/20 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

interface ReplyFormProps {
  ticket: Ticket;
}

export function ReplyForm({ ticket }: ReplyFormProps) {
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    setValue,
    watch,
    formState: { isSubmitting },
  } = useForm<CreateTicketReplyInput>({
    resolver: zodResolver(createTicketReplySchema),
    defaultValues: { body: "" },
  });

  const replyMutation = useMutation({
    mutationFn: async (values: CreateTicketReplyInput) => {
      const res = await axios.post<{ reply: TicketReply }>(
        `/api/tickets/${ticket.id}/replies`,
        values,
      );
      return res.data.reply;
    },
    onSuccess: (reply) => {
      queryClient.setQueryData<TicketReply[]>(["ticket-replies", ticket.id], (old) => [
        reply,
        ...(old ?? []),
      ]);
      reset();
    },
  });

  const polishMutation = useMutation({
    mutationFn: async (values: CreateTicketReplyInput) => {
      const res = await axios.post<{ body: string }>(
        `/api/tickets/${ticket.id}/replies/polish`,
        values,
      );
      return res.data.body;
    },
    onSuccess: (body) => {
      setValue("body", body, { shouldDirty: true });
    },
  });

  function onSubmit(values: CreateTicketReplyInput) {
    replyMutation.mutate(values);
  }

  function onPolish() {
    polishMutation.mutate({ body: getValues("body") });
  }

  const pending = isSubmitting || replyMutation.isPending;
  const bodyEmpty = watch("body").trim().length === 0;

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="rounded-xl border border-border bg-card p-6"
    >
      <label htmlFor="reply-body" className={FORM_LABEL_CLASSNAME}>
        Add a reply
      </label>
      <textarea
        id="reply-body"
        rows={6}
        placeholder="Write a reply..."
        className={TEXTAREA_CLASSNAME}
        {...register("body")}
      />
      {polishMutation.isError && (
        <ErrorMessage className="mt-1.5">Couldn't polish the reply. Please try again.</ErrorMessage>
      )}
      <div className="mt-3 flex gap-3">
        <Button
          type="button"
          variant="outline"
          className="border-signal-ai/40 text-signal-ai hover:bg-signal-ai/10"
          disabled={bodyEmpty || polishMutation.isPending || pending}
          onClick={onPolish}
        >
          <SparklesIcon data-icon="inline-start" />
          {polishMutation.isPending ? "Polishing..." : "Polish"}
        </Button>
        <Button type="submit" disabled={bodyEmpty || pending}>
          {pending ? "Sending..." : "Send reply"}
        </Button>
      </div>
    </form>
  );
}
