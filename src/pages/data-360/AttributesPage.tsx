// Data360 → Attributes — table layout (search + filters); action icon opens detail sheet.
// No views/overview/column config. Create stays on the shell TopBar.
// Change: hide API Name / Data Type columns + Data Type filter (not in live Attributes UI).
// Change: group rows by Standard / My Attribute instead of repeating Type on every row.
// Change: sticky table header + sticky type section headers (Standard → My Attribute on scroll).
// Change: Type + Created by filters always visible (no Add filter menu).
// Change: drop actions column; attribute name opens the detail sheet.
// Reuses existing Attribute dummy data; fields remain on the model for the API tab.

import { Fragment, useMemo, useState } from "react";
import {
  ChevronDown,
  ListFilter,
  // @undo PanelRight was the per-row actions column control.
  // PanelRight,
  // @undo Plus / X were for Add filter + removable chips.
  // Plus,
  Search,
  // X,
} from "@/components/icons/protoLucide";
import * as Popover from "@radix-ui/react-popover";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { Check } from "@/components/icons/protoLucide";
// @undo Badge was used for per-row Type; type is now a section header.
// import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ATTRIBUTES,
  type Attribute,
  // @undo Data Type filter/column not in live Attributes UI.
  // type AttributeDataType,
  type AttributeKind,
} from "@/data/attributes";
import AttributeDetailSheet from "./AttributeDetailSheet";
import { cn } from "@/lib/utils";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatDate(iso: string) {
  const d = new Date(iso);
  return `${String(d.getUTCDate()).padStart(2, "0")} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

const ATTRIBUTE_KIND_ORDER: AttributeKind[] = ["Standard", "My Attribute"];

type FilterKey = "kind" | "createdBy";
// @undo "dataType" filter removed — not shown in live Attributes UI.

const FILTER_LABELS: Record<FilterKey, string> = {
  kind: "Type",
  // dataType: "Data Type",
  createdBy: "Created by",
};

function MultiFilterChip({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: string[];
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  const summary =
    selected.length === 0
      ? "All"
      : selected.length === 1
        ? selected[0]
        : `${selected[0]}, ${selected.length - 1} more…`;

  const toggle = (option: string) => {
    onChange(
      selected.includes(option)
        ? selected.filter((v) => v !== option)
        : [...selected, option]
    );
  };

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-2.5 py-1.5 text-sm outline-none transition-colors hover:bg-muted/40"
        >
          <span className="font-medium">{label}</span>
          <span className="text-muted-foreground">is</span>
          <span className="max-w-[160px] truncate">{summary}</span>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={4}
          className="z-50 w-[220px] rounded-md border border-border bg-popover p-2 text-sm shadow-lg"
        >
          <div className="max-h-[240px] space-y-0.5 overflow-y-auto">
            {options.map((option) => {
              const checked = selected.includes(option);
              return (
                <label
                  key={option}
                  className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 hover:bg-muted"
                >
                  <CheckboxPrimitive.Root
                    checked={checked}
                    onCheckedChange={() => toggle(option)}
                    className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm border border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground"
                  >
                    <CheckboxPrimitive.Indicator>
                      <Check className="h-3 w-3" />
                    </CheckboxPrimitive.Indicator>
                  </CheckboxPrimitive.Root>
                  <span className="truncate">{option}</span>
                </label>
              );
            })}
          </div>
          {selected.length > 0 && (
            <div className="mt-1 border-t border-border pt-1">
              <button
                type="button"
                onClick={() => onChange([])}
                className="w-full rounded-sm px-2 py-1.5 text-left text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                Clear
              </button>
            </div>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export default function AttributesPage() {
  const [search, setSearch] = useState("");
  const [activeFilters, setActiveFilters] = useState<
    Partial<Record<FilterKey, string[]>>
  >({});
  const [selected, setSelected] = useState<Attribute | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const creators = useMemo(
    () => [...new Set(ATTRIBUTES.map((a) => a.createdBy))].sort(),
    []
  );
  // @undo const dataTypes: AttributeDataType[] = ["Text", "Number", "Boolean", "Date"];

  const filterOptions: Record<FilterKey, string[]> = {
    kind: ATTRIBUTE_KIND_ORDER,
    // dataType: dataTypes,
    createdBy: creators,
  };

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ATTRIBUTES.filter((a) => {
      if (q) {
        const hay = `${a.name} ${a.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      for (const [key, values] of Object.entries(activeFilters) as [
        FilterKey,
        string[] | undefined,
      ][]) {
        if (!values || values.length === 0) continue;
        if (key === "kind" && !values.includes(a.kind)) return false;
        // if (key === "dataType" && !values.includes(a.dataType)) return false;
        if (key === "createdBy" && !values.includes(a.createdBy)) return false;
      }
      return true;
    });
  }, [search, activeFilters]);

  /** Section headers instead of a Type cell on every row (matches live Standard / custom grouping). */
  const groupedRows = useMemo(() => {
    return ATTRIBUTE_KIND_ORDER.map((kind) => ({
      kind,
      items: rows.filter((a) => a.kind === kind),
    })).filter((g) => g.items.length > 0);
  }, [rows]);

  const colCount = 4;
  /** Matches thead row height (py-3 + text-xs + border) so type headers sit under it. */
  const stickyTypeTopClass = "top-10";

  const openDetail = (attr: Attribute) => {
    setSelected(attr);
    setSheetOpen(true);
  };

  const alwaysOnFilters = (Object.keys(FILTER_LABELS) as FilterKey[]);
  const hasActiveFilterValues = alwaysOnFilters.some(
    (key) => (activeFilters[key]?.length ?? 0) > 0
  );
  const clearAll = () => setActiveFilters({});

  return (
    <>
      <div className="px-12 pb-12 pt-10">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="flex w-72 items-center gap-2 rounded-md border border-input bg-background px-2.5 py-1.5">
            <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <Input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search attributes…"
              className="h-auto border-0 bg-transparent px-0 py-0 shadow-none focus-visible:ring-0"
            />
          </div>

          {alwaysOnFilters.map((key) => (
            <MultiFilterChip
              key={key}
              label={FILTER_LABELS[key]}
              options={filterOptions[key]}
              selected={activeFilters[key] ?? []}
              onChange={(next) =>
                setActiveFilters((prev) => ({ ...prev, [key]: next }))
              }
            />
          ))}

          {hasActiveFilterValues && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-auto px-0 py-0 text-sm text-muted-foreground hover:bg-transparent hover:text-foreground"
              onClick={clearAll}
            >
              Clear All
            </Button>
          )}

          <div className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
            <ListFilter className="size-3.5" aria-hidden />
            {rows.length} attributes
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-border bg-background">
          {/* Vertical scroll lives here so sticky thead / type rows can pin. */}
          <div className="max-h-[min(70vh,calc(100dvh-14rem))] overflow-auto">
            <table className="w-full min-w-[720px] border-collapse text-sm">
              <thead>
                <tr className="text-left text-xs font-medium text-listing-header-foreground">
                  {(
                    [
                      { key: "name", label: "Name", className: "px-4 py-3" },
                      {
                        key: "description",
                        label: "Description",
                        className: "px-4 py-3",
                      },
                      {
                        key: "createdBy",
                        label: "Created by",
                        className: "px-4 py-3",
                      },
                      {
                        key: "createdOn",
                        label: "Created on",
                        className: "px-4 py-3",
                      },
                      // @undo Actions column removed — name opens the detail sheet.
                      // { key: "actions", label: "Actions", className: "w-14 px-4 py-3", srOnly: true },
                    ] as const
                  ).map((col) => (
                    <th
                      key={col.key}
                      className={cn(
                        "sticky top-0 z-30 border-b border-border bg-listing-header",
                        col.className
                      )}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {groupedRows.map((group) => (
                  <Fragment key={group.kind}>
                    <tr>
                      <td
                        colSpan={colCount}
                        className={cn(
                          "sticky z-20 border-b border-border bg-muted px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground shadow-[0_1px_0_0_var(--border)]",
                          stickyTypeTopClass
                        )}
                      >
                        {group.kind}{" "}
                        <span className="font-normal tabular-nums">
                          ({group.items.length})
                        </span>
                      </td>
                    </tr>
                    {group.items.map((attr) => (
                      <tr
                        key={attr.id}
                        className="border-b border-border last:border-b-0 hover:bg-muted/40"
                      >
                        <td className="max-w-[220px] px-4 py-3 align-middle">
                          <button
                            type="button"
                            onClick={() => openDetail(attr)}
                            className="block max-w-full truncate text-left font-medium text-foreground underline-offset-2 hover:underline"
                          >
                            {attr.name}
                          </button>
                          {attr.displayName && (
                            <span className="block truncate text-xs text-muted-foreground">
                              {attr.displayName}
                            </span>
                          )}
                        </td>
                        {/* @undo Type badge removed — see section header above. */}
                        <td className="max-w-[280px] px-4 py-3 align-middle">
                          <span
                            className={cn(
                              "block truncate text-muted-foreground",
                              !attr.description && "italic"
                            )}
                            title={attr.description || undefined}
                          >
                            {attr.description || "–"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 align-middle text-foreground">
                          {attr.createdBy}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 align-middle text-foreground">
                          {formatDate(attr.createdOn)}
                        </td>
                        {/* @undo Actions column removed — name opens the detail sheet. */}
                      </tr>
                    ))}
                  </Fragment>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td
                      colSpan={colCount}
                      className="px-4 py-16 text-center text-sm text-muted-foreground"
                    >
                      No attributes match your search or filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <AttributeDetailSheet
        attribute={selected}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
      />
    </>
  );
}
