/**
 * Commentaires d'un document avec réponses (un niveau, comme une discussion) :
 * chaque commentaire principal peut recevoir des réponses ; répondre à une
 * réponse s'ajoute au même fil. POST /api/comments { parent_id }.
 */
import { Button } from "@/components/ui/button";
import type { Comment } from "@/features/ged/api/types";
import { textareaClassName } from "@/features/ged/components/ged-ui";
import { formatDateTime } from "@/features/ged/utils/format";
import { initials } from "@/features/ged/utils/avatar";
import { TrashBinIcon } from "@/icons";
import { useTranslations } from "@/i18n";
import { api, errorMessage } from "@/services/api-client";
import { useState, type FormEvent } from "react";

export default function CommentThread({
  documentId,
  comments,
  canDelete,
  onChanged,
}: {
  documentId: number;
  comments: Comment[];
  canDelete: (comment: Comment) => boolean;
  onChanged: (notice: string) => Promise<void> | void;
}) {
  const t = useTranslations("ged");
  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const send = async (text: string, parentId: number | null) => {
    setSending(true);
    setError("");
    try {
      await api("/comments", {
        method: "POST",
        body: JSON.stringify({
          document_id: documentId,
          parent_id: parentId,
          body: text.trim(),
        }),
      });
      if (parentId) {
        setReplyBody("");
        setReplyTo(null);
      } else {
        setBody("");
      }
      await onChanged(t(parentId ? "replyAdded" : "commentAdded"));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const remove = async (comment: Comment) => {
    const message = comment.replies?.length
      ? t("confirmDeleteThread", { count: comment.replies.length })
      : t("confirmDelete", { name: t("resources.comments.singular") });
    if (!window.confirm(message)) return;
    try {
      await api<void>(`/comments/${comment.id}`, { method: "DELETE" });
      await onChanged(t("deletedNotice"));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const submitRoot = (event: FormEvent) => {
    event.preventDefault();
    if (body.trim()) void send(body, null);
  };

  const entry = (comment: Comment, rootId: number, isReply: boolean) => (
    <div className={`flex gap-3 ${isReply ? "pt-3" : ""}`}>
      <span
        aria-hidden
        className={`flex shrink-0 items-center justify-center rounded-full bg-brand-50 font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-400 ${
          isReply ? "size-7 text-[11px]" : "size-9 text-xs"
        }`}
      >
        {initials(comment.author?.name ?? "?")}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm">
            <span className="font-medium text-gray-800 dark:text-white/90">
              {comment.author?.name ?? "—"}
            </span>{" "}
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {formatDateTime(comment.created_at)}
            </span>
          </p>
          {canDelete(comment) && (
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label={t("delete")}
              onClick={() => void remove(comment)}
            >
              <TrashBinIcon className="text-red-500" />
            </Button>
          )}
        </div>
        <p className="mt-1 text-sm whitespace-pre-line text-gray-700 dark:text-gray-300">
          {comment.body}
        </p>
        <button
          type="button"
          onClick={() => {
            setReplyTo(rootId);
            setReplyBody(
              isReply && comment.author ? `@${comment.author.name} ` : "",
            );
          }}
          className="mt-1 text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
        >
          {t("reply")}
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-4 p-5">
      <form onSubmit={submitRoot} className="space-y-3">
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          rows={3}
          placeholder={t("commentPlaceholder")}
          className={textareaClassName}
        />
        <div className="flex justify-end">
          <Button type="submit" size="sm" disabled={!body.trim() || sending}>
            {t("addComment")}
          </Button>
        </div>
      </form>
      {error && <p className="text-sm text-red-500">{error}</p>}
      {comments.length === 0 && (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {t("noComments")}
        </p>
      )}
      <ul className="space-y-3">
        {comments.map((comment) => (
          <li
            key={comment.id}
            className="rounded-xl border border-gray-100 p-4 dark:border-gray-800"
          >
            {entry(comment, comment.id, false)}
            {(comment.replies?.length ?? 0) > 0 && (
              <div className="ms-12 mt-2 divide-y divide-gray-100 border-s-2 border-gray-100 ps-4 dark:divide-gray-800 dark:border-gray-800">
                {comment.replies?.map((reply) => (
                  <div key={reply.id}>{entry(reply, comment.id, true)}</div>
                ))}
              </div>
            )}
            {replyTo === comment.id && (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  if (replyBody.trim()) void send(replyBody, comment.id);
                }}
                className="ms-12 mt-3 space-y-2"
              >
                <textarea
                  autoFocus
                  value={replyBody}
                  onChange={(event) => setReplyBody(event.target.value)}
                  rows={2}
                  placeholder={t("replyPlaceholder", {
                    name: comment.author?.name ?? "",
                  })}
                  className={textareaClassName}
                />
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setReplyTo(null)}
                  >
                    {t("cancel")}
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={!replyBody.trim() || sending}
                  >
                    {t("sendReply")}
                  </Button>
                </div>
              </form>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
