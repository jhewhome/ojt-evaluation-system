import "server-only";
import ExcelJS from "exceljs";
import { db } from "./db";
import { formatMoaDate, hteIsActive, moaStatusLabel } from "./hte-moa";

export type HteListFilters = {
  q: string;
  collegeId: string;
  program: string;
  status: string;
};

export type HteListRow = {
  id: string;
  name: string;
  address: string | null;
  natureOfBusiness: string | null;
  internCount: number;
  programs: string[];
  colleges: string[];
  visibleToAll: boolean;
  assignedProgramIds: string[];
  visibleProgramIds: string[];
  visibleCollegeIds: string[];
  extraCourses: string[];
  extraColleges: string[];
  unassigned: boolean;
  moaStatus: string | null;
  dateNotarized: Date | null;
  moaValidity: string | null;
  moaExpiry: Date | null;
  moaLink: string | null;
  moaFileName: string | null;
  moaInactive: boolean;
  active: boolean;
};

export function hteListHref(page: number, filters: HteListFilters) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.collegeId) params.set("college", filters.collegeId);
  if (filters.program) params.set("program", filters.program);
  if (filters.status) params.set("status", filters.status);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/adviser/htes?${qs}` : "/adviser/htes";
}

export function hteExportHref(filters: HteListFilters) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.collegeId) params.set("college", filters.collegeId);
  if (filters.program) params.set("program", filters.program);
  if (filters.status) params.set("status", filters.status);
  const qs = params.toString();
  return qs ? `/api/htes?${qs}` : "/api/htes";
}

function courseLabel(name: string, shortName: string | null) {
  return shortName ? `${shortName}` : name;
}

export async function loadHteList(filters: HteListFilters): Promise<HteListRow[]> {
  const [htes, catalogPrograms] = await Promise.all([
    db.hte.findMany({
      orderBy: { name: "asc" },
      include: {
        programs: { include: { program: { include: { college: true } } } },
        colleges: { include: { college: true } },
        interns: {
          select: {
            section: { select: { program: true, collegeId: true, college: { select: { shortName: true, name: true } } } },
          },
        },
      },
    }),
    db.program.findMany({ select: { id: true, name: true, collegeId: true, shortName: true } }),
  ]);

  const programByName = new Map(catalogPrograms.map((p) => [p.name, p]));
  const selectedProgram = filters.program ? programByName.get(filters.program) : undefined;
  const q = filters.q.trim().toLowerCase();

  return htes
    .map((h) => {
      const assigned = h.programs.filter((p) => p.assigned);
      const extra = h.programs.filter((p) => !p.assigned);
      const internPrograms = h.interns.map((i) => i.section.program).filter(Boolean);
      const internColleges = h.interns.map((i) => i.section.collegeId).filter(Boolean) as string[];
      const assignedNames = assigned.map((p) => courseLabel(p.program.name, p.program.shortName)).sort();
      const extraCourses = extra.map((p) => courseLabel(p.program.name, p.program.shortName)).sort();
      const extraColleges = h.colleges.map((c) => c.college.shortName || c.college.name).sort();
      const assignedCollegeIds = assigned.map((p) => p.program.collegeId);
      const extraCollegeIds = [...h.colleges.map((c) => c.collegeId), ...extra.map((p) => p.program.collegeId)];
      const internProgramNames = internPrograms;
      const unassigned = !h.visibleToAll && h.programs.length === 0 && h.colleges.length === 0;

      return {
        id: h.id,
        name: h.name,
        address: h.address,
        natureOfBusiness: h.natureOfBusiness,
        internCount: h.interns.length,
        programs: assignedNames,
        colleges: extraColleges,
        visibleToAll: h.visibleToAll,
        assignedProgramIds: assigned.map((p) => p.programId),
        visibleProgramIds: extra.map((p) => p.programId),
        visibleCollegeIds: h.colleges.map((c) => c.collegeId),
        extraCourses,
        extraColleges,
        unassigned,
        moaStatus: h.moaStatus,
        dateNotarized: h.dateNotarized,
        moaValidity: h.moaValidity,
        moaExpiry: h.moaExpiry,
        moaLink: h.moaLink,
        moaFileName: h.moaFileName,
        moaInactive: h.moaInactive,
        active: hteIsActive(h),
        matchProgramNames: [...assigned.map((p) => p.program.name), ...extra.map((p) => p.program.name), ...internProgramNames],
        matchCollegeIds: [...assignedCollegeIds, ...extraCollegeIds, ...internColleges],
      };
    })
    .filter((h) => {
      if (q) {
        const hay = `${h.name} ${h.address ?? ""} ${h.natureOfBusiness ?? ""} ${h.programs.join(" ")} ${h.extraCourses.join(" ")} ${h.extraColleges.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filters.status === "active" && !h.active) return false;
      if (filters.status === "inactive" && h.active) return false;
      if (!filters.program && !filters.collegeId) return true;
      if (h.visibleToAll) return true;
      if (filters.program) {
        if (h.matchProgramNames.includes(filters.program)) return true;
        if (selectedProgram && h.visibleCollegeIds.includes(selectedProgram.collegeId)) return true;
        return false;
      }
      return h.matchCollegeIds.includes(filters.collegeId);
    })
    .map(({ matchProgramNames: _programs, matchCollegeIds: _colleges, ...row }) => row);
}

/** Names offered to a student or adviser when encoding an intern's HTE. */
export async function listVisibleHteNames(opts: {
  program: string;
  collegeId: string | null;
  keepName?: string | null;
}) {
  const [all, matched] = await Promise.all([
    loadHteList({ q: "", collegeId: "", program: "", status: "" }),
    loadHteList({ q: "", collegeId: opts.collegeId ?? "", program: opts.program, status: "" }),
  ]);
  const names = new Set<string>();
  for (const h of all) {
    if (h.active && (h.unassigned || h.visibleToAll)) names.add(h.name);
  }
  for (const h of matched) {
    if (h.active) names.add(h.name);
  }
  if (opts.keepName) names.add(opts.keepName);
  return [...names].sort((a, b) => a.localeCompare(b));
}

export async function buildHteWorkbook(rows: HteListRow[], title: string) {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet("HTE Directory");
  sheet.columns = [
    { header: "No.", key: "no", width: 8 },
    { header: "HTE name", key: "name", width: 42 },
    { header: "Address", key: "address", width: 40 },
    { header: "Nature of business", key: "nature", width: 28 },
    { header: "Interns", key: "interns", width: 12 },
    { header: "Assigned courses", key: "programs", width: 28 },
    { header: "Also visible for courses", key: "extraCourses", width: 28 },
    { header: "Also visible for departments", key: "colleges", width: 24 },
    { header: "Visible to all", key: "visibleToAll", width: 14 },
    { header: "Status", key: "status", width: 12 },
    { header: "MOA status", key: "moaStatus", width: 16 },
    { header: "Date notarized", key: "dateNotarized", width: 16 },
    { header: "Validity", key: "validity", width: 14 },
    { header: "Expiry date", key: "expiry", width: 16 },
    { header: "MOA link", key: "moaLink", width: 28 },
    { header: "MOA PDF", key: "moaPdf", width: 12 },
  ];
  sheet.getRow(1).font = { bold: true };
  rows.forEach((h, i) => {
    sheet.addRow({
      no: i + 1,
      name: h.name,
      address: h.address ?? "",
      nature: h.natureOfBusiness ?? "",
      interns: h.internCount,
      programs: h.programs.join("; "),
      extraCourses: h.extraCourses.join("; "),
      colleges: h.extraColleges.join("; "),
      visibleToAll: h.visibleToAll ? "Yes" : "No",
      status: h.active ? "Active" : "Inactive",
      moaStatus: moaStatusLabel(h.moaStatus),
      dateNotarized: formatMoaDate(h.dateNotarized),
      validity: h.moaValidity ?? "",
      expiry: formatMoaDate(h.moaExpiry),
      moaLink: h.moaLink ?? "",
      moaPdf: h.moaFileName ? "Yes" : "No",
    });
  });
  sheet.insertRow(1, [title]);
  sheet.mergeCells(1, 1, 1, 16);
  sheet.getRow(1).font = { bold: true, size: 14 };
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}
