import "server-only";
import puppeteer, { type Browser } from "puppeteer-core";
import type { FormKey } from "./forms";
import type { FullIntern } from "./data";
import { PAGE, footerTemplate, headerTemplate, type PrintDoc } from "./print/shared";
import { studentInternDoc } from "./print/student-intern";
import { trainingSupervisorDoc } from "./print/training-supervisor";
import { hteDoc } from "./print/hte";

const DEFAULT_BROWSER = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";

const globalForBrowser = globalThis as unknown as { pdfBrowser?: Promise<Browser> };

async function getBrowser(): Promise<Browser> {
  if (!globalForBrowser.pdfBrowser) {
    globalForBrowser.pdfBrowser = puppeteer.launch({
      executablePath: process.env.BROWSER_PATH || DEFAULT_BROWSER,
      headless: true,
      args: ["--no-sandbox", "--disable-gpu", "--font-render-hinting=none"],
    });
  }
  const browser = await globalForBrowser.pdfBrowser.catch((e) => {
    globalForBrowser.pdfBrowser = undefined;
    throw e;
  });
  if (!browser.connected) {
    globalForBrowser.pdfBrowser = undefined;
    return getBrowser();
  }
  return browser;
}

export function buildDoc(intern: FullIntern, form: FormKey): PrintDoc {
  const doc =
    form === "STUDENT_INTERN"
      ? studentInternDoc(intern)
      : form === "TRAINING_SUPERVISOR"
        ? trainingSupervisorDoc(intern)
        : hteDoc(intern);
  return { ...doc, collegeName: intern.section.college?.name ?? "Institute of Technology" };
}

export async function renderPdf(doc: PrintDoc): Promise<Uint8Array> {
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.setContent(doc.html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const m = doc.margin;
    return await page.pdf({
      width: PAGE.width,
      height: PAGE.height,
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: headerTemplate(doc.collegeName),
      footerTemplate: footerTemplate(),
      margin: { top: `${m.top}in`, right: `${m.right}in`, bottom: `${m.bottom}in`, left: `${m.left}in` },
    });
  } finally {
    await page.close();
  }
}
