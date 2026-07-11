import { NextRequest } from "next/server";
import * as ExcelJS from "exceljs";
import { db } from "@/db";
import { applications } from "@/db/schema";

export const dynamic = "force-dynamic";

const INTERACTION_TYPES = [
  "Request",
  "Synchronous API Call",
  "Asynchronous Event",
  "Notification",
  "Batch Process",
  "File Transfer",
  "Message Queue"
];

const DIRECTIONS = ["Inbound", "Outbound", "Bidirectional"];
const READ_WRITE_OPTIONS = ["Read", "Write", "Read/Write"];

type ContextInteraction = {
  id: number;
  source: string;
  target: string;
  interaction: string;
  direction: string;
  read_write: string;
  description: string;
};

export async function GET() {
  return generateExcel([]);
}

export async function POST(req: NextRequest) {
  try {
    const { interactions } = await req.json();
    return generateExcel(interactions || []);
  } catch (error) {
    console.error("Error generating Excel:", error);
    return new Response("Error generating Excel", { status: 500 });
  }
}

async function generateExcel(interactions: ContextInteraction[]) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "ARKimede Platform";
  workbook.created = new Date();

  const dbApplications = await db.select().from(applications);
  const appNames = dbApplications.map(app => app.name);
  const availableApps = ["Client", ...appNames];

  const sheet = workbook.addWorksheet("Context_Diagram_Interactions");

  sheet.columns = [
    { header: "id", key: "id", width: 8 },
    { header: "source", key: "source", width: 30 },
    { header: "target", key: "target", width: 30 },
    { header: "interaction", key: "interaction", width: 25 },
    { header: "direction", key: "direction", width: 15 },
    { header: "read_write", key: "read_write", width: 15 },
    { header: "description", key: "description", width: 60 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF4F46E5" },
  };
  headerRow.alignment = { horizontal: "center", vertical: "middle" };
  headerRow.height = 25;

  if (interactions.length > 0) {
    interactions.forEach((interaction) => {
      sheet.addRow({
        id: interaction.id,
        source: interaction.source,
        target: interaction.target,
        interaction: interaction.interaction,
        direction: interaction.direction,
        read_write: interaction.read_write,
        description: interaction.description,
      });
    });
  } else {
    sheet.addRow({
      id: 1,
      source: "Client",
      target: "",
      interaction: "Request",
      direction: "Inbound",
      read_write: "Write",
      description: "",
    });
  }

  const rowCount = Math.max(interactions.length + 1, 100);
  
  for (let i = 2; i <= rowCount; i++) {
    sheet.getCell(`B${i}`).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: [`"${availableApps.join(",")}"`],
    };
    
    sheet.getCell(`C${i}`).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: [`"${availableApps.join(",")}"`],
    };
    
    sheet.getCell(`D${i}`).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: [`"${INTERACTION_TYPES.join(",")}"`],
    };
    
    sheet.getCell(`E${i}`).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: [`"${DIRECTIONS.join(",")}"`],
    };
    
    sheet.getCell(`F${i}`).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: [`"${READ_WRITE_OPTIONS.join(",")}"`],
    };
  }

  sheet.eachRow((row, rowNumber) => {
    if (rowNumber > 1) {
      row.eachCell((cell) => {
        cell.border = {
          top: { style: "thin", color: { argb: "FFE5E7EB" } },
          left: { style: "thin", color: { argb: "FFE5E7EB" } },
          bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
          right: { style: "thin", color: { argb: "FFE5E7EB" } },
        };
      });
    }
  });

  const buffer = await workbook.xlsx.writeBuffer();

  const filename = interactions.length > 0
    ? `context-diagram-export-${new Date().toISOString().split("T")[0]}.xlsx`
    : "context-diagram-template.xlsx";

  return new Response(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
