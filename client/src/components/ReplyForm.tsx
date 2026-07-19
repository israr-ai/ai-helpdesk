import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import { useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  createTicketReplySchema,
  type CreateTicketReplyInput,
  type ReplySenderType,
} from "core";
import { Button } from "@/components/ui/button";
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
  "mt-1.5 w-full resize-y rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 transition-colors outline-none hover:border-gray-300 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-200 dark:hover:border-gray-700";

interface ReplyFormProps {
  ticket: Ticket;
}

export function ReplyForm({ ticket }: ReplyFormProps) {
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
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
        ...(old ?? []),
        reply,
      ]);
      reset();
    },
  });

  function onSubmit(values: CreateTicketReplyInput) {
    replyMutation.mutate(values);
  }

  const pending = isSubmitting || replyMutation.isPending;

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900"
    >
      <label htmlFor="reply-body" className={FORM_LABEL_CLASSNAME}>
        Add a reply
      </label>
      <textarea
        id="reply-body"
        rows={3}
        placeholder="Write a reply..."
        className={TEXTAREA_CLASSNAME}
        {...register("body")}
      />
      {errors.body && <p className="mt-1.5 text-sm text-destructive">{errors.body.message}</p>}
      <div className="mt-3 flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Sending..." : "Send reply"}
        </Button>
      </div>
    </form>
  );
}
