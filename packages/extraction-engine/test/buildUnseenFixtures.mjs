// Writes the files in fixtures/unseen: pnpm --filter @asset-lens/extraction-engine fixtures:unseen
// The expected results live in unseen.test.ts and are written by hand, not copied from the app's output.
import { writeFileSync } from "node:fs";
import writeExcelFile from "write-excel-file/node";

const folder = new URL("../../../fixtures/unseen/", import.meta.url).pathname;
const toCell = (value) => {
  if (value === "") return null;
  if (value instanceof Date) return { value, type: Date, format: "dd/mm/yyyy" };
  return { value, type: typeof value === "number" ? Number : String };
};
const toRows = (rows) => rows.map((row) => row.map(toCell));
const split = (text) => text.split("\n").map((line) => line.split("|"));
const saveExcel = (name, sheets) =>
  writeExcelFile(sheets.map(([sheet, rows]) => ({ sheet, data: toRows(rows) }))).toFile(folder + name);
const saveText = (name, content) => writeFileSync(folder + name, content);

// A register with numeric cells, real dates and a title block.
await saveExcel("01_numeric_cells.xlsx", [
  [
    "Register",
    [
      ["Northwind Traders", "", "", "", "", "", "", ""],
      ["Printed", new Date(Date.UTC(2026, 10, 3)), "", "", "", "", "", ""],
      [""],
      ["No.", "Asset", "Brand", "Serial No.", "CPU", "RAM (GB)", "SSD (GB)", "Screen (in)", "Purchased"],
      [1, "Latitude 7440", "Dell", "4KD82N3", "i7-1365U", 16, 512, 14, new Date(Date.UTC(2024, 1, 5))],
      [2, "ThinkPad X1 Carbon Gen 11", "Lenovo", "PF4A1B2C", "i5-1335U", 32, 1024, 14, new Date(Date.UTC(2024, 4, 9))],
      [3, "OptiPlex 7010", "Dell", "8HJ21M3", "i5-13500", 8, 256, "", new Date(Date.UTC(2023, 8, 1))],
    ],
  ],
]);

// Several sheets: only two hold computers.
await saveExcel("02_many_sheets.xlsx", [
  ["READ ME", split("Ask Minh before editing\nLast update: May")],
  [
    "Laptops",
    split(`Hostname|Machine|Service Tag|Specs
SYD-LT-001|Dell Latitude 5540|7XQ91P3|i5-1345U, 16GB, 512GB NVMe, 15.6"
SYD-LT-002|HP ProBook 450 G10|5CD3280KLM|i7-1355U, 16GB, 1TB SSD, 15.6"`),
  ],
  [
    "Servers",
    split(`Server|Vendor|S/N|Processors|Memory|Disks
PowerEdge R650|Dell|BX71M93|2x Xeon Gold 6338|512GB|6x 1.92TB SSD RAID 10
ProLiant DL360 Gen10|HPE|CZ20410AB7|Xeon Silver 4210R|128 GB|2 x 480GB SSD`),
  ],
  ["Phone list", split("Name|Extension\nSarah|201\nTom|202\nMai|203")],
]);

// One asset per block of label/value lines.
saveText(
  "03_label_blocks.csv",
  `Device:,Dell Latitude 5430
Serial:,6GH72K3
CPU:,i5-1245U
RAM:,16GB
Disk:,512GB SSD

Device:,HP EliteDesk 800 G9
Serial:,8CC3190XYZ
CPU:,i7-13700
RAM:,32GB
Disk:,1TB SSD
`,
);

// Semicolons, decimal commas and German headers.
saveText(
  "04_german.csv",
  `Gerätetyp;Hersteller;Modell;Seriennummer;Prozessor;Arbeitsspeicher;Festplatte;Bildschirm
Notebook;Lenovo;ThinkPad L14 Gen 4;PF4XK2L9;Ryzen 5 PRO 7530U;16 GB;512 GB SSD;14,0 Zoll
Notebook;HP;EliteBook 650 G10;5CG3312QWE;i5-1335U;8 GB;256 GB SSD;15,6 Zoll
Server;Dell;PowerEdge T350;9KL31T3;Xeon E-2314;32 GB;2 x 2 TB HDD;
`,
);

saveText(
  "05_vietnamese.csv",
  `DANH SÁCH THIẾT BỊ CÔNG TY,,,,,,
,,,,,,
STT,Loại máy,Tên máy,Số seri,Cấu hình,Màn hình,Người dùng
1,Máy tính xách tay,Asus ExpertBook B1400,M8NXCV12345,i5-1135G7/8GB/512GB SSD,14 inch,Nguyễn Văn An
2,Máy tính để bàn,HP ProDesk 400 G7,4CE1230QRS,i5-10500/16GB/1TB HDD,,Trần Thị Bình
3,Màn hình,Dell P2422H,CN0ABC12345,,24 inch,Trần Thị Bình
4,Máy chủ,Dell PowerEdge R750,FQ81ZT3,2x Xeon Silver 4314/256GB/4x 960GB SSD,,Phòng máy
Tổng cộng,4,,,,,
`,
);

saveText(
  "06_not_only_computers.csv",
  `Item,Serial,Notes
Dell Latitude 5420 i7 16GB,3JD82N3,
Logitech MX Keys keyboard,2143LZ0ABC8,
Dell U2723QE 27in monitor,CN0D12345,
HP LaserJet Pro M404dn,PHB1234567,
Cisco Catalyst 9200L switch,JAE24120ABC,
iPhone 14 128GB,F2LXK1ABCD,
iPad Air 5th gen 64GB,DMPXK2ABCD,
Lenovo ThinkPad USB-C Dock,ZKW1234567,
APC Smart-UPS 1500,AS2012345678,
Synology DS920+ NAS,2040PDN123456,
Raspberry Pi 4 Model B 8GB,10000000abcd1234,
`,
);

saveText(
  "07_messy_values.csv",
  `type,make,model no,SERIAL#,proc,mem,hd,scrn
LAPTOP,DELL INC.,LATITUDE 5520,ABC1D23,INTEL(R) CORE(TM) I7-1185G7 @ 3.00GHZ,16384MB,0.5TB,15.6''
lap top,Hewlett-Packard,EliteBook 830 G7,5CG0987ZZZ,i5 10310U,16 gig,256 gigs ssd,"13,3"""
nb,lenovo,ThinkPad E15,pf2ab34c,AMD Ryzen 7 4700U,2x8GB,512 GB M.2 NVMe,15.6-inch
tower,Dell,Precision 3650,ABC1D23,Xeon W-1350,64 GB DDR4,512GB SSD + 2TB HDD,none
MacBook,Apple,MacBook Pro 16,C02ZK1ABMD6T,M1 Max,64,1000GB,16.2
Laptop,Acer,TravelMate P2,unknown,i3-1115G4,4GB,128GB eMMC,14in
`,
);

// Extra comma-filled columns, tabs as the separator, columns in an odd order.
saveText(
  "08_tabs_odd_order.tsv.csv",
  `Screen\tDisk\tMem\tChip\tTag no\tS/N\tWhat is it
13.6\t256GB\t8GB\tApple M2\tIT-0091\tFVFJ12ABQ6L4\tMacBook Air
14.2\t1TB\t18GB\tApple M3 Pro\tIT-0092\tC02J9ABCMD6R\tMacBook Pro 14
24\t512GB\t16GB\tApple M3\tIT-0093\tC02K8XYZQ6X4\tiMac 24
`,
);

saveText(
  "09_one_column.csv",
  `Equipment
"Lenovo ThinkPad T480s, i5-8350U, 8GB RAM, 256GB SSD, 14"", SN: PC0ZX1AB"
HP Z4 G4 workstation - Xeon W-2133 - 32GB - 1TB NVMe - S/N MXL0123ABC
Dell PowerEdge R640 | 2x Xeon Gold 5218 | 192GB | 8x 1.2TB SAS | SN: 7HG2X13
Microsoft Surface Pro 9 i5 8GB 256GB 13in serial 012345678901
`,
);

saveText("10_header_only.csv", "Type,Make,Model,Serial,CPU,RAM,Storage,Screen\n");
saveText("11_not_assets.csv", "Employee,Department,Salary band\nAn,Sales,B\nBinh,Finance,C\nChi,Sales,A\n");

saveText(
  "12_french.csv",
  `Type;Fabricant;Modèle;N° de série;Processeur;Mémoire;Stockage;Écran
Portable;Dell;Latitude 5440;9KX2P44;i5-1335U;16 Go;512 Go SSD;14 pouces
Serveur;HPE;ProLiant ML350 Gen10;CZ22310XYZ;Xeon Silver 4208;64 Go;2 To HDD;
`,
);
