// Companies House look-up: subcontractors verify their company and that they are a current director.
// Real build: a server route calls the Companies House Public Data API (GET /company/{number} and
// /company/{number}/officers) with the API key held on the server, then runs isDirector() on the officer list.
// Demo: the reply is simulated so the flow can be tried without a key. Numbers starting 9 come back with
// someone else as director, to show the "not a director" path.
import { normaliseCompanyNumber, isDirector, type CompanyOfficer } from "@intrades/shared";

export interface CompanyRecord { number: string; name: string; status: "active" | "dissolved"; address: string; incorporated: string; officers: CompanyOfficer[] }

export async function lookupCompany(input: string, fullName: string): Promise<CompanyRecord | null> {
  const number = normaliseCompanyNumber(input);
  if (!number || /^0+$/.test(number)) return null;
  await new Promise((r) => setTimeout(r, 600));
  const parts = fullName.trim().split(/\s+/);
  const surname = (parts[parts.length - 1] || "Smith").replace(/[^A-Za-z'-]/g, "") || "Smith";
  const officerName = `${surname.toUpperCase()}, ${parts.slice(0, -1).join(" ") || "Alex"}`;
  const other = number.startsWith("9");
  return {
    number,
    name: `${surname.toUpperCase()} ${["INTERIORS", "BUILD", "CONTRACTS", "DRYLINING"][Number(number.slice(-1)) % 4]} LTD`,
    status: "active",
    address: "Unit 4, Riverside Works, London E14 9TS (demo)",
    incorporated: "2019-03-11",
    officers: other
      ? [{ name: "PATEL, Ravi", role: "director" }, { name: `${surname.toUpperCase()}, Sam`, role: "secretary" }]
      : [{ name: officerName, role: "director" }, { name: "SHARMA, Priya", role: "secretary" }],
  };
}

export function directorCheck(record: CompanyRecord, fullName: string): boolean {
  return record.status === "active" && isDirector(fullName, record.officers);
}
