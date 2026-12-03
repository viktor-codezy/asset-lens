// Rebuilds sample 1 from its screenshots: pnpm --filter @asset-lens/extraction-engine fixtures
import writeExcelFile from "write-excel-file/node";

const main = `Acme Logistics Pty Ltd - IT Asset Register
Exported by: K. Brown  /  03/09/2026

Device Type|Make|Model Name|S/N|Processor|Memory|HDD/SSD|Display|Assigned To|Location
Laptop|Dell|Latitude 5420|7HKQ2M3|Intel Core i7-1185G7|16GB|512GB SSD|14"|Sarah Lee|Sydney
laptop|Lenovo|ThinkPad T14 Gen 3|PF3XA9B1|i5-1245U|16 GB|256 GB NVMe|14 inch|Tom Nguyen|Sydney
Notebook|Apple|MacBook Pro 14 (2023)|C02FK8ZTMD6R|Apple M2 Pro|32GB|1TB|14.2in|Priya Shah|Melbourne
Laptop|HP|EliteBook 840 G8|5CG1234XYZ|Core i5 11th gen|8gb|256GB|14|Ben Carter|Brisbane
Desktop PC|Dell|OptiPlex 7090|9JZL5N2|Intel i7-10700|32768 MB|1 TB HDD|N/A|Reception|Sydney
Desktop|HP|ProDesk 400 G7|4CE0471ABC|i5-10500|16GB|512 GB SSD||Warehouse kiosk|Brisbane
Workstation|Lenovo|ThinkStation P360|S1GH77QX|Intel Xeon W-1350|64GB|2x 1TB SSD|-|CAD team|Melbourne
Server|Dell|PowerEdge R740|GTR4X93|2 x Xeon Silver 4210|256 GB|4 x 1.92TB SSD (RAID 5)|n/a||Sydney DC
Rack Server|HPE|ProLiant DL380 Gen10|CZJ93805KL|2x Intel Xeon Gold 6230|384GB|8x 2.4TB SAS|||Sydney DC
server|Lenovo|ThinkSystem SR650|J30091AB|Xeon Silver 4314|128 GB|2 TB|||Melbourne comms room
Laptop|Microsoft|Surface Laptop 5|0F1234567890|i7-1255U|16GB|512GB|13.5"|Mia Rossi|Sydney
Laptop|Dell|XPS 15 9520|3XQ9PK3|i9-12900HK|32 GB|1TB SSD|15.6 inch|Jack Wilson|Sydney
Mini PC|Intel|NUC 11 Pro|G6TV1100ZZ|i5-1135G7|8 GB|256GB SSD||Meeting room 2|Brisbane
Laptop|Apple|MacBook Air M2|FVFHK2Q1Q6L4|Apple M2|8GB|256GB|13.6"|Leo Park|Melbourne
Desktop|Apple|iMac 24-inch|C02DW1ABQ6X4|Apple M1|16GB|512GB SSD|24-inch|Design team|Sydney

TOTAL|||||||||15`;
const old = `old list - check with Kevin before deleting!!

Serial|Equipment|CPU / RAM / Disk|Screen
8RTQ3L2|Dell Latitude 7400 laptop|i5-8365U / 8GB / 256GB|14in
PC0X7Y8Z|Lenovo ThinkCentre M720q|i5-9500T / 16GB / 512GB SSD|
MXL9876ABC|HP Z2 G5 Tower Workstation|Xeon W-1270 / 64GB / 1TB|
2ZK4WD2|Dell PowerEdge T340 server|Xeon E-2224 / 32GB / 2x 4TB HDD|`;

const toRows = (text) =>
  text.split("\n").map((line) => line.split("|").map((value) => (value ? { value, type: String } : null)));
const output = new URL("../../../fixtures/sample_assets_1_recreated.xlsx", import.meta.url).pathname;
await writeExcelFile([
  { data: toRows(main), sheet: "Assets" },
  { data: toRows(old), sheet: "Sheet1 (2)" },
]).toFile(output);
