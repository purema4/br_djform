import { IFormRepository } from "@/lib/DJFormUseCase";
import { FormDataPayload } from "@/types/formdata";
import { Result } from "@/types/generics";
import { graphRequest, sharePointListPath } from "@/services/graphClient";

// Form field -> SharePoint column *display name* (as shown in the list / CSV export).
// Internal names are resolved at runtime, so renamed columns or names with spaces just work.
export const COLUMN_MAP: Record<keyof FormDataPayload, string> = {
  artistName: "Title", // shown as "Titre" in the French UI; Title is the built-in column
  eventName: "Event",
  firstName: "First name",
  lastName: "Last name(s)",
  dateOfBirth: "Date of birth",
  email: "Email",
  epkLink: "EPK link",
  fileImage: "fileImage",
  hospitality: "Hospitality",
  paymentEmail: "Payment email",
};

type Column = { name: string; displayName: string };

export class FormRepository implements IFormRepository {
  private static internalNames: Map<string, string> | null = null;

  static resetCache() {
    FormRepository.internalNames = null;
  }

  private async resolveColumns(): Promise<Map<string, string>> {
    if (FormRepository.internalNames) return FormRepository.internalNames;

    const { value } = await graphRequest<{ value: Column[] }>(`${sharePointListPath()}/columns?$select=name,displayName`);
    const map = new Map<string, string>();
    for (const c of value) {
      map.set(c.name, c.name); // allow internal names in COLUMN_MAP too
      if (!map.has(c.displayName)) map.set(c.displayName, c.name);
    }

    const missing = Object.values(COLUMN_MAP).filter((n) => !map.has(n));
    if (missing.length) throw new Error(`SharePoint list is missing columns: ${missing.join(", ")}`);

    FormRepository.internalNames = map;
    return map;
  }

  async toFields(payload: FormDataPayload): Promise<Record<string, string>> {
    const columns = await this.resolveColumns();
    const fields: Record<string, string> = {};
    for (const [key, displayName] of Object.entries(COLUMN_MAP) as [keyof FormDataPayload, string][]) {
      const value = payload[key];
      if (value === undefined || value === "") continue;
      fields[columns.get(displayName)!] = value instanceof Date ? value.toISOString() : String(value);
    }
    return fields;
  }

  async save(payload: FormDataPayload): Promise<Result<FormDataPayload>> {
    try {
      await graphRequest(`${sharePointListPath()}/items`, {
        method: "POST",
        body: { fields: await this.toFields(payload) },
      });

      return { success: true, data: payload };
    } catch (e) {
      console.error("SharePoint save failed:", e);
      return { success: false, error: e instanceof Error ? e.message : "Unable to submit form to SharePoint" };
    }
  }
}
