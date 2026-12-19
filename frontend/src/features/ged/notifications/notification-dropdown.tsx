/**
 * Cloche de notifications de l'en-tête, branchée sur GET /api/notifications.
 * Même apparence que le composant du template (components/shared/header/notification-dropdown),
 * qui est conservé intact ; l'en-tête importe désormais cette version.
 */
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { AppNotification } from "@/features/ged/api/types";
import { formatDateTime } from "@/features/ged/utils/format";
import { useTranslations } from "@/i18n";
import { BellIcon, CheckIcon, XIcon } from "@/icons";
import { api, type Paginated } from "@/services/api-client";
import { cn } from "@/utils";
import { Fragment, useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";

type NotificationPage = Paginated<AppNotification> & { unread_count: number };

const POLL_INTERVAL_MS = 60_000;

export default function GedNotificationDropdown() {
  const t = useTranslations("ged.notificationsMenu");
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);

  const load = useCallback(async () => {
    try {
      const result = await api<NotificationPage>("/notifications", {
        query: { per_page: 8 },
      });
      setItems(result.data);
      setUnread(result.unread_count);
    } catch {
      // La cloche ne doit jamais bloquer l'interface (ex. session expirée).
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (open) void load();
  };

  const openNotification = async (item: AppNotification) => {
    setIsOpen(false);
    if (!item.read_at) {
      await api(`/notifications/${item.id}/read`, { method: "POST" }).catch(
        () => undefined,
      );
      void load();
    }
    if (item.data.document_id)
      void navigate(`/documents/${item.data.document_id}`);
    else if (item.data.kind === "access_request")
      void navigate("/access-requests");
    else if (item.data.kind === "backup") void navigate("/backups");
    else void navigate("/notifications");
  };

  const markAllRead = async () => {
    await api("/notifications/read-all", { method: "POST" }).catch(
      () => undefined,
    );
    void load();
  };

  return (
    <DropdownMenu open={isOpen} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="icon-lg"
            className="relative"
            aria-label={t("toggle")}
          >
            <span
              className={cn(
                "absolute inset-e-0 -top-0.5 z-10 h-2 w-2 translate-x-1/2 rounded-full bg-orange-400 rtl:-inset-e-1.5",
                unread > 0 ? "flex" : "hidden",
              )}
            >
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-orange-400 opacity-75" />
            </span>
            <BellIcon className="size-auto!" />
          </Button>
        }
      />

      <DropdownMenuContent
        align="end"
        sideOffset={12}
        className="w-87.5 overflow-hidden p-3 sm:w-90.25 dark:bg-[#1E2635]"
      >
        <div className="flex items-center justify-between pb-3">
          <h5 className="text-title-sm font-semibold text-gray-800 dark:text-gray-200">
            {t("title")}
            {unread > 0 && (
              <span className="ms-2 text-sm font-normal text-gray-500">
                ({unread})
              </span>
            )}
          </h5>
          <div className="flex items-center gap-1">
            {unread > 0 && (
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => void markAllRead()}
                aria-label={t("markAllRead")}
                title={t("markAllRead")}
              >
                <CheckIcon className="size-5" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => setIsOpen(false)}
              aria-label={t("close")}
            >
              <XIcon className="size-5" />
            </Button>
          </div>
        </div>

        <DropdownMenuSeparator className="my-0" />

        <ScrollArea scrollbars="vertical" className="h-96">
          <div className="flex flex-col pe-2">
            {items.length === 0 && (
              <p className="px-3 py-10 text-center text-sm text-gray-500 dark:text-gray-400">
                {t("empty")}
              </p>
            )}
            {items.map((item) => (
              <Fragment key={item.id}>
                <DropdownMenuItem
                  onClick={() => void openNotification(item)}
                  className={cn(
                    "flex items-start gap-3 rounded-lg p-3 hover:bg-gray-100 dark:hover:bg-white/5",
                    !item.read_at && "bg-brand-50/60 dark:bg-brand-500/10",
                  )}
                >
                  <span
                    className={cn(
                      "mt-1.5 size-2 shrink-0 rounded-full",
                      item.read_at
                        ? "bg-gray-300 dark:bg-gray-600"
                        : "bg-brand-500",
                    )}
                  />
                  <span className="block flex-1 text-start">
                    <span className="mb-1 block text-sm font-medium text-gray-800 dark:text-white/90">
                      {item.data.title ?? t("title")}
                    </span>
                    <span className="mb-1.5 block text-sm text-gray-500 dark:text-gray-400">
                      {item.data.message}
                    </span>
                    <span className="text-xs text-gray-400">
                      {formatDateTime(item.created_at)}
                    </span>
                  </span>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="my-0.5 bg-gray-100 last-of-type:hidden dark:bg-gray-700" />
              </Fragment>
            ))}
          </div>
        </ScrollArea>

        <Button
          variant="outline"
          size="default"
          nativeButton={false}
          render={<Link to="/notifications" />}
          className="mt-3 w-full"
          onClick={() => setIsOpen(false)}
        >
          {t("viewAll")}
        </Button>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
