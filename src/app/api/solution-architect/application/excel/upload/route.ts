import { NextRequest } from "next/server";
import * as ExcelJS from "exceljs";

export const dynamic = "force-dynamic";

type ContextInteraction = {
  id: number;
  source: string;
  target: string;
  interaction: string;
  direction: string;
  read_write: string;
  description: string;
};

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return Response.json({ error: "No file provided" }, { status: 400 });
    }

    const buffer = await file.arrayBuffer();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);

    const sheet = workbook.worksheets[0];
    if (!sheet) {
      return Response.json({ error: "No worksheet found" }, { status: 400 });
    }

    const interactions: ContextInteraction[] = [];
    let headerMap: Record<string, number> = {};

    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) {
        row.eachCell((cell, colNumber) => {
          const value = cell.value?.toString().toLowerCase().trim() || "";
          headerMap[value] = colNumber;
        });
        return;
      }

      const getValue = (key: string): string => {
        const colNum = headerMap[key];
        if (!colNum) return "";
        const cell = row.getCell(colNum);
        return cell.value?.toString().trim() || "";
      };

      const source = getValue("source");
      const target = getValue("target");

      if (!source || !target) return;

      interactions.push({
        id: parseInt(getValue("id")) || rowNumber - 1,
        source,
        target,
        interaction: getValue("interaction") || "Request",
        direction: getValue("direction") || "Outbound",
        read_write: getValue("read_write") || "Read",
        description: getValue("description") || "",
      });
    });

    return Response.json({
      interactions,
      message: `Importate ${interactions.length} interazioni`,
    });
  } catch (error) {
    console.error("Upload error:", error);
    return Response.json(
      { error: "Failed to parse Excel file" },
      { status: 500 }
    );
  }
}
