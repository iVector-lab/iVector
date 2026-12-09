import { memberRoles } from "../data/member-roles";

export type Facet = "category" | "year" | "role" | "member";
export type FilterRecord = { id: string; category?: string; year?: number; role?: string; memberIds?: readonly string[] };
export type Selection = Partial<Record<Facet, string>>;

export function facetOptions(records: readonly FilterRecord[], facet: Facet): string[] {
  if (facet === "member") return [...new Set(records.flatMap(record => record.memberIds ?? []))];
  const values = [...new Set(records.flatMap(record => record[facet] === undefined ? [] : [String(record[facet])]))];
  if (facet === "role") {
    return [...memberRoles.filter(role => values.includes(role)),
      ...values.filter(role => !memberRoles.some(memberRole => memberRole === role)).sort((a, b) => a.localeCompare(b))];
  }
  return facet === "year" ? values.sort((a, b) => Number(b) - Number(a)) : values.sort((a, b) => a.localeCompare(b));
}

export function matchesFilters(record: FilterRecord, selection: Selection): boolean {
  return (Object.entries(selection) as [Facet, string][]).every(([facet, value]) => !value ||
    (facet === "member" ? record.memberIds?.includes(value) : String(record[facet] ?? "") === value));
}
