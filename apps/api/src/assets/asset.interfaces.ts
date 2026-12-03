import type { CoreField } from "@asset-lens/contracts";

export interface EditedField {
  fieldName: CoreField;
  value: string | number | null;
}
