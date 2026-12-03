"use client";

import {
  ASSET_TYPES,
  formatStorage,
  type AssetResponse,
  type CoreField,
  type UpdateAssetRequest,
} from "@asset-lens/contracts";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, updateAsset } from "@/lib/api";
import { displayValue } from "@/lib/assetFilters";
import { columnLetter, toLabel } from "@/lib/labels";
import type { AssetRow } from "./ImportReview";
import { Notice } from "./Notice";

const FIELDS: CoreField[] = [
  "asset_type",
  "manufacturer",
  "model",
  "serial_number",
  "cpu",
  "ram",
  "storage",
  "screen_size",
];

export function AssetDrawer({ row, canEdit, onClose }: { row: AssetRow; canEdit: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [activeField, setActiveField] = useState<CoreField | null>(null);
  const { asset } = row;

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-label="Asset details"
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className="drawer m-0 ml-auto h-dvh max-h-none w-full max-w-xl overflow-y-auto border-l border-line bg-surface p-0 text-ink backdrop:bg-ink/25"
    >
      <div className="p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold">{asset.model ?? "No model"}</h2>
            <p className="mt-1 text-muted">
              {[toLabel(asset.assetType), asset.manufacturer].filter(Boolean).join(", ")}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
            className="grid size-11 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-ground hover:text-ink"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        {asset.warnings.length > 0 && (
          <div className="mt-5">
            <Notice tone="warn" title="Please check">
              <ul>
                {asset.warnings.map((warning) => (
                  <li key={warning.code}>{warning.message}</li>
                ))}
              </ul>
            </Notice>
          </div>
        )}
        {isEditing ? (
          <AssetForm asset={asset} onDone={() => setIsEditing(false)} />
        ) : (
          <>
            <SourceRow row={row} activeField={activeField} />
            <div className="mt-8 flex items-center justify-between">
              <h3 className="text-lg font-semibold">What the app read</h3>
              {canEdit && (
                <button type="button" className="button" onClick={() => setIsEditing(true)}>
                  Edit values
                </button>
              )}
            </div>
            <dl className="mt-3 divide-y divide-line border-y border-line">
              {FIELDS.map((field) => (
                <FieldRow key={field} asset={asset} field={field} onActivate={setActiveField} />
              ))}
            </dl>
            {Object.keys(asset.extraFields).length > 0 && (
              <>
                <h3 className="mt-8 text-lg font-semibold">Also in the file</h3>
                <dl className="mt-3 divide-y divide-line border-y border-line">
                  {Object.entries(asset.extraFields).map(([name, value]) => (
                    <div key={name} className="grid grid-cols-[9rem_1fr] gap-4 py-2.5">
                      <dt className="text-[15px] text-muted">{toLabel(name)}</dt>
                      <dd className="break-words">{value}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
          </>
        )}
      </div>
    </dialog>
  );
}

function confidenceLabel(confidence: number): { text: string; style: string } {
  if (confidence >= 0.8) return { text: "Sure", style: "bg-accent-soft text-accent-dark" };
  if (confidence >= 0.6) return { text: "Likely", style: "bg-ground text-muted" };
  return { text: "Check", style: "bg-warn-soft text-warn" };
}

function FieldRow({
  asset,
  field,
  onActivate,
}: {
  asset: AssetResponse;
  field: CoreField;
  onActivate: (field: CoreField | null) => void;
}) {
  const value = displayValue(asset, field);
  const evidence = asset.evidence.find((item) => item.fieldName === field);
  const confidence = evidence && confidenceLabel(evidence.confidence);
  return (
    <div
      className="grid grid-cols-[9rem_1fr_auto] items-start gap-4 py-2.5 transition-colors hover:bg-ground/60"
      onMouseEnter={() => onActivate(field)}
      onMouseLeave={() => onActivate(null)}
    >
      <dt className="text-[15px] text-muted">{toLabel(field)}</dt>
      <dd className="min-w-0">
        <p className={`break-words ${value === null ? "text-muted" : "font-medium"}`}>
          {value === null ? "Not in the file" : field === "asset_type" ? toLabel(value) : value}
        </p>
        {evidence && value !== null && <p className="text-sm text-muted">{evidence.reason}</p>}
      </dd>
      <dd>
        {confidence && value !== null && (
          <span
            className={`rounded-lg px-2.5 py-1 text-sm ${confidence.style}`}
            title={`${Math.round((evidence?.confidence ?? 0) * 100)}% confident`}
          >
            {confidence.text}
          </span>
        )}
      </dd>
    </div>
  );
}

/** Shows the original spreadsheet row and marks the cells the values came from. */
function SourceRow({ row, activeField }: { row: AssetRow; activeField: CoreField | null }) {
  const { asset, sheet } = row;
  const cells = sheet.rawCells[asset.sourceRowIndex] ?? [];
  const usedColumns = new Set(asset.evidence.map((item) => item.sourceColumnIndex));
  const activeColumn = asset.evidence.find((item) => item.fieldName === activeField)?.sourceColumnIndex ?? null;
  const rowNumber = sheet.firstRowIndex + asset.sourceRowIndex + 1;
  const place = sheet.isTransposed ? `column ${columnLetter(asset.sourceRowIndex)}` : `row ${rowNumber}`;
  return (
    <section className="mt-6">
      <h3 className="text-lg font-semibold">
        Original data{" "}
        <span className="font-normal text-muted">
          {sheet.name}, {place}
        </span>
      </h3>
      <div
        className="mt-3 overflow-x-auto rounded-xl border border-line"
        tabIndex={0}
        role="region"
        aria-label="Original row"
      >
        <table className="text-sm">
          <thead>
            <tr>
              {cells.map((_, columnIndex) => (
                <th
                  key={columnIndex}
                  scope="col"
                  className="border-b border-r border-line bg-ground px-3 py-1.5 text-left font-normal text-muted last:border-r-0"
                >
                  {sheet.columnMappings[columnIndex]?.headerText ?? columnLetter(columnIndex)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              {cells.map((cell, columnIndex) => (
                <td
                  key={columnIndex}
                  className={`${cell.length > 30 ? "min-w-72" : "min-w-24"} max-w-80 border-r border-line px-3 py-2.5 align-top font-mono transition-colors last:border-r-0 ${columnIndex === activeColumn ? "bg-accent text-white" : usedColumns.has(columnIndex) ? "bg-accent-soft" : ""}`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}

const textOrNull = (form: FormData, name: string) => String(form.get(name) ?? "").trim() || null;
const numberOrNull = (form: FormData, name: string) => {
  const text = textOrNull(form, name);
  return text === null ? null : Number(text);
};

function AssetForm({ asset, onDone }: { asset: AssetResponse; onDone: () => void }) {
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: (request: UpdateAssetRequest) => {
      if (!asset.id) throw new ApiError("This result is not saved, so it cannot be edited.", "unsaved");
      return updateAsset(asset.id, request);
    },
    onSuccess: (result) => {
      queryClient.setQueryData(["import", result.id], result);
      onDone();
    },
  });

  // Only changed values are sent, so untouched ones keep their link to the original cell.
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const current = {
      assetType: asset.assetType,
      manufacturer: asset.manufacturer,
      model: asset.model,
      serialNumber: asset.serialNumber,
      cpu: asset.cpu,
      ramGb: asset.ramGb,
      screenSizeInches: asset.screenSizeInches,
      storageText: formatStorage(asset.storage) || null,
    };
    const entered = {
      assetType: form.get("assetType"),
      manufacturer: textOrNull(form, "manufacturer"),
      model: textOrNull(form, "model"),
      serialNumber: textOrNull(form, "serialNumber"),
      cpu: textOrNull(form, "cpu"),
      ramGb: numberOrNull(form, "ramGb"),
      screenSizeInches: numberOrNull(form, "screenSizeInches"),
      storageText: textOrNull(form, "storageText"),
    };
    const changes = Object.entries(entered).filter(([name, value]) => value !== current[name as keyof typeof current]);
    if (changes.length === 0) onDone();
    else save.mutate(Object.fromEntries(changes) as UpdateAssetRequest);
  };

  return (
    <form onSubmit={handleSubmit} className="mt-6 grid gap-4">
      <label className="grid gap-1.5 text-[15px]">
        Asset type
        <select name="assetType" defaultValue={asset.assetType} className="field">
          {ASSET_TYPES.map((type) => (
            <option key={type} value={type}>
              {toLabel(type)}
            </option>
          ))}
        </select>
      </label>
      <TextField label="Manufacturer" name="manufacturer" value={asset.manufacturer} />
      <TextField label="Model" name="model" value={asset.model} />
      <TextField label="Serial number" name="serialNumber" value={asset.serialNumber} />
      <TextField label="CPU" name="cpu" value={asset.cpu} />
      <TextField label="RAM in GB" name="ramGb" value={asset.ramGb} step="0.01" />
      <TextField label="Storage, for example 2x 1TB SSD" name="storageText" value={formatStorage(asset.storage)} />
      <TextField label="Screen size in inches" name="screenSizeInches" value={asset.screenSizeInches} step="0.1" />
      {save.error && (
        <Notice tone="danger" title="Nothing was saved">
          {save.error instanceof ApiError && save.error.details.length > 0
            ? save.error.details.join(". ")
            : save.error.message}
        </Notice>
      )}
      <div className="mt-2 flex gap-3">
        <button type="submit" className="button button-primary" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save values"}
        </button>
        <button type="button" className="button" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function TextField({
  label,
  name,
  value,
  step,
}: {
  label: string;
  name: string;
  value: string | number | null;
  step?: string;
}) {
  return (
    <label className="grid gap-1.5 text-[15px]">
      {label}
      <input
        name={name}
        defaultValue={value ?? ""}
        className="field"
        maxLength={200}
        {...(step ? { type: "number", min: step, step } : {})}
      />
    </label>
  );
}
