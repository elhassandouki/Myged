import { lazy, type ComponentType } from "react";

const RELOAD_KEY = "e-docyra:lazy-reload";

function readFlag(): boolean {
  try {
    return sessionStorage.getItem(RELOAD_KEY) === "1";
  } catch {
    return false;
  }
}

function writeFlag(on: boolean) {
  try {
    if (on) sessionStorage.setItem(RELOAD_KEY, "1");
    else sessionStorage.removeItem(RELOAD_KEY);
  } catch {
    // stockage indisponible (navigation privée) : rien à mémoriser
  }
}

/**
 * MYGED : React.lazy, avec un rechargement automatique de la page.
 *
 * Chaque page est un fichier JavaScript séparé, téléchargé à sa première ouverture.
 * Après une mise à jour du site, les anciens fichiers n'existent plus : si le
 * téléchargement échoue, la page est rechargée une fois pour récupérer la nouvelle
 * version. Un second échec est remonté normalement (serveur injoignable…).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- même contrainte que React.lazy
export function lazyWithReload<T extends ComponentType<any>>(
  load: () => Promise<{ default: T }>,
) {
  return lazy(() =>
    load().then(
      (module) => {
        writeFlag(false);
        return module;
      },
      (error: unknown) => {
        if (readFlag()) throw error;
        writeFlag(true);
        window.location.reload();
        return new Promise<{ default: T }>(() => undefined);
      },
    ),
  );
}
