// Company accounts: the subcontractor ↔ own operative profile switch, principal contractor staff seats, roaming QC and
// H&S inspectors, and site visitors. Pure rules and reference lists, shared by web and the future app.

// ---------- Principal contractor staff titles ----------

/** Which dashboard a staff member lands on. Several job titles share one view. */
export type StaffView =
  | "director" // every site the company runs
  | "project" // one or more whole projects, programme and people
  | "site" // the whole site: headcount, trade gaps, timesheet approvals
  | "package" // only the subcontractors in one trade package
  | "engineer" // setting out, permits, the diary
  | "foreman" // their gang, sign-ins and the daily briefing (mobile first)
  | "logistics" // deliveries, gate bookings, live headcount and the fire roll call
  | "commercial" // labour on site per subcontractor, for valuations and cost
  | "design" // technical queries and drawings issued to site
  | "inspector" // inspection mode: checklists, snags, ticket spot-checks, toolbox talks
  | "office"; // site admin, documents, community and social value

export type PackageId = "groundworks" | "frame" | "envelope" | "interiors" | "mep" | "externals";

export interface StaffRole {
  id: string;
  title: string;
  group: string;
  view: StaffView;
  /** One line on what the job is, shown when picking a title. */
  does: string;
  /** For package managers: the package they look after. */
  pkg?: PackageId;
}

/**
 * Job titles that work directly for a UK principal (main) contractor, grouped as most tier 1 and tier 2
 * contractors organise them. Checked against Designing Buildings Wiki's site personnel list, HSE's CDM 2015
 * principal contractor duties and live UK job adverts (package manager, logistics manager, MEP manager).
 */
export const STAFF_ROLE_GROUPS: { group: string; roles: Omit<StaffRole, "group">[] }[] = [
  { group: "Leadership", roles: [
    { id: "project-director", title: "Project director", view: "director", does: "Accountable for one or more large projects from start to handover" },
    { id: "operations-director", title: "Operations director", view: "director", does: "Runs every project in a region or division" },
    { id: "contracts-manager", title: "Contracts manager", view: "director", does: "Office based, looks after several sites and their site managers" },
    { id: "project-manager", title: "Project manager", view: "project", does: "Runs the project day to day: programme, cost, client and design team" },
    { id: "construction-manager", title: "Construction manager", view: "project", does: "Leads the site management team on a large project" },
  ] },
  { group: "Site management", roles: [
    { id: "senior-site-manager", title: "Senior site manager", view: "site", does: "Runs a large site or several site managers" },
    { id: "site-manager", title: "Site manager", view: "site", does: "In charge of the site, its safety and its people every day" },
    { id: "assistant-site-manager", title: "Assistant site manager", view: "site", does: "Supports the site manager and covers when they are away" },
    { id: "section-manager", title: "Section manager", view: "site", does: "Runs one section of a civils or infrastructure job" },
    { id: "site-supervisor", title: "Site supervisor", view: "foreman", does: "Supervises work areas and the trades in them" },
  ] },
  { group: "Package managers", roles: [
    { id: "pm-groundworks", title: "Package manager, groundworks and substructure", view: "package", pkg: "groundworks", does: "Groundworks, drainage, piling and concrete subcontractors" },
    { id: "pm-frame", title: "Package manager, frame", view: "package", pkg: "frame", does: "Steel, concrete or timber frame subcontractors" },
    { id: "pm-envelope", title: "Package manager, envelope and exteriors", view: "package", pkg: "envelope", does: "Brickwork, cladding, roofing, windows and scaffolding" },
    { id: "pm-interiors", title: "Package manager, interiors and fit-out", view: "package", pkg: "interiors", does: "Drylining, ceilings, joinery, decorating, flooring and fire stopping" },
    { id: "pm-mep", title: "MEP package manager (building services)", view: "package", pkg: "mep", does: "Mechanical, electrical, plumbing, fire alarm and lifts" },
    { id: "pm-externals", title: "Package manager, externals and landscaping", view: "package", pkg: "externals", does: "Roads, paving, fencing and landscaping around the building" },
  ] },
  { group: "Engineering and technical", roles: [
    { id: "site-engineer", title: "Site engineer", view: "engineer", does: "Setting out, levels and checking work against drawings" },
    { id: "setting-out-engineer", title: "Setting out engineer", view: "engineer", does: "Sets out gridlines, levels and positions for the trades" },
    { id: "design-manager", title: "Design manager", view: "design", does: "Manages the design team and the drawings issued to site" },
    { id: "technical-manager", title: "Technical manager", view: "design", does: "Answers technical queries and checks products and details" },
    { id: "temporary-works-coordinator", title: "Temporary works coordinator", view: "inspector", does: "Checks and permits scaffolds, props and excavations (BS 5975)" },
  ] },
  { group: "Foremen", roles: [
    { id: "general-foreman", title: "General foreman", view: "foreman", does: "Runs the site's labour and day-to-day work on the ground" },
    { id: "trade-foreman", title: "Trade foreman", view: "foreman", does: "Leads a gang of one trade employed directly" },
    { id: "ganger", title: "Ganger", view: "foreman", does: "Leads a civils or groundworks gang" },
  ] },
  { group: "Logistics", roles: [
    { id: "logistics-manager", title: "Logistics manager", view: "logistics", does: "Deliveries, gate bookings, hoists, cranes and site access" },
    { id: "logistics-supervisor", title: "Logistics supervisor", view: "logistics", does: "Runs the gate, loading bays and traffic marshals on shift" },
  ] },
  { group: "Commercial and planning", roles: [
    { id: "commercial-manager", title: "Commercial manager", view: "commercial", does: "Owns the project's money: valuations, variations and final account" },
    { id: "quantity-surveyor", title: "Quantity surveyor", view: "commercial", does: "Values subcontractor work and manages their payments" },
    { id: "assistant-qs", title: "Assistant quantity surveyor", view: "commercial", does: "Supports the QS with measures and valuations" },
    { id: "buyer", title: "Buyer", view: "commercial", does: "Buys materials and places subcontract orders" },
    { id: "planner", title: "Planner", view: "project", does: "Writes and tracks the programme" },
  ] },
  { group: "Safety, quality and environment", roles: [
    { id: "hs-manager", title: "Health and safety manager", view: "inspector", does: "Leads safety across the company's sites and audits them" },
    { id: "hs-advisor", title: "Health and safety advisor", view: "inspector", does: "Inspects sites, checks RAMS and gives toolbox talks" },
    { id: "quality-manager", title: "Quality manager", view: "inspector", does: "Sets the quality plan and audits work across sites" },
    { id: "qc-inspector", title: "QA/QC inspector", view: "inspector", does: "Inspects finished work, records snags and signs it off" },
    { id: "environmental-manager", title: "Environmental and sustainability manager", view: "inspector", does: "Waste, noise, dust and carbon across the sites" },
  ] },
  { group: "Site office and community", roles: [
    { id: "site-administrator", title: "Site administrator", view: "office", does: "Runs the site office, inductions and records" },
    { id: "document-controller", title: "Document controller", view: "office", does: "Issues drawings and keeps documents up to date" },
    { id: "community-liaison", title: "Community liaison and social value manager", view: "office", does: "Neighbours, local hiring, apprentices and social value reports" },
  ] },
];

export const STAFF_ROLES: StaffRole[] = STAFF_ROLE_GROUPS.flatMap((g) => g.roles.map((r) => ({ ...r, group: g.group })));

export function staffRole(id: string): StaffRole | undefined {
  return STAFF_ROLES.find((r) => r.id === id);
}

export type StaffTool =
  | "all-sites" | "headcount" | "trade-gaps" | "timesheets" | "package" | "gang" | "briefing" | "deliveries"
  | "roll-call" | "diary" | "inspections" | "spot-check" | "toolbox" | "labour-report" | "visitors";

export const STAFF_TOOL_LABELS: Record<StaffTool, string> = {
  "all-sites": "Every site at a glance",
  headcount: "Live headcount",
  "trade-gaps": "Trades short today and tomorrow",
  timesheets: "Approve timesheets",
  package: "Your package's subcontractors",
  gang: "Your gang and sign-ins",
  briefing: "Daily briefing",
  deliveries: "Deliveries and gate bookings",
  "roll-call": "Fire roll call",
  diary: "Site diary",
  inspections: "Inspections and snags",
  "spot-check": "Ticket spot-checks",
  toolbox: "Toolbox talks",
  "labour-report": "Labour per subcontractor",
  visitors: "Visitors on site",
};

/** What each view shows, most used first. Everyone adds to the site diary. */
export const STAFF_VIEWS: Record<StaffView, { label: string; tools: StaffTool[] }> = {
  director: { label: "Director view", tools: ["all-sites", "trade-gaps", "inspections", "labour-report", "diary"] },
  project: { label: "Project view", tools: ["all-sites", "trade-gaps", "headcount", "inspections", "diary"] },
  site: { label: "Site manager view", tools: ["headcount", "trade-gaps", "timesheets", "inspections", "roll-call", "visitors", "diary"] },
  package: { label: "Package view", tools: ["package", "trade-gaps", "inspections", "diary"] },
  engineer: { label: "Engineer view", tools: ["headcount", "inspections", "diary"] },
  foreman: { label: "Foreman view", tools: ["gang", "briefing", "diary"] },
  logistics: { label: "Logistics view", tools: ["deliveries", "headcount", "roll-call", "visitors", "diary"] },
  commercial: { label: "Commercial view", tools: ["labour-report", "trade-gaps", "diary"] },
  design: { label: "Design view", tools: ["inspections", "diary"] },
  inspector: { label: "Inspection mode", tools: ["inspections", "spot-check", "toolbox", "headcount", "diary"] },
  office: { label: "Site office view", tools: ["headcount", "visitors", "labour-report", "diary"] },
};

/** Trades that belong to each package, so a package manager only sees their own subcontractors. */
export const PACKAGE_TRADES: Record<PackageId, { label: string; trades: string[] }> = {
  groundworks: { label: "Groundworks and substructure", trades: ["Groundworker", "Pipe layer", "Drainage engineer", "Piling operative", "Concrete finisher", "Concrete pump operator", "Steel fixer", "Formworker / Shuttering carpenter", "Demolition operative", "Plant operator", "Excavator operator", "Dumper driver"] },
  frame: { label: "Frame", trades: ["Steel erector", "Welder / Fabricator", "Steel fixer", "Formworker / Shuttering carpenter", "Timber frame erector", "Crane operator", "Slinger / Signaller"] },
  envelope: { label: "Envelope and exteriors", trades: ["Bricklayer", "Blocklayer", "Stonemason", "Hod carrier", "Scaffolder", "Cladder", "Rainscreen installer", "Curtain wall installer", "Roofer", "Flat roofer", "Slater and tiler", "Window fitter", "Glazier", "Render / Facade plasterer", "External wall insulation installer"] },
  interiors: { label: "Interiors and fit-out", trades: ["Dryliner", "Plasterer", "Ceiling fixer", "Partition installer", "Taper and jointer", "Carpenter", "First fix carpenter", "Second fix carpenter", "Joiner", "Painter and decorator", "Wall and floor tiler", "Floor layer", "Screeder", "Kitchen fitter", "Door installer", "Fire stopping installer", "Fire door installer"] },
  mep: { label: "Mechanical, electrical and plumbing", trades: ["Electrician", "Electrical improver", "Electrical mate", "Cable puller", "Fire alarm engineer", "Data / Comms installer", "Plumber", "Pipe fitter", "Heating engineer", "HVAC engineer", "Ductwork installer", "Sprinkler fitter", "Lift engineer", "Commissioning engineer"] },
  externals: { label: "Externals and landscaping", trades: ["Landscaper", "Fencer", "Kerb layer", "Tarmac / Asphalt layer", "Road marking operative", "Groundskeeper"] },
};

/** The people on a package manager's dashboard: only trades in their package. Other views see everyone. */
export function inPackage<T extends { trade: string }>(roleId: string, people: T[]): T[] {
  const role = staffRole(roleId);
  if (!role?.pkg) return people;
  const trades = new Set(PACKAGE_TRADES[role.pkg].trades);
  return people.filter((p) => trades.has(p.trade));
}

// ---------- Invites and seats ----------

const FREE_MAIL = new Set([
  "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "hotmail.co.uk", "live.com", "live.co.uk", "msn.com",
  "yahoo.com", "yahoo.co.uk", "icloud.com", "me.com", "aol.com", "btinternet.com", "sky.com", "virginmedia.com",
  "talktalk.net", "protonmail.com", "proton.me", "gmx.com", "mail.com", "zoho.com",
]);

export function emailDomain(email: string): string {
  return email.trim().toLowerCase().split("@")[1] ?? "";
}

/**
 * Staff are invited by work email so their seat leaves with them when they leave the company.
 * Personal mailboxes are refused; when the company's domain is known, the email must be on it.
 */
export function checkWorkEmail(email: string, companyDomain = ""): { ok: boolean; reason: string } {
  const e = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return { ok: false, reason: "Enter a full email address." };
  const d = emailDomain(e);
  if (FREE_MAIL.has(d)) return { ok: false, reason: "Use their work email, not a personal one, so the seat stays with the company." };
  if (companyDomain && d !== companyDomain.toLowerCase() && !d.endsWith("." + companyDomain.toLowerCase()))
    return { ok: false, reason: `Staff emails must be on @${companyDomain}. Add visiting inspectors as visitors instead.` };
  return { ok: true, reason: "" };
}

/** Staff seats are included with the Principal contractor plan. Free accounts can try it with a few seats. */
export const FREE_STAFF_SEATS = 3;

export function seatsLeft(used: number, paid: boolean): number {
  return paid ? Infinity : Math.max(0, FREE_STAFF_SEATS - used);
}

// ---------- Companies House director check (operative ↔ subcontractor switch) ----------

/**
 * Normalises a Companies House company number: 8 characters, either 8 digits (leading zeros may be left off)
 * or a two-letter prefix and 6 digits, such as SC for Scotland, NI for Northern Ireland or OC for an LLP.
 * Returns "" when it cannot be a company number.
 */
export function normaliseCompanyNumber(input: string): string {
  const n = input.replace(/\s+/g, "").toUpperCase();
  if (/^\d{1,8}$/.test(n)) return n.padStart(8, "0");
  if (/^(SC|NI|OC|SO|NC|LP|SL|NL|R0|IP|SP|RC|SR|ZC|FC|SF|NF|GE|GS|GN|IC|SI|NP|NO|NV|NR|CE|CS|PC|RS|SA|SE|SG|SZ|NZ)\d{6}$/.test(n)) return n;
  return "";
}

export interface CompanyOfficer { name: string; role: string; resignedOn?: string }

/** Loose name match: same surname and same first name or initial, ignoring case, titles and middle names. */
export function sameName(a: string, b: string): boolean {
  const clean = (s: string) => s.toLowerCase().replace(/[,.]/g, " ").replace(/\b(mr|mrs|ms|miss|dr)\b/g, " ").split(/\s+/).filter(Boolean);
  const x = clean(a);
  const y = clean(b);
  if (x.length < 2 || y.length < 2) return false;
  // Companies House lists officers as "SURNAME, First Middle"; profiles are "First Surname".
  const forms = (p: string[]) => [{ first: p[0], last: p[p.length - 1] }, { first: p[1], last: p[0] }];
  return forms(x).some((f) => forms(y).some((g) => f.last === g.last && (f.first === g.first || f.first[0] === g.first || g.first[0] === f.first)));
}

/** True when the person is a current director (or LLP member) of the company, from its officer list. */
export function isDirector(fullName: string, officers: CompanyOfficer[]): boolean {
  return officers.some((o) => !o.resignedOn && /director|llp-member|llp-designated-member/i.test(o.role) && sameName(fullName, o.name));
}

/** The two sides of a subcontractor account: their company and their own operative profile. */
export type Hat = "operative" | "subcontractor";

// ---------- Inspections, snags and toolbox talks ----------

export type IssueState = "open" | "fixed" | "closed";

export interface IssueLike { state: IssueState; due: string; severity: "low" | "medium" | "high"; company: string }

/** Counts for an inspector's or site manager's dashboard. Overdue means still open after its due date. */
export function issueSummary(issues: IssueLike[], today: string): { open: number; overdue: number; awaitingCheck: number; closed: number; high: number; byCompany: { company: string; open: number }[] } {
  const open = issues.filter((i) => i.state === "open");
  const byCompany = new Map<string, number>();
  for (const i of open) byCompany.set(i.company, (byCompany.get(i.company) ?? 0) + 1);
  return {
    open: open.length,
    overdue: open.filter((i) => i.due && i.due < today).length,
    awaitingCheck: issues.filter((i) => i.state === "fixed").length,
    closed: issues.filter((i) => i.state === "closed").length,
    high: open.filter((i) => i.severity === "high").length,
    byCompany: [...byCompany].map(([company, n]) => ({ company, open: n })).sort((a, b) => b.open - a.open || a.company.localeCompare(b.company)),
  };
}

/** Plain-English shortfall alerts, such as "3 dryliners short tomorrow", from a trade cover list. */
export function shortfallAlerts(cover: { trade: string; short: number }[], when = "today"): string[] {
  return cover.filter((c) => c.short > 0).map((c) => `${c.short} ${c.short === 1 ? c.trade.toLowerCase() : pluralTrade(c.trade)} short ${when}`);
}

function pluralTrade(trade: string): string {
  const t = trade.toLowerCase();
  if (t.includes(" / ")) return t.split(" / ").map(pluralTrade).join(" / ");
  if (/ and /.test(t)) return t.replace(/(\S+)$/, (w) => pluralTrade(w));
  if (/(man)$/.test(t)) return t.replace(/man$/, "men");
  if (/(s|sh|ch|x)$/.test(t)) return t + "es";
  if (/[^aeiou]y$/.test(t)) return t.slice(0, -1) + "ies";
  return t + "s";
}

/** A visitor's access: still valid on a given day, for a given site. */
export function visitorAllowed(v: { siteIds: string[]; until: string }, siteId: string, today: string): boolean {
  return v.siteIds.includes(siteId) && (!v.until || v.until >= today);
}
