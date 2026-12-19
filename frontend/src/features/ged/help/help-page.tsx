/**
 * Page « Assistance » (menu du profil) : guides rapides des fonctions de
 * MYGED, recherche, questions fréquentes et rôles. Contenu : help-content.ts.
 */
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import { PageMeta } from "@/components/shared/page-meta";
import {
  ChevronDownIcon,
  FileIcon,
  FolderIcon,
  InboxIcon,
  LinkIcon,
  MailIcon,
  SearchIcon,
  ShareIcon,
  BellIcon,
  ChatIcon,
} from "@/icons";
import { useLocale } from "@/i18n";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { helpContent } from "./help-content";

const GUIDE_ICONS: Record<string, ReactNode> = {
  upload: <FileIcon className="size-5" />,
  search: <SearchIcon className="size-5" />,
  share: <ShareIcon className="size-5" />,
  link: <LinkIcon className="size-5" />,
  access: <InboxIcon className="size-5" />,
  versions: <ChatIcon className="size-5" />,
  folders: <FolderIcon className="size-5" />,
  notifications: <BellIcon className="size-5" />,
};

const normalize = (text: string) =>
  text
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");

export default function HelpPage() {
  const content = helpContent(useLocale());
  const [query, setQuery] = useState("");
  const [openGuide, setOpenGuide] = useState<string | null>("upload");
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const q = normalize(query.trim());
  const guides = content.guides.filter(
    (guide) =>
      !q ||
      normalize(
        [guide.title, guide.summary, ...guide.steps].join(" "),
      ).includes(q),
  );
  const faq = content.faq.filter(
    (item) => !q || normalize(item.q + " " + item.a).includes(q),
  );

  return (
    <div>
      <PageMeta title={content.title} description={content.subtitle} />
      <PageBreadcrumb pageTitle={content.title} />

      <section className="mb-6 rounded-2xl border border-gray-200 bg-linear-to-br from-brand-50 to-white p-6 sm:p-8 dark:border-gray-800 dark:from-brand-500/10 dark:to-gray-900">
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">
          {content.title}
        </h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
          {content.subtitle}
        </p>
        <div className="relative mt-5 max-w-xl">
          <SearchIcon className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-gray-400" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={content.searchPlaceholder}
            className="h-12 w-full rounded-xl border border-gray-200 bg-white ps-12 pe-4 text-sm text-gray-800 shadow-theme-xs focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 focus:outline-hidden dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
        </div>
      </section>

      {guides.length === 0 && faq.length === 0 && (
        <p className="mb-6 rounded-xl bg-gray-50 p-4 text-sm text-gray-500 dark:bg-gray-800/50">
          {content.noResult}
        </p>
      )}

      {guides.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-lg font-semibold text-gray-800 dark:text-white/90">
            {content.guidesTitle}
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {guides.map((guide) => {
              const open = openGuide === guide.key || Boolean(q);
              return (
                <article
                  key={guide.key}
                  className="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3"
                >
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenGuide(open && !q ? null : guide.key)}
                    className="flex w-full items-start gap-3 p-5 text-start"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                      {GUIDE_ICONS[guide.key]}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-gray-800 dark:text-white/90">
                        {guide.title}
                      </span>
                      <span className="block text-sm text-gray-500 dark:text-gray-400">
                        {guide.summary}
                      </span>
                    </span>
                    <ChevronDownIcon
                      className={`mt-1 size-5 shrink-0 text-gray-400 transition ${open ? "rotate-180" : ""}`}
                    />
                  </button>
                  {open && (
                    <div className="border-t border-gray-100 px-5 pt-4 pb-5 dark:border-gray-800">
                      <ol className="space-y-2.5">
                        {guide.steps.map((step, index) => (
                          <li
                            key={step}
                            className="flex gap-3 text-sm text-gray-700 dark:text-gray-300"
                          >
                            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-semibold text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                              {index + 1}
                            </span>
                            <span className="pt-0.5">{step}</span>
                          </li>
                        ))}
                      </ol>
                      <Link
                        to={guide.link.to}
                        className="mt-4 inline-flex h-9 items-center rounded-lg border border-gray-300 px-3 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
                      >
                        {guide.link.label}
                      </Link>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_22rem]">
        {faq.length > 0 && (
          <section>
            <h2 className="mb-3 text-lg font-semibold text-gray-800 dark:text-white/90">
              {content.faqTitle}
            </h2>
            <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-200 bg-white dark:divide-gray-800 dark:border-gray-800 dark:bg-white/3">
              {faq.map((item, index) => {
                const open = openFaq === index || Boolean(q);
                return (
                  <li key={item.q}>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenFaq(open && !q ? null : index)}
                      className="flex w-full items-center justify-between gap-3 px-5 py-4 text-start text-sm font-medium text-gray-800 dark:text-white/90"
                    >
                      {item.q}
                      <ChevronDownIcon
                        className={`size-5 shrink-0 text-gray-400 transition ${open ? "rotate-180" : ""}`}
                      />
                    </button>
                    {open && (
                      <p className="px-5 pb-4 text-sm text-gray-600 dark:text-gray-300">
                        {item.a}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <aside className="space-y-6">
          <section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <h2 className="font-semibold text-gray-800 dark:text-white/90">
              {content.rolesTitle}
            </h2>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {content.rolesIntro}
            </p>
            <dl className="mt-4 space-y-3">
              {content.roles.map((role) => (
                <div key={role.name}>
                  <dt className="text-sm font-medium text-gray-800 dark:text-white/90">
                    {role.name}
                  </dt>
                  <dd className="text-xs text-gray-500 dark:text-gray-400">
                    {role.can}
                  </dd>
                </div>
              ))}
            </dl>
            <h3 className="mt-5 text-sm font-semibold text-gray-800 dark:text-white/90">
              {content.levelsTitle}
            </h3>
            <table className="mt-2 w-full text-xs">
              <tbody>
                {content.levels.map((level) => (
                  <tr
                    key={level.name}
                    className="border-t border-gray-100 dark:border-gray-800"
                  >
                    <td className="py-2 pe-3 font-medium text-gray-700 dark:text-gray-300">
                      {level.name}
                    </td>
                    <td className="py-2 text-gray-500 dark:text-gray-400">
                      {level.can}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="rounded-2xl bg-brand-500 p-5 text-white">
            <MailIcon className="size-6" />
            <h2 className="mt-2 font-semibold">{content.contactTitle}</h2>
            <p className="mt-1 text-sm text-white/85">{content.contactText}</p>
            <Link
              to="/about"
              className="mt-4 inline-flex h-9 items-center rounded-lg bg-white px-3 text-sm font-medium text-brand-600 hover:bg-white/90"
            >
              {content.contactButton}
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
