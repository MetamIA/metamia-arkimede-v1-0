import { NextRequest } from "next/server";
import * as XLSX from "xlsx";

export const dynamic = "force-dynamic";

const METAMODEL_FIELDS = [
  "ComponentID",
  "ComponentType",
  "Name",
  "Description",
  "Layer",
  "Environment",
  "IPAddress",
  "Hostname",
  "OS",
  "CPU",
  "RAM_GB",
  "Storage_GB",
  "Location",
  "Provider",
  "NetworkZone",
  "VLAN",
  "Target",
  "Port"
];

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return Response.json(
        { error: "No file uploaded" },
        { status: 400 }
      );
    }

    // Leggi il file Excel
    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer, { type: "array" });

    // Prendi il primo foglio
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];

    // Converti in JSON
    const jsonData = XLSX.utils.sheet_to_json(worksheet);

    if (!jsonData || jsonData.length === 0) {
      return Response.json(
        { error: "No data found in Excel file" },
        { status: 400 }
      );
    }

    // Valida e normalizza i componenti
    const components = jsonData.map((row: any) => {
      const component: any = {};
      
      METAMODEL_FIELDS.forEach(field => {
        component[field] = row[field] ? String(row[field]).trim() : "";
      });

      return component;
    });

    // Filtra componenti vuoti (almeno ComponentID deve essere presente)
    const validComponents = components.filter((c: any) => c.ComponentID);

    if (validComponents.length === 0) {
      return Response.json(
        { error: "No valid components found (ComponentID is required)" },
        { status: 400 }
      );
    }

    return Response.json({
      success: true,
      components: validComponents,
      count: validComponents.length
    });

  } catch (error) {
    console.error("Excel upload error:", error);
    return Response.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
