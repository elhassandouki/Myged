/**
 * Fiche d'un document : métadonnées, versions, commentaires, partages et liens publics.
 * Tout passe par l'API existante (GET /api/documents/{id} et routes associées) ;
 * les boutons affichés suivent les droits calculés par DocumentPolicy (`can`).
 */
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import { PageMeta } from "@/components/shared/page-meta";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/use-auth";
import { useCan } from "@/features/auth/use-can";
import type { DocumentDetail, ShareLink } from "@/features/ged/api/types";
import {
  AlertMessage,
  EmptyState,
  SectionCard,
  selectClassName,
  textareaClassName,
  ValueBadge,
} from "@/features/ged/components/ged-ui";
import ResourceFormDialog from "@/features/ged/components/resource-form-dialog";
import ShareDialog from "@/features/ged/components/share-dialog";
import { useLookups } from "@/features/ged/hooks/use-lookups";
import { getResourceApi } from "@/features/ged/resource-api";
import {
  getResourceDefinition,
  type ResourceRecord,
} from "@/features/ged/resource-data";
import {
  formatBytes,
  formatDate,
  formatDateTime,
  fromDateTimeLocal,
} from "@/features/ged/utils/format";
import { relationLabel } from "@/features/ged/utils/relations";
import { useTranslations } from "@/i18n";
import {
  ArchiveIcon,
  CopyIcon,
  DownloadIcon,
  EyeIcon,
  FileIcon,
  LinkIcon,
  PencilIcon,
  ShareIcon,
  StarFilledIcon,
  StarIcon,
  TrashBinIcon,
  UploadIcon,
} from "@/icons";
import {
  api,
  apiDownload,
  apiOpenInNewTab,
  errorMessage,
  toFormData,
} from "@/services/api-client";
import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { Link, useNavigate, useParams } from "react-router";

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-2 text-sm">
      <dt className="text-gray-500 dark:text-gray-400">{label}</dt>
      <dd className="text-end font-medium text-gray-800 dark:text-white/90">
        {children}
      </dd>
    </div>
  );
}

export default function DocumentDetailPage() {
  const { id } = useParams();
  const t = useTranslations("ged");
  const navigate = useNavigate();
  const can = useCan();
  const { user } = useAuth();
  const { lookups, reload: reloadLookups } = useLookups();

  const [detail, setDetail] = useState<DocumentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [versionOpen, setVersionOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [comment, setComment] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api<DocumentDetail>(`/documents/${id}`);
      setDetail(data);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (
    action: () => Promise<unknown>,
    success?: string,
    reloadRefs = false,
  ) => {
    try {
      await action();
      if (success) setNotice(success);
      setError("");
      await load();
      if (reloadRefs) await reloadLookups();
    } catch (err) {
      setNotice("");
      setError(errorMessage(err));
    }
  };

  if (loading) return <EmptyState>{t("loading")}</EmptyState>;
  if (!detail) {
    return (
      <div>
        <PageBreadcrumb pageTitle={t("resources.documents.title")} />
        <AlertMessage>{error || t("notFound")}</AlertMessage>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          {t("requestAccessHint")}{" "}
          <Link
            to="/access-requests"
            className="font-medium text-brand-600 hover:underline dark:text-brand-400"
          >
            {t("resources.accessRequests.title")}
          </Link>
        </p>
      </div>
    );
  }

  const { document, can: rights } = detail;
  const versionsUrl = `/documents/${document.id}`;
  const documentRecord: ResourceRecord = {
    ...document,
    tag_ids: document.tags.map((tag) => tag.id),
  } as unknown as ResourceRecord;

  const toggleFavorite = () =>
    void run(
      () =>
        detail.is_favorite
          ? api<void>(`/favorites/${document.id}`, { method: "DELETE" })
          : api("/favorites", {
              method: "POST",
              body: JSON.stringify({ document_id: document.id }),
            }),
      t(detail.is_favorite ? "favoriteRemoved" : "favoriteAdded"),
    );

  const archive = () => {
    if (!window.confirm(t("confirmArchive", { name: document.reference })))
      return;
    void run(
      () => api(`/documents/${document.id}/archive`, { method: "POST" }),
      t("archivedNotice"),
    );
  };

  const trash = async () => {
    if (!window.confirm(t("confirmTrash", { name: document.reference })))
      return;
    try {
      await api<void>(`/documents/${document.id}`, { method: "DELETE" });
      await reloadLookups();
      void navigate("/documents", { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const addComment = (event: FormEvent) => {
    event.preventDefault();
    if (!comment.trim()) return;
    void run(
      () =>
        api("/comments", {
          method: "POST",
          body: JSON.stringify({
            document_id: document.id,
            body: comment.trim(),
          }),
        }),
      t("commentAdded"),
    ).then(() => setComment(""));
  };

  const deleteComment = (commentId: number) => {
    if (
      !window.confirm(
        t("confirmDelete", { name: t("resources.comments.singular") }),
      )
    )
      return;
    void run(
      () => api<void>(`/comments/${commentId}`, { method: "DELETE" }),
      t("deletedNotice"),
    );
  };

  const removeShare = (shareId: number) => {
    if (
      !window.confirm(
        t("confirmDelete", { name: t("resources.shares.singular") }),
      )
    )
      return;
    void run(
      () => api<void>(`/shares/${shareId}`, { method: "DELETE" }),
      t("deletedNotice"),
    );
  };

  const toggleLink = (link: ShareLink) =>
    void run(
      () =>
        api(`/share-links/${link.id}`, {
          method: "PUT",
          body: JSON.stringify({ is_active: !link.is_active }),
        }),
      t("savedNotice"),
    );

  const deleteLink = (link: ShareLink) => {
    if (
      !window.confirm(
        t("confirmDelete", { name: t("resources.shareLinks.singular") }),
      )
    )
      return;
    void run(
      () => api<void>(`/share-links/${link.id}`, { method: "DELETE" }),
      t("deletedNotice"),
    );
  };

  const copy = (url: string) =>
    void navigator.clipboard
      .writeText(url)
      .then(() => setNotice(t("linkCopied")));
  const fail = (err: unknown) => setError(errorMessage(err));

  return (
    <div>
      <PageMeta
        title={`${document.reference} — ${document.title}`}
        description={document.description ?? ""}
      />
      <PageBreadcrumb pageTitle={document.reference} />
      <AlertMessage onClose={() => setError("")}>{error}</AlertMessage>
      <AlertMessage tone="success" onClose={() => setNotice("")}>
        {notice}
      </AlertMessage>

      {/* En-tête */}
      <section className="mb-6 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 gap-4">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
              <FileIcon className="size-7" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium tracking-wide text-gray-500 uppercase dark:text-gray-400">
                {document.reference}
              </p>
              <h1 className="mt-1 text-xl font-semibold text-gray-800 dark:text-white/90">
                {document.title}
              </h1>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <ValueBadge field="status" value={document.status} />
                <ValueBadge
                  field="confidentiality"
                  value={document.confidentiality}
                />
                {detail.access_level && (
                  <Badge variant="light" color="dark" size="sm">
                    {t("yourAccess")}:{" "}
                    {t(`values.access_level.${detail.access_level}`)}
                  </Badge>
                )}
                {document.tags.map((tag) => (
                  <span
                    key={tag.id}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-gray-100 px-2 py-0.5 text-xs text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                  >
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: tag.color ?? "#94a3b8" }}
                    />
                    {tag.name}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={toggleFavorite}
              title={t(detail.is_favorite ? "removeFavorite" : "addFavorite")}
            >
              {detail.is_favorite ? (
                <StarFilledIcon className="text-amber-500" />
              ) : (
                <StarIcon />
              )}
              {t(detail.is_favorite ? "removeFavorite" : "addFavorite")}
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                void apiOpenInNewTab(`${versionsUrl}/preview`).catch(fail)
              }
            >
              <EyeIcon />
              {t("preview")}
            </Button>
            {rights.download && (
              <Button
                onClick={() =>
                  void apiDownload(`${versionsUrl}/download`).catch(fail)
                }
              >
                <DownloadIcon />
                {t("download")}
              </Button>
            )}
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-2 border-t border-gray-100 pt-4 dark:border-gray-800">
          {rights.update && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setEditOpen(true)}
              >
                <PencilIcon />
                {t("editMetadata")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setVersionOpen(true)}
              >
                <UploadIcon />
                {t("newVersion")}
              </Button>
            </>
          )}
          {rights.share && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShareOpen(true)}
              >
                <ShareIcon />
                {t("share")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setLinkOpen(true)}
              >
                <LinkIcon />
                {t("createPublicLink")}
              </Button>
            </>
          )}
          {rights.archive && (
            <Button size="sm" variant="outline" onClick={archive}>
              <ArchiveIcon />
              {t("archive")}
            </Button>
          )}
          {rights.delete && (
            <Button
              size="sm"
              variant="outline"
              className="text-red-500"
              onClick={() => void trash()}
            >
              <TrashBinIcon />
              {t("moveToTrash")}
            </Button>
          )}
        </div>
      </section>

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 space-y-6 xl:col-span-8">
          {/* Versions */}
          <SectionCard
            title={t("versionsTitle")}
            description={t("versionsDescription")}
          >
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-100 dark:divide-gray-800">
                <thead className="bg-gray-50 dark:bg-gray-900/40">
                  <tr>
                    {[
                      "version_number",
                      "original_name",
                      "size",
                      "user_id",
                      "created_at",
                      "change_note",
                    ].map((column) => (
                      <th
                        key={column}
                        className="px-5 py-3 text-start text-xs font-medium text-gray-500 uppercase dark:text-gray-400"
                      >
                        {t(`fields.${column}`)}
                      </th>
                    ))}
                    <th className="px-5 py-3 text-start text-xs font-medium text-gray-500 uppercase dark:text-gray-400">
                      {t("actions")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {document.versions.map((version) => (
                    <tr key={version.id}>
                      <td className="px-5 py-3 text-sm font-medium text-gray-800 dark:text-white/90">
                        v{version.version_number}
                      </td>
                      <td className="max-w-56 truncate px-5 py-3 text-sm text-gray-700 dark:text-gray-300">
                        {version.original_name}
                      </td>
                      <td className="px-5 py-3 text-sm text-gray-700 dark:text-gray-300">
                        {formatBytes(version.size)}
                      </td>
                      <td className="px-5 py-3 text-sm text-gray-700 dark:text-gray-300">
                        {version.uploader?.name ?? "—"}
                      </td>
                      <td className="px-5 py-3 text-sm text-gray-700 dark:text-gray-300">
                        {formatDateTime(version.created_at)}
                      </td>
                      <td className="max-w-56 px-5 py-3 text-sm text-gray-500 dark:text-gray-400">
                        {version.change_note ?? "—"}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex gap-2">
                          <Button
                            size="icon-sm"
                            variant="outline"
                            title={t("preview")}
                            aria-label={t("preview")}
                            onClick={() =>
                              void apiOpenInNewTab(`${versionsUrl}/preview`, {
                                version: version.version_number,
                              }).catch(fail)
                            }
                          >
                            <EyeIcon />
                          </Button>
                          {rights.download && (
                            <Button
                              size="icon-sm"
                              variant="outline"
                              title={t("download")}
                              aria-label={t("download")}
                              onClick={() =>
                                void apiDownload(`${versionsUrl}/download`, {
                                  version: version.version_number,
                                }).catch(fail)
                              }
                            >
                              <DownloadIcon />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {document.versions.length === 0 && (
                <EmptyState>{t("empty")}</EmptyState>
              )}
            </div>
          </SectionCard>

          {/* Commentaires */}
          <SectionCard title={t("commentsTitle")}>
            <div className="space-y-4 p-5">
              <form onSubmit={addComment} className="space-y-3">
                <textarea
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  rows={3}
                  placeholder={t("commentPlaceholder")}
                  className={textareaClassName}
                />
                <div className="flex justify-end">
                  <Button type="submit" size="sm" disabled={!comment.trim()}>
                    {t("addComment")}
                  </Button>
                </div>
              </form>
              {document.comments.length === 0 && (
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {t("noComments")}
                </p>
              )}
              <ul className="space-y-3">
                {document.comments.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-xl border border-gray-100 p-4 dark:border-gray-800"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                          {item.author?.name ?? "—"}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {formatDateTime(item.created_at)}
                        </p>
                      </div>
                      {(item.user_id === user?.id ||
                        document.user_id === user?.id ||
                        can("documents.view-all")) && (
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          aria-label={t("delete")}
                          onClick={() => deleteComment(item.id)}
                        >
                          <TrashBinIcon className="text-red-500" />
                        </Button>
                      )}
                    </div>
                    <p className="mt-2 text-sm whitespace-pre-line text-gray-700 dark:text-gray-300">
                      {item.body}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </SectionCard>
        </div>

        <div className="col-span-12 space-y-6 xl:col-span-4">
          {/* Métadonnées */}
          <SectionCard title={t("detailsTitle")}>
            <dl className="divide-y divide-gray-100 px-5 py-2 dark:divide-gray-800">
              {document.description && (
                <div className="py-3 text-sm text-gray-700 dark:text-gray-300">
                  {document.description}
                </div>
              )}
              <InfoRow label={t("fields.folder_id")}>
                {document.folder?.name ??
                  relationLabel(lookups, "folders", document.folder_id)}
              </InfoRow>
              <InfoRow label={t("fields.category_id")}>
                {document.category?.name ?? "—"}
              </InfoRow>
              <InfoRow label={t("owner")}>
                {document.owner?.name ?? "—"}
              </InfoRow>
              <InfoRow label={t("fields.department_id")}>
                {document.department?.name ?? "—"}
              </InfoRow>
              <InfoRow label={t("fields.document_date")}>
                {formatDate(document.document_date)}
              </InfoRow>
              <InfoRow label={t("fields.created_at")}>
                {formatDateTime(document.created_at)}
              </InfoRow>
              <InfoRow label={t("fields.updated_at")}>
                {formatDateTime(document.updated_at)}
              </InfoRow>
              {document.archived_at && (
                <InfoRow label={t("fields.archived_at")}>
                  {formatDateTime(document.archived_at)}
                </InfoRow>
              )}
              {document.retention_until && (
                <InfoRow label={t("fields.retention_until")}>
                  {formatDate(document.retention_until)}
                </InfoRow>
              )}
            </dl>
          </SectionCard>

          {rights.share && (
            <>
              {/* Partages */}
              <SectionCard
                title={t("sharesTitle")}
                actions={
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShareOpen(true)}
                  >
                    <ShareIcon />
                    {t("share")}
                  </Button>
                }
              >
                <ul className="divide-y divide-gray-100 dark:divide-gray-800">
                  {detail.shares.map((share) => (
                    <li
                      key={share.id}
                      className="flex items-center justify-between gap-3 px-5 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-gray-800 dark:text-white/90">
                          {share.recipient?.name ??
                            share.department?.name ??
                            "—"}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {t(`values.access_level.${share.access_level}`)}
                          {share.expires_at
                            ? ` · ${t("until")} ${formatDateTime(share.expires_at)}`
                            : ""}
                        </p>
                      </div>
                      <Button
                        size="icon-xs"
                        variant="ghost"
                        aria-label={t("delete")}
                        onClick={() => removeShare(share.id)}
                      >
                        <TrashBinIcon className="text-red-500" />
                      </Button>
                    </li>
                  ))}
                  {detail.shares.length === 0 && (
                    <EmptyState>{t("noShares")}</EmptyState>
                  )}
                </ul>
              </SectionCard>

              {/* Liens publics */}
              <SectionCard
                title={t("linksTitle")}
                actions={
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setLinkOpen(true)}
                  >
                    <LinkIcon />
                    {t("createPublicLink")}
                  </Button>
                }
              >
                <ul className="divide-y divide-gray-100 dark:divide-gray-800">
                  {detail.share_links.map((link) => (
                    <li key={link.id} className="space-y-2 px-5 py-3 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <Badge
                          variant="light"
                          color={link.is_usable ? "success" : "gray"}
                          size="sm"
                        >
                          {t(link.is_usable ? "linkUsable" : "linkUnusable")}
                        </Badge>
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {t(`values.access_level.${link.access_level}`)} ·{" "}
                          {link.download_count}
                          {link.max_downloads
                            ? `/${link.max_downloads}`
                            : ""}{" "}
                          {t("downloadsShort")}
                          {link.has_password
                            ? ` · ${t("passwordProtected")}`
                            : ""}
                        </span>
                      </div>
                      <p className="font-mono truncate text-xs text-gray-600 dark:text-gray-400">
                        {link.url}
                      </p>
                      <div className="flex gap-2">
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => copy(link.url)}
                        >
                          <CopyIcon />
                          {t("copyLink")}
                        </Button>
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => toggleLink(link)}
                        >
                          {t(link.is_active ? "deactivate" : "activate")}
                        </Button>
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          aria-label={t("delete")}
                          onClick={() => deleteLink(link)}
                        >
                          <TrashBinIcon className="text-red-500" />
                        </Button>
                      </div>
                    </li>
                  ))}
                  {detail.share_links.length === 0 && (
                    <EmptyState>{t("noLinks")}</EmptyState>
                  )}
                </ul>
              </SectionCard>
            </>
          )}
        </div>
      </div>

      <ResourceFormDialog
        definition={getResourceDefinition("documents")}
        open={editOpen}
        onOpenChange={setEditOpen}
        editing={documentRecord}
        onSubmit={async (values, file) => {
          await getResourceApi("documents").update?.(
            documentRecord,
            values,
            file,
          );
          setNotice(t("savedNotice"));
          await load();
          await reloadLookups();
        }}
      />

      <NewVersionDialog
        open={versionOpen}
        onOpenChange={setVersionOpen}
        documentId={document.id}
        onDone={() => void run(async () => undefined, t("versionUploaded"))}
      />

      <ShareDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        target={{
          type: "document",
          id: document.id,
          label: document.reference,
        }}
        onShared={() => void run(async () => undefined, t("sharedNotice"))}
      />

      <PublicLinkDialog
        open={linkOpen}
        onOpenChange={setLinkOpen}
        documentId={document.id}
        onCreated={(url) =>
          void run(async () => undefined, t("linkCreated", { url }))
        }
      />
    </div>
  );
}

function NewVersionDialog({
  open,
  onOpenChange,
  documentId,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentId: number;
  onDone: () => void;
}) {
  const t = useTranslations("ged");
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!file) {
      setError(t("required"));
      return;
    }
    setSubmitting(true);
    try {
      await api(`/documents/${documentId}/versions`, {
        method: "POST",
        body: toFormData({ file, change_note: note || null }),
      });
      setFile(null);
      setNote("");
      setError("");
      onOpenChange(false);
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader className="pe-10">
          <DialogTitle>{t("newVersion")}</DialogTitle>
          <DialogDescription>{t("newVersionDescription")}</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(event) => void submit(event)}
          className="space-y-4"
          noValidate
        >
          <AlertMessage>{error}</AlertMessage>
          <Field>
            <FieldLabel>
              {t("fields.file")} <span className="text-red-500">*</span>
            </FieldLabel>
            <Input
              type="file"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
          </Field>
          <Field>
            <FieldLabel>{t("fields.change_note")}</FieldLabel>
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              className={textareaClassName}
            />
          </Field>
          <DialogFooter className="mx-0 mb-0 p-0 pt-2">
            <Button
              variant="outline"
              type="button"
              onClick={() => onOpenChange(false)}
            >
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? t("saving") : t("upload")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PublicLinkDialog({
  open,
  onOpenChange,
  documentId,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentId: number;
  onCreated: (url: string) => void;
}) {
  const t = useTranslations("ged");
  const [accessLevel, setAccessLevel] = useState("download");
  const [password, setPassword] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [maxDownloads, setMaxDownloads] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      const link = await api<{ url: string }>(
        `/documents/${documentId}/links`,
        {
          method: "POST",
          body: JSON.stringify({
            access_level: accessLevel,
            password: password || null,
            expires_at: fromDateTimeLocal(expiresAt),
            max_downloads: maxDownloads ? Number(maxDownloads) : null,
          }),
        },
      );
      setPassword("");
      setExpiresAt("");
      setMaxDownloads("");
      setError("");
      onOpenChange(false);
      onCreated(link.url);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader className="pe-10">
          <DialogTitle>{t("createPublicLink")}</DialogTitle>
          <DialogDescription>
            {t("resources.shareLinks.description")}
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(event) => void submit(event)}
          className="space-y-4"
          noValidate
        >
          <AlertMessage>{error}</AlertMessage>
          <Field>
            <FieldLabel>{t("fields.access_level")}</FieldLabel>
            <select
              value={accessLevel}
              onChange={(event) => setAccessLevel(event.target.value)}
              className={selectClassName}
            >
              {["view", "download"].map((level) => (
                <option key={level} value={level}>
                  {t(`values.access_level.${level}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field>
            <FieldLabel>{t("fields.password")}</FieldLabel>
            <Input
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {t("hints.linkPassword")}
            </p>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel>{t("fields.expires_at")}</FieldLabel>
              <Input
                type="datetime-local"
                value={expiresAt}
                onChange={(event) => setExpiresAt(event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel>{t("fields.max_downloads")}</FieldLabel>
              <Input
                type="number"
                min={1}
                value={maxDownloads}
                onChange={(event) => setMaxDownloads(event.target.value)}
              />
            </Field>
          </div>
          <DialogFooter className="mx-0 mb-0 p-0 pt-2">
            <Button
              variant="outline"
              type="button"
              onClick={() => onOpenChange(false)}
            >
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? t("saving") : t("create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
