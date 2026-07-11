const { createClient } = require('@libsql/client');
const fs = require('fs');
require('dotenv').config();

const client = createClient({
  url: process.env.TURSO_CONNECTION_URL,
  authToken: process.env.TURSO_AUTH_TOKEN,
});

const data = JSON.parse(fs.readFileSync('excel_data.json'));

async function align() {
  const now = new Date().toISOString();

  // 1. Settings
  console.log('Aligning Settings...');
  await client.execute('DELETE FROM settings');
  for (const row of data['0.Settings']) {
    const category = row.type;
    const sheet = row.sheet;
    for (let i = 1; i <= 20; i++) {
      const val = row[`value${i}`];
      if (val && val.toString().trim() !== '') {
        await client.execute({
          sql: 'INSERT INTO settings (category, value, sheet, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
          args: [category, val.toString(), sheet || null, now, now]
        });
      }
    }
  }

  // 2. Capabilities
  console.log('Aligning Capabilities...');
  await client.execute('DELETE FROM capabilities');
  for (const row of data['1.Capabilities']) {
    await client.execute({
      sql: 'INSERT INTO capabilities (l0, l1, l2, l3, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      args: [row.L0 || '', row.L1 || '', row.L2 || '', row.L3 || '', now, now]
    });
  }

  // 3. Applications
  console.log('Aligning Applications...');
  await client.execute('DELETE FROM applications');
  for (const row of data['2.Applications']) {
    await client.execute({
      sql: `INSERT INTO applications (
        alias, name, description, technologies, application_owner, area, 
        licensing_model, cots_custom, status, target, cloud, 
        process_l1, process_l2, process_l3, notes, main_application, 
        layer_l0, primary_technologies, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        row.ALIAS || '',
        row.NAME || '',
        row.DESCRIPTION || null,
        row.TECHNOLOGIES || null,
        row.APPLICATION_OWNER || null,
        row.AREA || null,
        row.LICENSING_MODEL || null,
        row.COTS_CUSTOM || null,
        row.STATUS || null,
        row.TARGET || null,
        row.CLOUD || null,
        row.PROCESS_L1 || null,
        row.PROCESS_L2 || null,
        row.PROCESS_L3 || null,
        row.NOTES || null,
        row.MAIN_APPLICATION || null,
        row.PROCESS_L0 || null, // Mapping PROCESS_L0 to layer_l0 if that's the intent
        row.PRIMARY_TECHNOLOGIES || null,
        now,
        now
      ]
    });
  }

  // 4. Technologies
  console.log('Aligning Technologies...');
  await client.execute('DELETE FROM technologies');
  for (const row of data['3.Technologies']) {
    await client.execute({
      sql: `INSERT INTO technologies (
        name, category, vendor, version, icon_name, layer_l0, 
        process_l1, process_l2, process_l3, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        row.NAME || '',
        row.CATEGORY || null,
        row.VENDOR || null,
        row.VERSION || null,
        row.ICON_NAME || null,
        row.PROCESS_L0 || null,
        row.PROCESS_L1 || null,
        row.PROCESS_L2 || null,
        row.PROCESS_L3 || null,
        now,
        now
      ]
    });
  }

  // 5. Farms
  console.log('Aligning Farms...');
  // We need to keep IDs if possible to link machines, but since we are re-seeding, 
  // we might need to handle the ID sequence or just insert with IDs if supported.
  await client.execute('DELETE FROM machines'); // Delete machines first due to FK
  await client.execute('DELETE FROM farms');
  
  for (const row of data['4.Farms']) {
    await client.execute({
      sql: `INSERT INTO farms (
        id, name, Type, location, Hosting, provider, description, technologies, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        row.ID,
        row.NAME || '',
        row.TYPE || null,
        row.LOCATION || null,
        row.CLOUD_TYPE || null,
        row.PROVIDER || null,
        row.DESCRIPTION || null,
        row.TECHNOLOGIES || null,
        now,
        now
      ]
    });
  }

  // 6. Machines
  console.log('Aligning Machines...');
  for (const row of data['5.Machines']) {
    await client.execute({
      sql: `INSERT INTO machines (
        id, farm_id, name, hostname, Type, os, cpu, ram_gb, storage_gb, ip_address, provider, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        row.ID,
        row.FARM_ID,
        row.NAME || '',
        row['HOSTNAME+'] || null,
        row.TYPE || null,
        row.OS || null,
        row.CPU || null,
        row['RAM (GB)'] ? row['RAM (GB)'].toString() : null,
        row['DISK (GB)'] ? row['DISK (GB)'].toString() : null,
        row.IP || null,
        row.PROVIDER || null,
        row.STATUS || null,
        now,
        now
      ]
    });
  }

  console.log('Database alignment complete!');
}

align().catch(err => {
  console.error('Alignment failed:', err);
  process.exit(1);
});
