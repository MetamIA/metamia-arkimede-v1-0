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

const EXAMPLE_DATA = [
  {
    ComponentID: "INF-001",
    ComponentType: "Server",
    Name: "web-01",
    Description: "Front-end web server",
    Layer: "FE",
    Environment: "Prod",
    IPAddress: "10.0.1.10",
    Hostname: "web-01.mydomain.local",
    OS: "Ubuntu 22.04",
    CPU: "4 vCPU",
    RAM_GB: "8",
    Storage_GB: "100",
    Location: "Rome-DC1",
    Provider: "On-Prem",
    NetworkZone: "vnet-web-subnet",
    VLAN: "101",
    Target: "INF-002",
    Port: "3306"
  },
  {
    ComponentID: "INF-002",
    ComponentType: "DB",
    Name: "db-primary",
    Description: "Primary relational DB",
    Layer: "DATA",
    Environment: "Prod",
    IPAddress: "10.0.2.5",
    Hostname: "db-primary.mydomain.local",
    OS: "RHEL 8",
    CPU: "8 vCPU",
    RAM_GB: "32",
    Storage_GB: "2000",
    Location: "Rome-DC1",
    Provider: "On-Prem",
    NetworkZone: "vnet-db-subnet",
    VLAN: "102",
    Target: "-",
    Port: "-"
  }
];

function generateExcel(data: any[]) {
  // Crea un nuovo workbook
  const wb = XLSX.utils.book_new();

  // Crea worksheet con header e dati
  const ws = XLSX.utils.json_to_sheet(data, { header: METAMODEL_FIELDS });

  // Imposta larghezza colonne
  const colWidths = METAMODEL_FIELDS.map(() => ({ wch: 20 }));
  ws['!cols'] = colWidths;

  // Aggiungi il worksheet al workbook
  XLSX.utils.book_append_sheet(wb, ws, "Infrastructure");

  // Genera il buffer Excel
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
}

export async function GET(req: NextRequest) {
  try {
    const excelBuffer = generateExcel(EXAMPLE_DATA);

    // Ritorna il file
    return new Response(excelBuffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": "attachment; filename=infrastructure-template.xlsx"
      }
    });

  } catch (error) {
    console.error("Excel download error:", error);
    return Response.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { components } = await req.json();
    
    const dataToExport = components && components.length > 0 ? components : EXAMPLE_DATA;
    const excelBuffer = generateExcel(dataToExport);

    return new Response(excelBuffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": "attachment; filename=infrastructure-export.xlsx"
      }
    });

  } catch (error) {
    console.error("Excel export error:", error);
    return Response.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
