"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export type OptionsView = "chain" | "positions" | "orders" | "history";

interface ViewTabsProps {
  active: OptionsView;
  onChange: (view: OptionsView) => void;
  counts?: Partial<Record<OptionsView, number>>;
}

const VIEWS: OptionsView[] = ["chain", "positions", "orders", "history"];

export function ViewTabs({ active, onChange, counts }: ViewTabsProps) {
  const t = useTranslations("options");

  return (
    <div
      role="tablist"
      aria-label={t("views.label")}
      className="flex items-center gap-1 border-b border-border"
    >
      {VIEWS.map((view) => {
        const isActive = active === view;
        const count = counts?.[view];
        return (
          <button
            key={view}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-label={t(`views.${view}`)}
            onClick={() => onChange(view)}
            className={cn(
              "relative px-3 py-2 text-sm font-medium transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              isActive
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <span>{t(`views.${view}`)}</span>
            {typeof count === "number" && count > 0 && (
              <span
                aria-hidden="true"
                className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-xs"
              >
                {count}
              </span>
            )}
            {isActive && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-px h-0.5 bg-primary"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
