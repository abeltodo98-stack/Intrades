import type { Site } from "./types.ts";

/** Every construction trade on Intrades, grouped so long lists stay easy to scan. */
export const TRADE_GROUPS: { group: string; trades: string[] }[] = [
  { group: "General and labour", trades: ["General labourer", "Skilled labourer", "Hod carrier", "Gateman / Banksman", "Traffic marshal", "Site cleaner", "Builders' cleaner", "Waste and recycling operative", "Hoarding and fencing installer", "Handyperson"] },
  { group: "Groundworks and civils", trades: ["Groundworker", "Pipe layer", "Drainage engineer", "Kerb layer", "Concrete finisher", "Concrete pump operator", "Steel fixer", "Formworker / Shuttering carpenter", "Piling operative", "Demolition operative", "Asbestos removal operative"] },
  { group: "Roads and highways", trades: ["Road worker", "Tarmac / Asphalt layer", "Road marking operative", "Street works operative", "Traffic management operative", "Highway maintenance operative", "Utility jointer", "Line installer"] },
  { group: "Plant and lifting", trades: ["Plant operator", "Excavator operator", "Dumper driver", "Telehandler operator", "Roller operator", "Crane operator", "Slinger / Signaller", "Crane supervisor", "Hoist operator", "MEWP / Cherry picker operator", "Forklift driver", "HGV driver"] },
  { group: "Structure and envelope", trades: ["Bricklayer", "Stonemason", "Blocklayer", "Scaffolder", "Steel erector", "Welder / Fabricator", "Cladder", "Curtain wall installer", "Rainscreen installer", "Roofer", "Flat roofer", "Slater and tiler", "Lead worker", "Sheeter", "Glazier", "Window fitter", "Render / Facade plasterer", "Insulation installer", "External wall insulation installer"] },
  { group: "Carpentry and joinery", trades: ["Carpenter", "First fix carpenter", "Second fix carpenter", "Joiner", "Timber frame erector", "Shopfitter", "Kitchen fitter", "Door installer"] },
  { group: "Interiors and finishing", trades: ["Dryliner", "Plasterer", "Ceiling fixer", "Partition installer", "Taper and jointer", "Painter and decorator", "Wall and floor tiler", "Floor layer", "Screeder", "Resin floor installer", "Carpet fitter", "Shower and wetroom fitter", "Mastic / Sealant applicator"] },
  { group: "Mechanical and electrical", trades: ["Electrician", "Electrical improver", "Electrical mate", "Cable puller", "Fire alarm engineer", "Data / Comms installer", "Security systems installer", "Lift engineer", "Plumber", "Plumber's mate", "Pipe fitter", "Heating engineer", "Gas engineer", "HVAC engineer", "Ductwork installer", "Refrigeration engineer", "Sprinkler fitter", "Solar PV installer", "Heat pump installer", "EV charger installer", "Commissioning engineer"] },
  { group: "Fire safety and specialist", trades: ["Fire stopping installer", "Fire door installer", "Passive fire protection operative", "Intumescent painter", "Damp proofer", "Waterproofing specialist", "Rope access technician", "Diamond driller", "Sandblaster", "Landscaper", "Fencer", "Groundskeeper"] },
  { group: "Supervision and management", trades: ["Foreman", "Supervisor", "Site manager", "Assistant site manager", "Project manager", "Site engineer", "Setting out engineer", "Quantity surveyor", "First aider", "Logistics manager", "Storeperson"] },
  { group: "Quality and safety", trades: ["QC inspector", "Quality manager", "Health and safety advisor", "Health and safety manager", "Clerk of works", "Temporary works coordinator", "Fire safety inspector"] },
];

export const ALL_TRADES: string[] = TRADE_GROUPS.flatMap((g) => g.trades);

/** Job-type tags read from a site's name and description. */
export const JOB_TAGS: { tag: string; pattern: RegExp }[] = [
  { tag: "New build", pattern: /new build|new[- ]?(school|hospital|homes|houses|building|block|centre|facility)|construction of|erect(ion)?|design and build|extension/i },
  { tag: "Refurbishment", pattern: /refurb|renovat|modernis|upgrade|improvement|repair|replacement|remodel|conversion|fit[- ]?out|adaptation/i },
  { tag: "Fire safety", pattern: /fire|sprinkler|compartment|cladding remediation|fire door|alarm/i },
  { tag: "Roofing", pattern: /roof/i },
  { tag: "Cladding and facades", pattern: /cladding|facade|façade|rainscreen|curtain wall|external wall/i },
  { tag: "Windows and doors", pattern: /window|glazing|door/i },
  { tag: "Housing", pattern: /housing|homes|dwelling|flats|residential|tenan|estate/i },
  { tag: "Schools and education", pattern: /school|academy|college|university|nursery|education|classroom/i },
  { tag: "Healthcare", pattern: /hospital|nhs|health|clinic|surgery|care home|ward|maternity/i },
  { tag: "Highways", pattern: /highway|road|carriageway|junction|footway|footpath|resurfac|bridge|cycle|traffic/i },
  { tag: "Drainage and flood", pattern: /drain|sewer|flood|culvert|water main|tidal|river/i },
  { tag: "Energy and decarbonisation", pattern: /solar|pv\b|heat pump|decarbon|retrofit|insulation|ev charg|low carbon|led lighting/i },
  { tag: "Demolition", pattern: /demoli|strip[- ]?out|asbestos/i },
  { tag: "Heritage", pattern: /heritage|listed|historic|castle|church|cathedral|museum/i },
  { tag: "Landscaping and parks", pattern: /landscap|park|playground|forest|green space|public realm/i },
];

// Trades most sites of a type use, plus trades triggered by words in the notice.
const BY_CATEGORY: Record<Site["category"], string[]> = {
  building: ["General labourer", "Groundworker", "Bricklayer", "Scaffolder", "Carpenter", "Dryliner", "Plasterer", "Electrician", "Plumber", "Roofer", "Painter and decorator", "Crane operator", "Slinger / Signaller", "Steel fixer", "Site cleaner", "Builders' cleaner", "Gateman / Banksman", "Site manager"],
  roads: ["Road worker", "Groundworker", "Traffic marshal", "Traffic management operative", "Tarmac / Asphalt layer", "Kerb layer", "Road marking operative", "Plant operator", "Excavator operator", "Roller operator", "Dumper driver", "Pipe layer", "General labourer", "Street works operative"],
  refurbishment: ["General labourer", "Carpenter", "Dryliner", "Plasterer", "Painter and decorator", "Electrician", "Plumber", "Scaffolder", "Floor layer", "Wall and floor tiler", "Builders' cleaner", "Site cleaner", "Window fitter"],
  "mechanical-electrical": ["Electrician", "Electrical improver", "Electrical mate", "Cable puller", "Plumber", "Pipe fitter", "Heating engineer", "HVAC engineer", "Ductwork installer", "Commissioning engineer", "General labourer"],
  groundworks: ["Groundworker", "Demolition operative", "Plant operator", "Excavator operator", "Dumper driver", "Piling operative", "Pipe layer", "Drainage engineer", "Asbestos removal operative", "General labourer", "Gateman / Banksman"],
  cleaning: ["Site cleaner", "Builders' cleaner", "Waste and recycling operative", "General labourer"],
  other: ["General labourer", "Skilled labourer", "Site cleaner"],
};

const BY_KEYWORD: { pattern: RegExp; trades: string[] }[] = [
  { pattern: /roof/i, trades: ["Roofer", "Flat roofer", "Slater and tiler", "Lead worker", "Scaffolder"] },
  { pattern: /cladding|facade|façade|rainscreen|curtain wall/i, trades: ["Cladder", "Rainscreen installer", "Curtain wall installer", "Rope access technician", "MEWP / Cherry picker operator", "Scaffolder"] },
  { pattern: /external wall|insulation|retrofit/i, trades: ["External wall insulation installer", "Insulation installer", "Render / Facade plasterer"] },
  { pattern: /fire/i, trades: ["Fire stopping installer", "Fire door installer", "Passive fire protection operative", "Fire alarm engineer", "Intumescent painter"] },
  { pattern: /sprinkler/i, trades: ["Sprinkler fitter"] },
  { pattern: /window|glazing/i, trades: ["Window fitter", "Glazier", "Mastic / Sealant applicator"] },
  { pattern: /door/i, trades: ["Door installer", "Fire door installer"] },
  { pattern: /kitchen/i, trades: ["Kitchen fitter"] },
  { pattern: /bathroom|shower|wet ?room/i, trades: ["Shower and wetroom fitter", "Wall and floor tiler", "Plumber"] },
  { pattern: /heating|boiler|gas/i, trades: ["Heating engineer", "Gas engineer", "Plumber"] },
  { pattern: /ventilat|hvac|air condition|cooling/i, trades: ["HVAC engineer", "Ductwork installer", "Refrigeration engineer"] },
  { pattern: /lift/i, trades: ["Lift engineer"] },
  { pattern: /solar|pv\b/i, trades: ["Solar PV installer", "Electrician"] },
  { pattern: /heat pump/i, trades: ["Heat pump installer"] },
  { pattern: /ev charg|electric vehicle/i, trades: ["EV charger installer", "Electrician", "Groundworker"] },
  { pattern: /lighting|electrical|rewire/i, trades: ["Electrician", "Electrical improver", "Electrical mate"] },
  { pattern: /cctv|security|access control/i, trades: ["Security systems installer"] },
  { pattern: /data|fibre|telecom/i, trades: ["Data / Comms installer", "Utility jointer"] },
  { pattern: /demoli|strip[- ]?out/i, trades: ["Demolition operative", "Plant operator"] },
  { pattern: /asbestos/i, trades: ["Asbestos removal operative"] },
  { pattern: /drain|sewer|culvert/i, trades: ["Drainage engineer", "Pipe layer"] },
  { pattern: /bridge|steel|structural/i, trades: ["Steel erector", "Welder / Fabricator", "Steel fixer", "Crane operator"] },
  { pattern: /concrete/i, trades: ["Concrete finisher", "Formworker / Shuttering carpenter", "Steel fixer", "Concrete pump operator"] },
  { pattern: /resurfac|surfacing|carriageway|tarmac|asphalt/i, trades: ["Tarmac / Asphalt layer", "Roller operator", "Road marking operative"] },
  { pattern: /landscap|park|playground|public realm|forest/i, trades: ["Landscaper", "Fencer", "Groundskeeper"] },
  { pattern: /fenc/i, trades: ["Fencer"] },
  { pattern: /damp|waterproof/i, trades: ["Damp proofer", "Waterproofing specialist"] },
  { pattern: /floor/i, trades: ["Floor layer", "Screeder", "Resin floor installer"] },
  { pattern: /paint|decorat/i, trades: ["Painter and decorator"] },
  { pattern: /brick|masonry|stone/i, trades: ["Bricklayer", "Stonemason"] },
  { pattern: /scaffold/i, trades: ["Scaffolder"] },
  { pattern: /clean/i, trades: ["Builders' cleaner", "Site cleaner"] },
  { pattern: /timber frame|joinery/i, trades: ["Timber frame erector", "Joiner", "Carpenter"] },
];

/** Trades a site probably needs, from its project type and the words in its notice. */
export function likelyTrades(site: Pick<Site, "category" | "name" | "description">): string[] {
  const text = `${site.name} ${site.description}`;
  const out = new Set(BY_CATEGORY[site.category]);
  for (const k of BY_KEYWORD) if (k.pattern.test(text)) k.trades.forEach((t) => out.add(t));
  return [...out];
}

export function siteTags(site: Pick<Site, "name" | "description">): string[] {
  const text = `${site.name} ${site.description}`;
  return JOB_TAGS.filter((t) => t.pattern.test(text)).map((t) => t.tag);
}
