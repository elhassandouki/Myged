/**
 * Contrôle d'un fichier avant l'envoi : formats autorisés et taille maximale
 * réellement acceptée par le serveur (limite de l'application ET de PHP,
 * fournie par /api/lookups). Évite le message « The file failed to upload ».
 */
import type { Lookups } from "@/features/ged/api/types";
import { formatBytes } from "./format";

const DEFAULT_EXTENSIONS = [
  "pdf",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
  "odt",
  "ods",
  "txt",
  "csv",
  "png",
  "jpg",
  "jpeg",
];

export function uploadRules(lookups: Pick<Lookups, "upload">) {
  const extensions = lookups.upload?.allowed_extensions ?? DEFAULT_EXTENSIONS;
  return {
    maxBytes: lookups.upload?.max_bytes ?? 20 * 1024 * 1024,
    extensions,
    accept: extensions.map((extension) => `.${extension}`).join(","),
  };
}

export type UploadProblem =
  | { kind: "type"; extensions: string }
  | { kind: "size"; size: string; max: string };

export function checkUpload(
  file: File,
  lookups: Pick<Lookups, "upload">,
): UploadProblem | null {
  const rules = uploadRules(lookups);
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!rules.extensions.includes(extension)) {
    return { kind: "type", extensions: rules.extensions.join(", ") };
  }
  if (file.size > rules.maxBytes) {
    return {
      kind: "size",
      size: formatBytes(file.size),
      max: formatBytes(rules.maxBytes),
    };
  }
  return null;
}
