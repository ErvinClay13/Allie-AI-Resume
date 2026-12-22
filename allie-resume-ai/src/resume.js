// Shared resume helpers: the data shape, the server calls, and the PDF and Word files.

export const API_URL =
  import.meta.env.VITE_API_URL || "https://allie-resume-backend.onrender.com";

let idCount = 0;
export const newId = () => `id${Date.now().toString(36)}${(idCount++).toString(36)}`;

export const ENTRY_SECTIONS = ["experience", "education"];
export const isEntrySection = (title) => ENTRY_SECTIONS.includes(title.trim().toLowerCase());

export const newEntry = (fields = {}) => ({
  id: newId(),
  title: "",
  org: "",
  location: "",
  start: "",
  end: "",
  bullets: "",
  ...fields,
});

export const newSection = (title = "") => ({
  id: newId(),
  type: isEntrySection(title) ? "entries" : "text",
  title,
  content: "",
  entries: isEntrySection(title) ? [newEntry()] : [],
});

// Brings older saved resumes (title + content only) up to the current shape.
export function normalize(data) {
  if (!data) return null;
  return {
    name: "",
    phone: "",
    email: "",
    location: "",
    jobTitle: "",
    background: "",
    jobPosting: "",
    ...data,
    sections: (data.sections || []).map((s) => ({
      id: s.id || newId(),
      type: s.type || "text",
      title: s.title || "",
      content: s.content || "",
      entries: (s.entries || []).map((e) => newEntry({ ...e, id: e.id || newId() })),
    })),
  };
}

export const entryDates = (e) => [e.start, e.end].filter((d) => d && d.trim()).join(" – ");
export const bulletLines = (text) =>
  (text || "")
    .split("\n")
    .map((l) => l.replace(/^\s*[-•*]\s*/, "").trim())
    .filter(Boolean);

// Sections the way they appear on the finished resume (empty ones left out).
export function printableSections(data) {
  return (data.sections || [])
    .map((s) => ({
      ...s,
      entries: (s.entries || []).filter((e) => e.title || e.org || e.bullets),
    }))
    .filter((s) => (s.type === "entries" ? s.entries.length > 0 : s.content.trim()));
}

export const contactLine = (data) =>
  [data.email, data.phone, data.location].filter((v) => v && v.trim()).join("  |  ");

// ---- Server calls ----

export function wakeServer() {
  fetch(`${API_URL}/`).catch(() => {});
}

export async function callAllie(path, body) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Allie is waking up. Please try again in a few seconds.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Allie couldn't write that right now. Please try again.");
  }
  return data;
}

const fileName = (data, ext) =>
  `${(data.name || "resume").trim().replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "") || "resume"}-resume.${ext}`;

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---- PDF with real, selectable text (readable by resume-screening software) ----

export async function buildPdf(data) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const page = { w: doc.internal.pageSize.getWidth(), h: doc.internal.pageSize.getHeight() };
  const margin = 54;
  const width = page.w - margin * 2;
  let y = margin;

  const ensure = (needed) => {
    if (y + needed > page.h - margin) {
      doc.addPage();
      y = margin;
    }
  };
  const write = (text, { size = 10.5, style = "normal", gap = 4, indent = 0, color = 30 } = {}) => {
    doc.setFont("helvetica", style);
    doc.setFontSize(size);
    doc.setTextColor(color);
    const lines = doc.splitTextToSize(text, width - indent);
    const lineH = size * 1.3;
    for (const line of lines) {
      ensure(lineH);
      doc.text(line, margin + indent, y + size);
      y += lineH;
    }
    y += gap;
  };

  write(data.name || "", { size: 22, style: "bold", gap: 2, color: 20 });
  if (data.jobTitle) write(data.jobTitle, { size: 12, gap: 2, color: 70 });
  const contact = contactLine(data);
  if (contact) write(contact, { size: 10, gap: 6, color: 70 });

  for (const section of printableSections(data)) {
    ensure(40);
    y += 8;
    write(section.title.toUpperCase(), { size: 11, style: "bold", gap: 0, color: 20 });
    doc.setDrawColor(120);
    doc.setLineWidth(0.6);
    doc.line(margin, y + 1, margin + width, y + 1);
    y += 8;

    if (section.type === "entries") {
      for (const e of section.entries) {
        ensure(36);
        const dates = entryDates(e);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.setTextColor(20);
        const head = [e.title, e.org].filter(Boolean).join(", ");
        const datesW = dates ? doc.getTextWidth(dates) + 12 : 0;
        const headLines = doc.splitTextToSize(head, width - datesW);
        doc.text(headLines[0] || "", margin, y + 11);
        if (dates) {
          doc.setFont("helvetica", "normal");
          doc.setTextColor(70);
          doc.text(dates, margin + width, y + 11, { align: "right" });
        }
        y += 11 * 1.3;
        if (headLines.length > 1) write(headLines.slice(1).join(" "), { size: 11, style: "bold", gap: 0 });
        if (e.location) write(e.location, { size: 10, gap: 1, color: 70 });
        for (const b of bulletLines(e.bullets)) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(10.5);
          ensure(14);
          doc.setTextColor(30);
          doc.text("•", margin + 4, y + 10.5);
          write(b, { indent: 16, gap: 1 });
        }
        y += 6;
      }
    } else {
      for (const para of section.content.split("\n").filter((l) => l.trim())) {
        const bullet = /^\s*[-•*]\s+/.test(para);
        if (bullet) {
          ensure(14);
          doc.setFont("helvetica", "normal");
          doc.setFontSize(10.5);
          doc.setTextColor(30);
          doc.text("•", margin + 4, y + 10.5);
          write(para.replace(/^\s*[-•*]\s+/, ""), { indent: 16, gap: 1 });
        } else {
          write(para, { gap: 3 });
        }
      }
    }
  }

  doc.setProperties({ title: `${data.name || ""} resume`.trim() });
  download(doc.output("blob"), fileName(data, "pdf"));
}

// ---- Word file ----

export async function buildDocx(data) {
  const { Document, Packer, Paragraph, TextRun, TabStopType, BorderStyle } = await import("docx");
  const font = "Calibri";
  const RIGHT = 10080; // twips: 7 inches of text width (0.75 inch margins)
  const children = [];

  children.push(new Paragraph({ children: [new TextRun({ text: data.name || "", bold: true, size: 44, font })] }));
  if (data.jobTitle)
    children.push(new Paragraph({ children: [new TextRun({ text: data.jobTitle, size: 24, color: "555555", font })] }));
  const contact = contactLine(data);
  if (contact)
    children.push(
      new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: contact, size: 20, color: "555555", font })] })
    );

  const bullet = (text) =>
    new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text, size: 21, font })] });

  for (const section of printableSections(data)) {
    children.push(
      new Paragraph({
        spacing: { before: 240, after: 80 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "777777", space: 2 } },
        children: [new TextRun({ text: section.title.toUpperCase(), bold: true, size: 22, font })],
      })
    );
    if (section.type === "entries") {
      for (const e of section.entries) {
        const dates = entryDates(e);
        children.push(
          new Paragraph({
            spacing: { before: 120 },
            tabStops: [{ type: TabStopType.RIGHT, position: RIGHT }],
            children: [
              new TextRun({ text: [e.title, e.org].filter(Boolean).join(", "), bold: true, size: 22, font }),
              ...(dates ? [new TextRun({ text: `\t${dates}`, size: 20, color: "555555", font })] : []),
            ],
          })
        );
        if (e.location)
          children.push(new Paragraph({ children: [new TextRun({ text: e.location, size: 20, color: "555555", font })] }));
        bulletLines(e.bullets).forEach((b) => children.push(bullet(b)));
      }
    } else {
      for (const para of section.content.split("\n").filter((l) => l.trim())) {
        if (/^\s*[-•*]\s+/.test(para)) children.push(bullet(para.replace(/^\s*[-•*]\s+/, "")));
        else children.push(new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: para, size: 21, font })] }));
      }
    }
  }

  const doc = new Document({
    sections: [{ properties: { page: { margin: { top: 1080, bottom: 1080, left: 1080, right: 1080 } } }, children }],
  });
  download(await Packer.toBlob(doc), fileName(data, "docx"));
}
