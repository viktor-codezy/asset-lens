"use client";

import { importToCsv, type AssetResponse, type ImportResponse, type SheetResponse } from "@asset-lens/contracts";
import Link from "next/link";
import { useMemo, useState } from "react";
import { countByFilter, matchesFilter, matchesSearch, type AssetFilter } from "@/lib/assetFilters";
import { countOf } from "@/lib/labels";
import { AssetDrawer } from "./AssetDrawer";
import { AssetTable } from "./AssetTable";
import { MappingEditor } from "./MappingEditor";
import { Notice } from "./Notice";

export interface AssetRow {
  key: string;
  asset: AssetResponse;
  sheet: SheetResponse;
}

const FILTERS: { filter: AssetFilter; label: string }[] = [
  { filter: "all", label: "All assets" },
  { filter: "computers", label: "Computers" },
  { filter: "not_computers", label: "Not computers" },
  { filter: "to_check", label: "To check" },
];

function download(fileName: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

export function ImportReview({ result }: { result: ImportResponse }) {
  const [filter, setFilter] = useState<AssetFilter>("all");
  const [search, setSearch] = useState("");
  const [sheetPosition, setSheetPosition] = useState<number | null>(null);
  const [openRowKey, setOpenRowKey] = useState<string | null>(null);
  const [isMappingOpen, setIsMappingOpen] = useState(false);

  const rows = useMemo<AssetRow[]>(
    () =>
      result.sheets.flatMap((sheet) =>
        sheet.assets.map((asset) => ({ key: `${sheet.position}-${asset.sourceRowIndex}`, asset, sheet })),
      ),
    [result],
  );
  const counts = useMemo(() => countByFilter(result), [result]);
  const visibleRows = useMemo(
    () =>
      rows.filter(
        (row) =>
          (sheetPosition === null || row.sheet.position === sheetPosition) &&
          matchesFilter(row.asset, filter) &&
          matchesSearch(row.asset, search),
      ),
    [rows, sheetPosition, filter, search],
  );
  const openRow = rows.find((row) => row.key === openRowKey);
  const skippedRows = result.sheets.flatMap((sheet) => sheet.skippedRows.map((row) => ({ ...row, sheet })));
  const baseName = result.fileName.replace(/\.[^.]+$/, "");
  const hasSheets = result.sheets.length > 1;

  return (
    <div className="py-8 sm:py-10">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center text-[15px] text-muted underline-offset-4 hover:text-ink hover:underline"
      >
        Back to upload
      </Link>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <h1 className="break-words text-3xl font-semibold">{result.fileName}</h1>
          <p className="mt-2 text-muted">
            {countOf(rows.length, "asset")} found in {countOf(result.sheets.length, "table")}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {result.id && result.sheets.length > 0 && (
            <button
              type="button"
              className="button"
              aria-expanded={isMappingOpen}
              onClick={() => setIsMappingOpen(!isMappingOpen)}
            >
              Fix columns
            </button>
          )}
          <button
            type="button"
            className="button"
            disabled={rows.length === 0}
            onClick={() => download(`${baseName}.json`, JSON.stringify(result, null, 2), "application/json")}
          >
            Download JSON
          </button>
          <button
            type="button"
            className="button button-primary"
            disabled={rows.length === 0}
            onClick={() => download(`${baseName}_clean.csv`, `\ufeff${importToCsv(result)}`, "text/csv")}
          >
            Download CSV
          </button>
        </div>
      </div>

      {!result.id && (
        <div className="mt-6">
          <Notice tone="warn" title="This result is not saved">
            The database is not available, so you cannot edit values or columns. You can still download the result.
          </Notice>
        </div>
      )}
      {isMappingOpen && <MappingEditor result={result} onClose={() => setIsMappingOpen(false)} />}

      {rows.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-line bg-surface px-6 py-14 text-center">
          <h2 className="text-xl font-semibold">No assets were found</h2>
          <p className="mx-auto mt-2 max-w-[52ch] text-muted">
            The app did not recognise any computer details. If the file does hold assets, tell the app what each column
            means.
          </p>
          {result.id && result.sheets.length > 0 && (
            <button type="button" className="button button-primary mt-6" onClick={() => setIsMappingOpen(true)}>
              Choose the columns
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4" role="group" aria-label="Filter assets">
            {FILTERS.map((item) => (
              <button
                key={item.filter}
                type="button"
                aria-pressed={filter === item.filter}
                onClick={() => setFilter(item.filter)}
                className={`rounded-2xl border bg-surface px-5 py-4 text-left transition-colors ${filter === item.filter ? "border-accent ring-1 ring-accent" : "border-line hover:border-muted"}`}
              >
                <span
                  className={`block text-3xl font-semibold tabular-nums ${item.filter === "to_check" && counts.to_check > 0 ? "text-warn" : ""}`}
                >
                  {counts[item.filter].toLocaleString("en")}
                </span>
                <span className="text-[15px] text-muted">{item.label}</span>
              </button>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search model, serial, person…"
              aria-label="Search assets"
              className="field sm:max-w-80"
            />
            {hasSheets && (
              <select
                value={sheetPosition ?? ""}
                onChange={(event) => setSheetPosition(event.target.value === "" ? null : Number(event.target.value))}
                aria-label="Sheet"
                className="field sm:max-w-64"
              >
                <option value="">All sheets</option>
                {result.sheets.map((sheet) => (
                  <option key={sheet.position} value={sheet.position}>
                    {sheet.name} ({sheet.assets.length})
                  </option>
                ))}
              </select>
            )}
            <p className="text-sm text-muted sm:ml-auto">
              <span className="doubtful">Dotted line</span> means please check this value
            </p>
          </div>
          <AssetTable rows={visibleRows} showSheet={hasSheets} openRowKey={openRowKey} onOpen={setOpenRowKey} />
        </>
      )}

      {skippedRows.length > 0 && (
        <details className="mt-6 rounded-2xl border border-line bg-surface px-5 py-3">
          <summary className="min-h-8 py-1 font-medium">{countOf(skippedRows.length, "row")} left out</summary>
          <ul className="divide-y divide-line pb-2 pt-2 text-[15px]">
            {skippedRows.slice(0, 200).map((row) => (
              <li key={`${row.sheet.position}-${row.rowIndex}`} className="grid gap-x-5 py-2 sm:grid-cols-[14rem_1fr]">
                <span className="text-muted">{row.reason}</span>
                <span className="break-words">
                  {row.text}{" "}
                  <span className="text-muted">
                    ({row.sheet.name}, {row.sheet.isTransposed ? "column" : "row"}{" "}
                    {row.sheet.firstRowIndex + row.rowIndex + 1})
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {openRow && (
        <AssetDrawer key={openRow.key} row={openRow} canEdit={result.id !== null} onClose={() => setOpenRowKey(null)} />
      )}
    </div>
  );
}
