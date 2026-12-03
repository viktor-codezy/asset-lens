"use client";

import type { CoreField } from "@asset-lens/contracts";
import { useState } from "react";
import { displayValue } from "@/lib/assetFilters";
import { toLabel } from "@/lib/labels";
import type { AssetRow } from "./ImportReview";

const COLUMNS: CoreField[] = [
  "asset_type",
  "manufacturer",
  "model",
  "serial_number",
  "cpu",
  "ram",
  "storage",
  "screen_size",
];
const PAGE_SIZE = 100;
const CHECK_BELOW = 0.6;

interface AssetTableProps {
  rows: AssetRow[];
  showSheet: boolean;
  openRowKey: string | null;
  onOpen: (rowKey: string) => void;
}

export function AssetTable({ rows, showSheet, openRowKey, onOpen }: AssetTableProps) {
  const [pageIndex, setPageIndex] = useState(0);
  const lastPage = Math.max(0, Math.ceil(rows.length / PAGE_SIZE) - 1);
  const currentPage = Math.min(pageIndex, lastPage);
  const pageRows = rows.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

  if (rows.length === 0)
    return (
      <p className="mt-5 rounded-2xl border border-line bg-surface px-6 py-12 text-center text-muted">
        Nothing matches. Try another filter or search.
      </p>
    );
  return (
    <>
      <div
        className="mt-5 overflow-x-auto rounded-2xl border border-line bg-surface"
        tabIndex={0}
        role="region"
        aria-label="Assets table"
      >
        <table className="w-full min-w-[1080px] border-collapse text-left text-[15px]">
          <thead className="text-sm text-muted">
            <tr className="border-b border-line">
              {COLUMNS.map((field) => (
                <th key={field} scope="col" className="px-4 py-3 font-medium first:pl-5">
                  {toLabel(
                    field === "screen_size"
                      ? "screen"
                      : field === "serial_number"
                        ? "serial"
                        : field === "asset_type"
                          ? "type"
                          : field,
                  )}
                </th>
              ))}
              {showSheet && (
                <th scope="col" className="px-4 py-3 font-medium">
                  Sheet
                </th>
              )}
              <th scope="col" className="px-4 py-3 pr-5 font-medium">
                Notes
              </th>
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row) => (
              <tr
                key={row.key}
                onClick={() => onOpen(row.key)}
                className={`cursor-pointer border-b border-line transition-colors last:border-0 ${row.key === openRowKey ? "bg-accent-soft" : "hover:bg-ground/70"}`}
              >
                {COLUMNS.map((field) => (
                  <AssetCell key={field} row={row} field={field} onOpen={onOpen} />
                ))}
                {showSheet && <td className="px-4 py-3 text-muted">{row.sheet.name}</td>}
                <td className="px-4 py-3 pr-5">
                  {row.asset.warnings.length > 0 && (
                    <span
                      className="inline-block max-w-64 rounded-lg bg-warn-soft px-2.5 py-1 text-sm text-warn"
                      title={row.asset.warnings.map((warning) => warning.message).join("\n")}
                    >
                      {row.asset.warnings[0]?.message}
                      {row.asset.warnings.length > 1 && ` +${row.asset.warnings.length - 1}`}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {lastPage > 0 && (
        <nav className="mt-4 flex items-center justify-end gap-3" aria-label="Pages">
          <p className="mr-2 text-sm text-muted">
            Page {currentPage + 1} of {lastPage + 1}
          </p>
          <button
            type="button"
            className="button"
            disabled={currentPage === 0}
            onClick={() => setPageIndex(currentPage - 1)}
          >
            Previous
          </button>
          <button
            type="button"
            className="button"
            disabled={currentPage === lastPage}
            onClick={() => setPageIndex(currentPage + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </>
  );
}

function AssetCell({ row, field, onOpen }: { row: AssetRow; field: CoreField; onOpen: (rowKey: string) => void }) {
  const value = displayValue(row.asset, field);
  const evidence = row.asset.evidence.find((item) => item.fieldName === field);
  const isDoubtful = evidence !== undefined && evidence.confidence < CHECK_BELOW;
  const style =
    field === "serial_number"
      ? "font-mono text-sm"
      : field === "ram" || field === "screen_size"
        ? "whitespace-nowrap tabular-nums"
        : "";

  if (field === "model") {
    return (
      <th scope="row" className="px-4 py-1 font-medium">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onOpen(row.key);
          }}
          className={`min-h-11 text-left underline-offset-4 hover:underline ${isDoubtful ? "doubtful" : ""}`}
        >
          {value ?? "No model"}
        </button>
      </th>
    );
  }
  return (
    <td className={`px-4 py-3 first:pl-5 ${style}`}>
      {value === null ? (
        <span className="text-line" aria-label="Empty">
          –
        </span>
      ) : (
        <span className={isDoubtful ? "doubtful" : ""} title={evidence?.reason}>
          {field === "asset_type" ? toLabel(value) : value}
        </span>
      )}
    </td>
  );
}
