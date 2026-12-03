"use client";

import {
  CORE_FIELDS,
  EXTRA_FIELDS,
  type ImportResponse,
  type SheetResponse,
  type TargetField,
} from "@asset-lens/contracts";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { updateMapping } from "@/lib/api";
import { columnLetter, toLabel } from "@/lib/labels";
import { Notice } from "./Notice";

const SPECIAL_FIELDS: TargetField[] = ["combined", "other", "ignored"];
const SAMPLE_COUNT = 3;

function sampleValues(sheet: SheetResponse, columnIndex: number): string[] {
  const samples: string[] = [];
  for (const row of sheet.rawCells.slice((sheet.headerRowIndex ?? -1) + 1)) {
    const value = row[columnIndex];
    if (value) samples.push(value);
    if (samples.length === SAMPLE_COUNT) break;
  }
  return samples;
}

export function MappingEditor({ result, onClose }: { result: ImportResponse; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [sheetPosition, setSheetPosition] = useState(result.sheets[0]?.position ?? 0);
  const [choices, setChoices] = useState<Record<number, TargetField>>({});
  const [remember, setRemember] = useState(true);
  const sheet = result.sheets.find((candidate) => candidate.position === sheetPosition);
  const hasEdits =
    sheet?.assets.some((asset) => asset.evidence.some((item) => item.reason === "Edited by you")) ?? false;

  const save = useMutation({
    mutationFn: () => {
      if (!result.id || !sheet?.id) throw new Error("This result is not saved, so its columns cannot be changed.");
      const columns = Object.entries(choices).map(([columnIndex, targetField]) => ({
        columnIndex: Number(columnIndex),
        targetField,
      }));
      return updateMapping(result.id, { sheetId: sheet.id, columns, remember });
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(["import", updated.id], updated);
      onClose();
    },
  });

  if (!sheet) return null;
  return (
    <section className="mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-7" aria-labelledby="mapping-title">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="mapping-title" className="text-xl font-semibold">
            What does each column mean?
          </h2>
          <p className="mt-1 text-muted">Change any wrong guess. The app then reads the sheet again.</p>
        </div>
        {result.sheets.length > 1 && (
          <select
            value={sheetPosition}
            onChange={(event) => {
              setSheetPosition(Number(event.target.value));
              setChoices({});
            }}
            aria-label="Sheet to fix"
            className="field sm:max-w-64"
          >
            {result.sheets.map((candidate) => (
              <option key={candidate.position} value={candidate.position}>
                {candidate.name}
              </option>
            ))}
          </select>
        )}
      </div>
      <ul className="mt-5 divide-y divide-line border-y border-line">
        {sheet.columnMappings.map((mapping) => {
          const name = mapping.headerText ?? `Column ${columnLetter(mapping.columnIndex)}`;
          const choice = choices[mapping.columnIndex] ?? mapping.targetField;
          return (
            <li
              key={mapping.columnIndex}
              className="grid items-center gap-x-6 gap-y-2 py-3 md:grid-cols-[14rem_minmax(0,1fr)_18rem]"
            >
              <div>
                <p className="break-words font-medium">{name}</p>
                <p className={`text-sm ${mapping.confidence < 0.6 ? "text-warn" : "text-muted"}`}>
                  {mapping.source === "user"
                    ? "Chosen by you"
                    : mapping.source === "learned"
                      ? "Remembered from before"
                      : `${Math.round(mapping.confidence * 100)}% sure`}
                </p>
              </div>
              <p className="truncate font-mono text-sm text-muted">
                {sampleValues(sheet, mapping.columnIndex).join("  ·  ") || "Empty column"}
              </p>
              <select
                value={choice}
                aria-label={`Meaning of ${name}`}
                className={`field ${choice !== mapping.targetField ? "border-accent" : ""}`}
                onChange={(event) =>
                  setChoices({ ...choices, [mapping.columnIndex]: event.target.value as TargetField })
                }
              >
                <optgroup label="Main details">
                  {CORE_FIELDS.map((field) => (
                    <option key={field} value={field}>
                      {toLabel(field)}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Extra details">
                  {EXTRA_FIELDS.map((field) => (
                    <option key={field} value={field}>
                      {toLabel(field)}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Other">
                  {SPECIAL_FIELDS.map((field) => (
                    <option key={field} value={field}>
                      {toLabel(field)}
                    </option>
                  ))}
                </optgroup>
              </select>
            </li>
          );
        })}
      </ul>
      <div className="mt-5 grid gap-4">
        {hasEdits && (
          <Notice tone="warn" title="Your edits in this sheet will be replaced">
            Reading the sheet again starts from the original cells.
          </Notice>
        )}
        {save.error && (
          <Notice tone="danger" title="The columns were not changed">
            {save.error.message}
          </Notice>
        )}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <label className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
              className="size-5 accent-accent"
            />
            Remember for future files
          </label>
          <div className="flex gap-3">
            <button type="button" className="button" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="button button-primary"
              disabled={Object.keys(choices).length === 0 || save.isPending}
              onClick={() => save.mutate()}
            >
              {save.isPending ? "Reading again…" : "Read again"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
