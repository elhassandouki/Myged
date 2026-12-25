/**
 * Logo officiel E-docyra (symbole à trois bandes + nom en Outfit Medium).
 * Couleurs de la charte graphique :
 * - "light" : sur fond clair (Bleu Ciel, Bleu Docyra, Bleu Profond)
 * - "dark"  : sur fond sombre (la bande du bas passe en brand-400)
 * - "white" : sur fond bleu ou dégradé (tout en blanc)
 * Les fichiers SVG équivalents sont dans public/images/logo/.
 */
import { cn } from "@/utils";

const PATHS = [
  "M381 389 L470 300 Q482 288 500 288 L776 288 L680 389 Z",
  "M407 399 L810 399 L715 500 L407 500 A50.5 50.5 0 0 1 407 399 Z",
  "M474 511 L843 511 L748 612 L474 612 A50.5 50.5 0 0 1 474 511 Z",
];

const PALETTES = {
  light: ["#9CB9FF", "#465FFF", "#2A31D8"],
  dark: ["#9CB9FF", "#465FFF", "#7592FF"],
  white: ["#FFFFFF", "#FFFFFF", "#FFFFFF"],
} as const;

export type LogoVariant = keyof typeof PALETTES;

export const BRAND_NAME = "E-docyra";

export function EdocyraSymbol({
  variant = "light",
  className,
}: {
  variant?: LogoVariant;
  className?: string;
}) {
  return (
    <svg
      viewBox="336 268 528 364"
      aria-hidden="true"
      focusable="false"
      className={cn("h-8 w-auto shrink-0", className)}
    >
      {PATHS.map((d, i) => (
        <path key={d} d={d} fill={PALETTES[variant][i]} />
      ))}
    </svg>
  );
}

/**
 * Symbole + nom. La taille suit la police (classe text-*) : symbole haut
 * de 1,05 em, écart de 0,3 em, comme dans la charte.
 */
export function EdocyraLogo({
  variant = "light",
  className,
}: {
  variant?: LogoVariant;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-[0.3em] leading-none font-medium tracking-[-0.01em]",
        variant === "light" ? "text-gray-900" : "text-white",
        className,
      )}
    >
      <EdocyraSymbol variant={variant} className="h-[1.05em]" />
      <span>{BRAND_NAME}</span>
    </span>
  );
}
