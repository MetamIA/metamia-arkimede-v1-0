const ExcelJS = require('exceljs');
const fs = require('fs');

async function extract() {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile('metamodello.xlsx');

  const data = {};

  workbook.eachSheet((worksheet, sheetId) => {
    const sheetName = worksheet.name;
    const rows = [];
    const headerRow = worksheet.getRow(1);
    const headers = [];
    headerRow.eachCell((cell, colNumber) => {
      headers[colNumber] = cell.value;
    });

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const rowData = {};
      row.eachCell((cell, colNumber) => {
        const header = headers[colNumber];
        if (header) {
          rowData[header] = cell.value;
        }
      });
      rows.push(rowData);
    });
    data[sheetName] = rows;
  });

  fs.writeFileSync('excel_data.json', JSON.stringify(data, null, 2));
  console.log('Extracted all sheets to excel_data.json');
}

extract().catch(console.error);
