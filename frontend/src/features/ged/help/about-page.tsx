/**
 * Page « À propos » : l'établissement, ses coordonnées, ses départements (ou
 * services, avec téléphone et e-mail facultatifs) et la plateforme.
 * Contenu modifiable dans help-content.ts (aboutContent).
 */
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import { PageMeta } from "@/components/shared/page-meta";
import { CallIcon, ClockIcon, GlobeIcon, MailIcon, MapIcon } from "@/icons";
import { useLocale } from "@/i18n";
import type { ReactNode } from "react";
import { aboutContent, type AboutContent } from "./help-content";

const ICONS: Record<AboutContent["contacts"][number]["icon"], ReactNode> = {
  map: <MapIcon className="size-5" />,
  call: <CallIcon className="size-5" />,
  mail: <MailIcon className="size-5" />,
  clock: <ClockIcon className="size-5" />,
  globe: <GlobeIcon className="size-5" />,
};

export default function AboutPage() {
  const content = aboutContent(useLocale());

  return (
    <div>
      <PageMeta title={content.title} description={content.subtitle} />
      <PageBreadcrumb pageTitle={content.title} />

      <section className="mb-6 overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
        <div className="flex flex-col gap-4 bg-linear-to-r from-brand-600 to-brand-400 px-6 py-8 text-white sm:flex-row sm:items-center sm:gap-6 sm:px-8">
          {content.orgLogo && (
            <span className="inline-flex shrink-0 self-start rounded-xl bg-white p-2 shadow-sm sm:self-auto">
              <img
                src={content.orgLogo}
                alt={content.orgLogoAlt ?? content.orgName}
                width={247}
                height={61}
                className="h-12 w-auto sm:h-14"
              />
            </span>
          )}
          <div>
            <p className="text-3xl font-bold tracking-tight">
              {content.orgName}
            </p>
            <p className="mt-1 text-sm text-white/85">{content.orgTagline}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-px bg-gray-100 sm:grid-cols-4 dark:bg-gray-800">
          {content.figures.map((figure) => (
            <div
              key={figure.label}
              className="bg-white px-6 py-4 dark:bg-gray-900"
            >
              <p className="text-xl font-semibold text-gray-900 dark:text-white">
                {figure.value}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {figure.label}
              </p>
            </div>
          ))}
        </div>
        <p className="px-6 py-5 text-sm leading-relaxed text-gray-600 sm:px-8 dark:text-gray-300">
          {content.mission}
        </p>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
          <h2 className="mb-4 font-semibold text-gray-800 dark:text-white/90">
            {content.contactTitle}
          </h2>
          <ul className="space-y-4">
            {content.contacts.map((contact) => (
              <li key={contact.label} className="flex gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                  {ICONS[contact.icon]}
                </span>
                <span>
                  <span className="block text-xs text-gray-500 dark:text-gray-400">
                    {contact.label}
                  </span>
                  {contact.href ? (
                    <a
                      href={contact.href}
                      className="text-sm font-medium text-gray-800 hover:text-brand-600 dark:text-white/90"
                      target={
                        contact.href.startsWith("http") ? "_blank" : undefined
                      }
                      rel="noreferrer"
                    >
                      {contact.value}
                    </a>
                  ) : (
                    <span className="text-sm font-medium text-gray-800 dark:text-white/90">
                      {contact.value}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
          <h2 className="mb-4 font-semibold text-gray-800 dark:text-white/90">
            {content.servicesTitle}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <tbody>
                {content.services.map((service) => (
                  <tr
                    key={service.name}
                    className="border-b border-gray-100 last:border-0 dark:border-gray-800"
                  >
                    <td className="py-3 pe-4 align-top font-medium text-gray-800 dark:text-white/90">
                      {service.name}
                      {service.detail && (
                        <span className="mt-0.5 block text-xs font-normal text-gray-500 dark:text-gray-400">
                          {service.detail}
                        </span>
                      )}
                    </td>
                    {service.phone && (
                      <td className="py-3 pe-4 align-top whitespace-nowrap text-gray-600 dark:text-gray-300">
                        <a
                          href={`tel:${service.phone.replace(/\s/g, "")}`}
                          className="hover:text-brand-600"
                        >
                          {service.phone}
                        </a>
                      </td>
                    )}
                    {service.email && (
                      <td className="py-3 align-top whitespace-nowrap text-gray-600 dark:text-gray-300">
                        <a
                          href={`mailto:${service.email}`}
                          className="hover:text-brand-600"
                        >
                          {service.email}
                        </a>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-5 xl:col-span-2 dark:border-gray-800 dark:bg-white/3">
          <h2 className="mb-4 font-semibold text-gray-800 dark:text-white/90">
            {content.platformTitle}
          </h2>
          <dl className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
            {content.platform.map((item) => (
              <div key={item.label}>
                <dt className="text-xs text-gray-500 dark:text-gray-400">
                  {item.label}
                </dt>
                <dd className="text-sm text-gray-800 dark:text-white/90">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
      {content.note && (
        <p className="mt-4 text-xs text-gray-400">{content.note}</p>
      )}
    </div>
  );
}
