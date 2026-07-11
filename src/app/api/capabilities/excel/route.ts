import { db } from "@/db";
import { 
  capabilities, 
  applications, 
  technologies, 
  farms, 
  machines 
} from "@/db/schema";
import ExcelJS from "exceljs";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

// Helper to get current date in ISO format
const now = () => new Date().toISOString();

export async function GET() {
  try {
    const capabilitiesData = await db.select().from(capabilities);
    const appsData = await db.select().from(applications);
    const techData = await db.select().from(technologies);
    const farmsData = await db.select().from(farms);
    const machinesData = await db.select().from(machines);
    
    const l0Values = [...new Set(capabilitiesData.map(c => c.l0))].sort();
    const l1Values = [...new Set(capabilitiesData.map(c => c.l1))].sort();
    const l2Values = [...new Set(capabilitiesData.map(c => c.l2))].sort();
    const l3Values = [...new Set(capabilitiesData.map(c => c.l3))].sort();
    const farmNames = [...new Set(farmsData.map(f => f.name))].sort();

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "ARKimede";
    workbook.created = new Date();

    // 1. Capabilities Sheet
    const capSheet = workbook.addWorksheet("1.Capabilities");
    capSheet.columns = [
      { header: "L0", key: "l0", width: 20 },
      { header: "L1", key: "l1", width: 20 },
      { header: "L2", key: "l2", width: 25 },
      { header: "L3", key: "l3", width: 30 },
    ];
    capSheet.getRow(1).font = { bold: true };
    capSheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE0E0E0" } };
    capabilitiesData.forEach(cap => {
      capSheet.addRow({ l0: cap.l0, l1: cap.l1, l2: cap.l2, l3: cap.l3 });
    });

    // 2. Applications Sheet
    const appsSheet = workbook.addWorksheet("2.Applications");
    appsSheet.columns = [
      { header: "Alias", key: "alias", width: 20 },
      { header: "Name", key: "name", width: 25 },
      { header: "Description", key: "description", width: 40 },
      { header: "Technologies", key: "technologies", width: 30 },
      { header: "Application Owner", key: "applicationOwner", width: 20 },
      { header: "Area", key: "area", width: 15 },
      { header: "Licensing Model", key: "licensingModel", width: 18 },
      { header: "COTS/Custom", key: "cotsCustom", width: 15 },
      { header: "Status", key: "status", width: 15 },
      { header: "Target", key: "target", width: 12 },
      { header: "Cloud", key: "cloud", width: 18 },
      { header: "Layer L0", key: "layerL0", width: 18 },
      { header: "Process L1", key: "processL1", width: 20 },
      { header: "Process L2", key: "processL2", width: 25 },
      { header: "Process L3", key: "processL3", width: 30 },
      { header: "Notes", key: "notes", width: 40 },
      { header: "Main Application", key: "mainApplication", width: 20 },
      { header: "Primary Technologies", key: "primaryTechnologies", width: 25 },
    ];
    appsSheet.getRow(1).font = { bold: true };
    appsSheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD4EDDA" } };
    appsData.forEach(app => {
      appsSheet.addRow({
        alias: app.alias,
        name: app.name,
        description: app.description,
        technologies: app.technologies,
        applicationOwner: app.applicationOwner,
        area: app.area,
        licensingModel: app.licensingModel,
        cotsCustom: app.cotsCustom,
        status: app.status,
        target: app.target,
        cloud: app.cloud,
        layerL0: app.layerL0,
        processL1: app.processL1,
        processL2: app.processL2,
        processL3: app.processL3,
        notes: app.notes,
        mainApplication: app.mainApplication,
        primaryTechnologies: app.primaryTechnologies,
      });
    });

    const totalAppsRows = Math.max(appsData.length + 100, 200);
    for (let i = 2; i <= totalAppsRows; i++) {
      appsSheet.getCell(`H${i}`).dataValidation = { type: "list", allowBlank: true, formulae: ['"COTS,Custom,Hybrid"'] };
      appsSheet.getCell(`I${i}`).dataValidation = { type: "list", allowBlank: true, formulae: ['"Production,Development,Staging,Retired,Planned"'] };
      appsSheet.getCell(`J${i}`).dataValidation = { type: "list", allowBlank: true, formulae: ['"Target,No Target"'] };
      appsSheet.getCell(`K${i}`).dataValidation = { type: "list", allowBlank: true, formulae: ['"Cloud-SaaS,Cloud-IaaS/PaaS,OnPrem,Hybrid"'] };
      if (l0Values.length > 0) appsSheet.getCell(`L${i}`).dataValidation = { type: "list", allowBlank: true, formulae: [`"${l0Values.join(",")}"`] };
      if (l1Values.length > 0) appsSheet.getCell(`M${i}`).dataValidation = { type: "list", allowBlank: true, formulae: [`"${l1Values.join(",")}"`] };
      if (l2Values.length > 0) appsSheet.getCell(`N${i}`).dataValidation = { type: "list", allowBlank: true, formulae: [`"${l2Values.join(",")}"`] };
      if (l3Values.length > 0) appsSheet.getCell(`O${i}`).dataValidation = { type: "list", allowBlank: true, formulae: [`"${l3Values.join(",")}"`] };
    }

    // 3. Technologies Sheet
    const techSheet = workbook.addWorksheet("3.Technologies");
    techSheet.columns = [
      { header: "Name", key: "name", width: 25 },
      { header: "Category", key: "category", width: 20 },
      { header: "Vendor", key: "vendor", width: 20 },
      { header: "Version", key: "version", width: 15 },
      { header: "Icon Name", key: "iconName", width: 20 },
      { header: "Layer L0", key: "layerL0", width: 18 },
      { header: "Process L1", key: "processL1", width: 20 },
      { header: "Process L2", key: "processL2", width: 25 },
      { header: "Process L3", key: "processL3", width: 30 },
    ];
    techSheet.getRow(1).font = { bold: true };
    techSheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFCCE5FF" } };
    techData.forEach(tech => {
      techSheet.addRow({
        name: tech.name,
        category: tech.category,
        vendor: tech.vendor,
        version: tech.version,
        iconName: tech.iconName,
        layerL0: tech.layerL0,
        processL1: tech.processL1,
        processL2: tech.processL2,
        processL3: tech.processL3,
      });
    });

    const totalTechRows = Math.max(techData.length + 100, 200);
    for (let i = 2; i <= totalTechRows; i++) {
      if (l0Values.length > 0) techSheet.getCell(`F${i}`).dataValidation = { type: "list", allowBlank: true, formulae: [`"${l0Values.join(",")}"`] };
      if (l1Values.length > 0) techSheet.getCell(`G${i}`).dataValidation = { type: "list", allowBlank: true, formulae: [`"${l1Values.join(",")}"`] };
      if (l2Values.length > 0) techSheet.getCell(`H${i}`).dataValidation = { type: "list", allowBlank: true, formulae: [`"${l2Values.join(",")}"`] };
      if (l3Values.length > 0) techSheet.getCell(`I${i}`).dataValidation = { type: "list", allowBlank: true, formulae: [`"${l3Values.join(",")}"`] };
    }

    // 4. Farms Sheet
    const farmsSheet = workbook.addWorksheet("4.Farms");
    farmsSheet.columns = [
      { header: "Name", key: "name", width: 25 },
      { header: "Type", key: "Type", width: 20 },
      { header: "Location", key: "location", width: 20 },
      { header: "Hosting", key: "Hosting", width: 20 },
      { header: "Description", key: "description", width: 40 },
      { header: "Technologies", key: "technologies", width: 30 },
    ];
    farmsSheet.getRow(1).font = { bold: true };
    farmsSheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF3CD" } };
    farmsData.forEach(farm => {
      farmsSheet.addRow({
        name: farm.name,
        Type: farm.Type,
        location: farm.location,
        Hosting: farm.Hosting,
        description: farm.description,
        technologies: farm.technologies,
      });
    });

    const totalFarmsRows = Math.max(farmsData.length + 100, 200);
    for (let i = 2; i <= totalFarmsRows; i++) {
      farmsSheet.getCell(`D${i}`).dataValidation = { 
        type: "list", 
        allowBlank: true, 
        formulae: ['"OnPrem,AWS,Azure,Google,Hybrid"'] 
      };
    }

    // 5. Machines Sheet
    const machinesSheet = workbook.addWorksheet("5.Machines");
    machinesSheet.columns = [
      { header: "Farm Name", key: "farmName", width: 25 },
      { header: "Name", key: "name", width: 25 },
      { header: "Hostname", key: "hostname", width: 25 },
      { header: "Type", key: "Type", width: 15 },
      { header: "OS", key: "os", width: 15 },
      { header: "CPU", key: "cpu", width: 10 },
      { header: "RAM GB", key: "ramGb", width: 10 },
      { header: "Storage GB", key: "storageGb", width: 12 },
      { header: "IP Address", key: "ipAddress", width: 20 },
      { header: "Provider", key: "provider", width: 15 },
      { header: "Status", key: "status", width: 15 },
    ];
    machinesSheet.getRow(1).font = { bold: true };
    machinesSheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8D7DA" } };
    
    machinesData.forEach(machine => {
      const farm = farmsData.find(f => f.id === machine.farmId);
      machinesSheet.addRow({
        farmName: farm?.name || "Unknown",
        name: machine.name,
        hostname: machine.hostname,
        Type: machine.Type,
        os: machine.os,
        cpu: machine.cpu,
        ramGb: machine.ramGb,
        storageGb: machine.storageGb,
        ipAddress: machine.ipAddress,
        provider: machine.provider,
        status: machine.status,
      });
    });

    const totalMachinesRows = Math.max(machinesData.length + 100, 200);
    for (let i = 2; i <= totalMachinesRows; i++) {
      if (farmNames.length > 0) {
        machinesSheet.getCell(`A${i}`).dataValidation = { 
          type: "list", 
          allowBlank: true, 
          formulae: [`"${farmNames.join(",")}"`] 
        };
      }
      machinesSheet.getCell(`D${i}`).dataValidation = { 
        type: "list", 
        allowBlank: true, 
        formulae: ['"Virtual,Physical,Container"'] 
      };
      machinesSheet.getCell(`K${i}`).dataValidation = { 
        type: "list", 
        allowBlank: true, 
        formulae: ['"Running,Stopped,Maintenance"'] 
      };
    }

    const buffer = await workbook.xlsx.writeBuffer();

    return new Response(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename=ARKimede_Export_${new Date().toISOString().split("T")[0]}.xlsx`,
      },
    });
  } catch (error) {
    console.error("Excel export error:", error);
    return Response.json({ error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return Response.json({ error: "No file uploaded" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);

    // 1. Capabilities
    const capSheet = workbook.getWorksheet("1.Capabilities");
    const capabilitiesToInsert: any[] = [];
    if (capSheet) {
      capSheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const l0 = row.getCell(1).text;
        const l1 = row.getCell(2).text;
        const l2 = row.getCell(3).text;
        const l3 = row.getCell(4).text;
        if (l0 && l1) {
          capabilitiesToInsert.push({ l0, l1, l2, l3, createdAt: now(), updatedAt: now() });
        }
      });
    }

    // 2. Applications
    const appsSheet = workbook.getWorksheet("2.Applications");
    const applicationsToInsert: any[] = [];
    if (appsSheet) {
      appsSheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
          const alias = row.getCell(2).text; // Alias is column 2
          const name = row.getCell(3).text || alias; // Name is column 3
          if (alias) {
            applicationsToInsert.push({
              alias,
              name,
              description: row.getCell(4).text,
              technologies: row.getCell(5).text,
              applicationOwner: row.getCell(6).text,
              area: row.getCell(7).text,
              licensingModel: row.getCell(8).text,
              cotsCustom: row.getCell(9).text,
              status: row.getCell(10).text,
              target: row.getCell(11).text,
              cloud: row.getCell(12).text,
              layerL0: row.getCell(13).text,
              processL1: row.getCell(14).text,
              processL2: row.getCell(15).text,
              processL3: row.getCell(16).text,
              notes: row.getCell(17).text,
              mainApplication: row.getCell(18).text,
              primaryTechnologies: row.getCell(19).text,
              createdAt: now(),
              updatedAt: now()
            });
          }
        });
      }

      // 3. Technologies
      const techSheet = workbook.getWorksheet("3.Technologies");
      const technologiesToInsert: any[] = [];
      const seenTechs = new Set<string>();

      if (techSheet) {
        techSheet.eachRow((row, rowNumber) => {
          if (rowNumber === 1) return;
          const name = row.getCell(3).text; // Name is column 3 (Alias is 2, ID is 1)
          const processL1 = row.getCell(9).text;
          const processL2 = row.getCell(10).text;
          const processL3 = row.getCell(11).text;
          
          if (name) {
            // Create a unique key for the tech + process mapping
            const key = `${name}-${processL1}-${processL2}-${processL3}`;
            if (seenTechs.has(key)) return;
            seenTechs.add(key);

            technologiesToInsert.push({
              name,
              category: row.getCell(4).text,
              vendor: row.getCell(5).text,
              version: row.getCell(6).text,
              iconName: row.getCell(7).text || name.toLowerCase().split(' ')[0],
              layerL0: row.getCell(8).text,
              processL1,
              processL2,
              processL3,
              createdAt: now(),
              updatedAt: now()
            });
          }
        });
      }

    // 4. Farms
    const farmsSheet = workbook.getWorksheet("4.Farms");
    const farmsToInsert: any[] = [];
    const farmExcelMap = new Map<string, any>(); // Map Excel ID to Farm Data

    if (farmsSheet) {
      farmsSheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const excelId = row.getCell(1).text;
        const name = row.getCell(1).text; // Name is column 1
        if (name) {
          const farmData = {
            name,
            Type: row.getCell(2).text,
            location: row.getCell(3).text,
            Hosting: row.getCell(4).text,
            description: row.getCell(5).text,
            technologies: row.getCell(6).text,
            createdAt: now(),
            updatedAt: now()
          };
          farmsToInsert.push(farmData);
          if (excelId) farmExcelMap.set(excelId, farmData);
        }
      });
    }

    // Clear existing data (Order matters for foreign keys)
    await db.delete(machines);
    await db.delete(farms);
    await db.delete(technologies);
    await db.delete(applications);
    await db.delete(capabilities);

    // Insert new data
    if (capabilitiesToInsert.length > 0) await db.insert(capabilities).values(capabilitiesToInsert);
    if (applicationsToInsert.length > 0) await db.insert(applications).values(applicationsToInsert);
    
    // Technologies: insert and handle potential duplicates if there's a unique constraint on name
    if (technologiesToInsert.length > 0) {
      // If the DB has a unique constraint on name, we should only insert unique names 
      // OR use a multi-insert that ignores conflicts. 
      // Since we want to keep mappings, we'll try to insert all but handle the error.
      try {
        await db.insert(technologies).values(technologiesToInsert);
      } catch (e) {
        console.error("Error inserting technologies, trying one by one:", e);
        for (const tech of technologiesToInsert) {
          try {
            await db.insert(technologies).values(tech);
          } catch (innerError) {
            // Skip duplicates
          }
        }
      }
    }
    
    // Farms need to be inserted first to get IDs for Machines
    const insertedFarms: any[] = [];
    for (const farmData of farmsToInsert) {
      const result = await db.insert(farms).values(farmData).returning();
      insertedFarms.push(result[0]);
    }

    // 5. Machines
    const machinesSheet = workbook.getWorksheet("5.Machines");
    const machinesToInsert: any[] = [];
    if (machinesSheet) {
      machinesSheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const farmName = row.getCell(1).text; // Column 1 is FARM_NAME
        const name = row.getCell(2).text; // Column 2 is NAME
        if (farmName && name) {
          const farm = insertedFarms.find(f => f.name === farmName);
          if (farm) {
            machinesToInsert.push({
              farmId: farm.id,
              name,
              hostname: row.getCell(3).text,
              Type: row.getCell(4).text,
              os: row.getCell(5).text,
              cpu: row.getCell(6).text,
              ramGb: row.getCell(7).text,
              storageGb: row.getCell(8).text,
              ipAddress: row.getCell(9).text,
              provider: row.getCell(10).text,
              status: row.getCell(11).text,
              createdAt: now(),
              updatedAt: now()
            });
          }
        }
      });
    }
    if (machinesToInsert.length > 0) await db.insert(machines).values(machinesToInsert);

    return Response.json({ 
      success: true, 
      counts: {
        capabilities: capabilitiesToInsert.length,
        applications: applicationsToInsert.length,
        technologies: technologiesToInsert.length,
        farms: insertedFarms.length,
        machines: machinesToInsert.length
      }
    });

  } catch (error) {
    console.error("Excel upload error:", error);
    return Response.json({ error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 });
  }
}
