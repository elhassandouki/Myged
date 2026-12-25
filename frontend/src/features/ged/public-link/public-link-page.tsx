/**
 * Page publique d'un lien de partage : /l/:token (sans compte).
 *  1. GET  /api/public/links/{token}/info  → titre, mot de passe requis, état du lien ;
 *  2. formulaire de mot de passe si le lien est protégé ;
 *  3. POST /api/public/links/{token}/open  → le fichier, affiché dans la page
 *     (PDF, image, texte) ou téléchargé selon le niveau du lien.
 */
import { PageMeta } from "@/components/shared/page-meta";
import { EdocyraLogo } from "@/features/brand/edocyra-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PublicLinkInfo } from "@/features/ged/api/types";
import { formatBytes, formatDateTime } from "@/features/ged/utils/format";
import { DownloadIcon, EyeIcon, FileIcon, LockIcon } from "@/icons";
import { useTranslations } from "@/i18n";
import {
  api,
  ApiError,
  apiPostBlob,
  errorMessage,
  isSafePreview,
  saveBlob,
} from "@/services/api-client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useParams } from "react-router";

interface OpenedFile {
  url: string;
  type: string;
  blob: Blob;
  filename: string;
}

export default function PublicLinkPage() {
  const t = useTranslations("ged.publicLink");
  const { token = "" } = useParams();
  const [info, setInfo] = useState<PublicLinkInfo | null>(null);
  const [loadError, setLoadError] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [opening, setOpening] = useState(false);
  const [file, setFile] = useState<OpenedFile | null>(null);

  /** Récupère le fichier (après vérification du mot de passe côté serveur). */
  const fetchFile = useCallback(
    async (download: boolean, pwd: string) => {
      setOpening(true);
      setError("");
      try {
        const { blob, filename } = await apiPostBlob(
          `/public/links/${token}/open`,
          {
            password: pwd || null,
            download,
          },
        );
        if (download || !isSafePreview(blob)) {
          saveBlob(blob, filename);
          if (!isSafePreview(blob)) setError(t("noPreview"));
          return;
        }
        setFile((previous) => {
          if (previous) URL.revokeObjectURL(previous.url);
          return {
            url: URL.createObjectURL(blob),
            type: blob.type,
            blob,
            filename,
          };
        });
      } catch (err) {
        if (err instanceof ApiError && err.status === 403)
          setError(t("wrongPassword"));
        else if (err instanceof ApiError && err.status === 429)
          setError(t("tooManyAttempts"));
        else setError(errorMessage(err));
      } finally {
        setOpening(false);
      }
    },
    [token, t],
  );

  useEffect(() => {
    let active = true;
    api<PublicLinkInfo>(`/public/links/${token}/info`)
      .then((data) => {
        if (!active) return;
        setInfo(data);
        // Lien sans mot de passe : le document s'affiche directement
        if (data.available && !data.has_password && data.file?.inline)
          void fetchFile(false, "");
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoadError(
          err instanceof ApiError && err.status === 404
            ? t("notFound")
            : errorMessage(err),
        );
      });
    return () => {
      active = false;
    };
  }, [token, t, fetchFile]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!password) {
      setError(t("passwordRequired"));
      return;
    }
    void fetchFile(false, password);
  };

  return (
    <>
      <PageMeta
        title={`E-docyra — ${info?.title ?? t("title")}`}
        description={t("subtitle")}
      />
      <main className="flex min-h-svh flex-col items-center bg-gray-50 px-4 py-10 dark:bg-gray-950">
        <div className={`w-full ${file ? "max-w-5xl" : "max-w-md"}`}>
          <div className="mb-4 flex justify-center">
            <EdocyraLogo className="text-xl dark:hidden" />
            <EdocyraLogo
              variant="dark"
              className="hidden text-xl dark:inline-flex"
            />
          </div>
          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-theme-sm sm:p-8 dark:border-gray-800 dark:bg-gray-900">
            {loadError && (
              <Message title={t("unavailableTitle")} text={loadError} />
            )}
            {!info && !loadError && (
              <p className="text-center text-sm text-gray-500">
                {t("loading")}
              </p>
            )}
            {info && (
              <>
                <header className="mb-6 flex items-start gap-3">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                    {info.has_password && !file ? (
                      <LockIcon className="size-5" />
                    ) : (
                      <FileIcon className="size-5" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="font-mono text-xs text-gray-500">
                      {info.reference}
                    </p>
                    <h1 className="truncate text-lg font-semibold text-gray-900 dark:text-white">
                      {info.title ?? t("title")}
                    </h1>
                    {info.file && (
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {info.file.name} · {formatBytes(info.file.size)}
                        {info.expires_at &&
                          ` · ${t("expires", { date: formatDateTime(info.expires_at) })}`}
                      </p>
                    )}
                  </div>
                </header>

                {!info.available && (
                  <Message
                    title={t("unavailableTitle")}
                    text={t(`reasons.${info.reason ?? "unavailable"}`)}
                  />
                )}

                {info.available && info.has_password && !file && (
                  <form onSubmit={submit} className="space-y-4" noValidate>
                    <p className="text-sm text-gray-600 dark:text-gray-300">
                      {t("protected")}
                    </p>
                    <div className="space-y-1.5">
                      <label
                        htmlFor="link-password"
                        className="text-sm font-medium text-gray-700 dark:text-gray-300"
                      >
                        {t("password")}
                      </label>
                      <Input
                        id="link-password"
                        type="password"
                        autoFocus
                        autoComplete="off"
                        value={password}
                        aria-invalid={Boolean(error)}
                        onChange={(event) => setPassword(event.target.value)}
                      />
                    </div>
                    {error && (
                      <p role="alert" className="text-sm text-red-500">
                        {error}
                      </p>
                    )}
                    <Button type="submit" className="w-full" disabled={opening}>
                      {opening ? t("opening") : t("open")}
                    </Button>
                  </form>
                )}

                {info.available && !info.has_password && !file && (
                  <div className="space-y-3">
                    {error && (
                      <p role="alert" className="text-sm text-red-500">
                        {error}
                      </p>
                    )}
                    <Button
                      className="w-full"
                      disabled={opening}
                      onClick={() =>
                        void fetchFile(
                          info.access_level === "download" &&
                            !info.file?.inline,
                          "",
                        )
                      }
                    >
                      {opening ? t("opening") : t("open")}
                    </Button>
                  </div>
                )}

                {file && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                        <EyeIcon className="size-4" />
                        {info.access_level === "download"
                          ? t("viewAndDownload")
                          : t("viewOnly")}
                      </p>
                      {info.access_level === "download" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => saveBlob(file.blob, file.filename)}
                        >
                          <DownloadIcon />
                          {t("download")}
                        </Button>
                      )}
                    </div>
                    {file.type.startsWith("image/") ? (
                      <img
                        src={file.url}
                        alt={info.title ?? ""}
                        className="mx-auto max-h-[75vh] rounded-lg border border-gray-200 dark:border-gray-700"
                      />
                    ) : (
                      <iframe
                        src={file.url}
                        title={info.title ?? t("title")}
                        className="h-[75vh] w-full rounded-lg border border-gray-200 dark:border-gray-700"
                      />
                    )}
                  </div>
                )}
              </>
            )}
          </section>
          <p className="mt-4 text-center text-xs text-gray-400">
            {t("footer")}
          </p>
        </div>
      </main>
    </>
  );
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-xl bg-gray-50 p-4 text-center dark:bg-gray-800/60">
      <p className="font-medium text-gray-800 dark:text-white/90">{title}</p>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{text}</p>
    </div>
  );
}
