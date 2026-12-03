import { wholeWords } from "./text";
import type { AssetType } from "@asset-lens/contracts";
import type { ProductLine } from "./value.interfaces";

export const BRANDS: readonly [name: string, pattern: RegExp][] = [
  ["HPE", /\b(?:hpe|hewlett[ -]packard enterprise)\b/i],
  ["HP", /\b(?:hp|hewlett[ -]packard)\b/i],
  ["Dell", /\bdell(?: emc| inc\.?)?\b/i],
  ["Lenovo", /\blenovo\b/i],
  ["Apple", /\bapple\b/i],
  ["Microsoft", /\b(?:microsoft|msft)\b/i],
  ["ASUS", /\basus\b/i],
  ["Acer", /\bacer\b/i],
  ["Intel", /\bintel\b/i],
  ["Samsung", /\bsamsung\b/i],
  ["LG", /\blg\b/i],
  ["MSI", /\bmsi\b/i],
  ["Toshiba", /\b(?:toshiba|dynabook)\b/i],
  ["Fujitsu", /\bfujitsu\b/i],
  ["Panasonic", /\bpanasonic\b/i],
  ["Huawei", /\bhuawei\b/i],
  ["Razer", /\brazer\b/i],
  ["Framework", /\bframework\b/i],
  ["Gigabyte", /\bgigabyte\b/i],
  ["Supermicro", /\bsuper ?micro\b/i],
  ["Cisco", /\bcisco\b/i],
  ["IBM", /\bibm\b/i],
  ["Synology", /\bsynology\b/i],
  ["QNAP", /\bqnap\b/i],
  ["Logitech", /\blogitech\b/i],
  ["BenQ", /\bbenq\b/i],
  ["AOC", /\baoc\b/i],
  ["ViewSonic", /\bviewsonic\b/i],
  ["Philips", /\bphilips\b/i],
  ["Canon", /\bcanon\b/i],
  ["Epson", /\bepson\b/i],
  ["Brother", /\bbrother\b/i],
  ["Ubiquiti", /\b(?:ubiquiti|unifi)\b/i],
  ["Netgear", /\bnetgear\b/i],
  ["Google", /\bgoogle\b/i],
];

export const PRODUCT_LINES: readonly ProductLine[] = [
  { pattern: /\b(?:latitude|lat(?= ?\d{4})|xps|inspiron|vostro)\b/i, manufacturer: "Dell", assetType: "laptop" },
  {
    pattern: /\bprecision\b.*\btower\b|\bprecision ?(?:t\d|3[46]\d0|5[68]\d0|7[689]\d0)/i,
    manufacturer: "Dell",
    assetType: "workstation",
  },
  { pattern: /\bprecision\b/i, manufacturer: "Dell", assetType: "workstation" },
  { pattern: /\boptiplex\b/i, manufacturer: "Dell", assetType: "desktop" },
  { pattern: /\bpoweredge\b/i, manufacturer: "Dell", assetType: "server" },
  {
    pattern: /\b(?:elitebook|probook|zbook|pavilion|spectre|envy|omnibook)\b/i,
    manufacturer: "HP",
    assetType: "laptop",
  },
  { pattern: /\b(?:prodesk|elitedesk)\b/i, manufacturer: "HP", assetType: "desktop" },
  { pattern: /\bz[1-8] ?(?:g\d|tower|sff)\b/i, manufacturer: "HP", assetType: "workstation" },
  { pattern: /\bproliant\b/i, manufacturer: "HPE", assetType: "server" },
  { pattern: /\b(?:thinkpad|ideapad|thinkbook|yoga)\b/i, manufacturer: "Lenovo", assetType: "laptop" },
  { pattern: /\bthinkcentre\b/i, manufacturer: "Lenovo", assetType: "desktop" },
  { pattern: /\bthinkstation\b/i, manufacturer: "Lenovo", assetType: "workstation" },
  { pattern: /\bthinksystem\b/i, manufacturer: "Lenovo", assetType: "server" },
  { pattern: /\bthinkvision\b/i, manufacturer: "Lenovo", assetType: "monitor" },
  { pattern: /\bmac ?book\b/i, manufacturer: "Apple", assetType: "laptop" },
  { pattern: /\bimac\b/i, manufacturer: "Apple", assetType: "all_in_one" },
  { pattern: /\bmac ?mini\b/i, manufacturer: "Apple", assetType: "mini_pc" },
  { pattern: /\bmac (?:studio|pro)\b/i, manufacturer: "Apple", assetType: "workstation" },
  { pattern: /\bipad\b/i, manufacturer: "Apple", assetType: "tablet" },
  { pattern: /\biphone\b/i, manufacturer: "Apple", assetType: "phone" },
  { pattern: /\bsurface (?:laptop|book|pro)\b/i, manufacturer: "Microsoft", assetType: "laptop" },
  { pattern: /\bsurface go\b/i, manufacturer: "Microsoft", assetType: "tablet" },
  { pattern: /\bsurface studio\b/i, manufacturer: "Microsoft", assetType: "all_in_one" },
  { pattern: /\b(?:expertbook|zenbook|vivobook)\b/i, manufacturer: "ASUS", assetType: "laptop" },
  { pattern: /\b(?:travelmate|aspire|swift)\b/i, manufacturer: "Acer", assetType: "laptop" },
  { pattern: /\bveriton\b/i, manufacturer: "Acer", assetType: "desktop" },
  { pattern: /\bnuc\b/i, manufacturer: "Intel", assetType: "mini_pc" },
  { pattern: /\b(?:lifebook)\b/i, manufacturer: "Fujitsu", assetType: "laptop" },
  { pattern: /\bprimergy\b/i, manufacturer: "Fujitsu", assetType: "server" },
  { pattern: /\btoughbook\b/i, manufacturer: "Panasonic", assetType: "laptop" },
  { pattern: /\bultrasharp\b/i, manufacturer: "Dell", assetType: "monitor" },
  { pattern: /\bcatalyst\b/i, manufacturer: "Cisco", assetType: "network" },
  { pattern: /\braspberry pi\b/i, manufacturer: "Raspberry Pi", assetType: "mini_pc" },
  { pattern: /\blaserjet\b/i, manufacturer: "HP", assetType: "printer" },
];

/** Accessories come first: "laptop dock" is a dock, not a laptop. */
export const TYPE_WORDS: readonly [AssetType, RegExp][] = [
  [
    "peripheral",
    wholeWords(
      "keyboards?|mouse|mice|docks?|docking(?: station)?s?|headsets?|webcams?|chargers?|adapters?|cables?|speakers?|usb hub|laptop (?:bag|stand)s?|ups|bàn phím|chuột|tai nghe",
    ),
  ],
  ["monitor", wholeWords("monitors?|màn hình")],
  ["printer", wholeWords("printers?|scanners?|máy in")],
  ["network", wholeWords("switch(?:es)?|routers?|firewalls?|access points?")],
  ["phone", wholeWords("phones?|smartphones?|điện thoại")],
  ["nas", wholeWords("nas|storage (?:server|array)|san")],
  ["all_in_one", wholeWords("all[- ]in[- ]ones?|aio")],
  ["workstation", wholeWords("workstations?|máy trạm")],
  ["server", wholeWords("servers?|máy chủ")],
  ["laptop", wholeWords("laptops?|notebooks?|ultrabooks?|chromebooks?|2[- ]in[- ]1|máy tính xách tay|xách tay")],
  ["mini_pc", wholeWords("mini[- ]?pcs?|thin clients?")],
  ["tablet", wholeWords("tablets?")],
  ["desktop", wholeWords("desktops?(?: pcs?)?|pcs?|máy tính để bàn|máy bàn|computers?")],
];

export const CPU_CORE = [
  String.raw`core\s*ultra\s*[3579]?\s*\d{0,3}[a-z]{0,2}`,
  String.raw`(?:core\s*)?i[3579](?:[-\s]?\d{4,5}[a-z]{0,3}\d?)?(?:\s*\(?\d{1,2}(?:th|st|nd|rd)\s*gen\)?)?`,
  String.raw`xeon(?:\s*(?:platinum|gold|silver|bronze))?(?:\s*(?:[ewd]\d?)?[-\s]?\d{4,5}[a-z]{0,2}(?:\s*v\d)?)?`,
  String.raw`ryzen(?:\s*(?:threadripper|ai))?(?:\s*(?:pro\s*)?[3579])?(?:\s*pro)?(?:\s*[a-z]?\d{4}[a-z]{0,2})?`,
  String.raw`epyc(?:\s*\d{4}[a-z]?)?`,
  String.raw`(?:celeron|pentium|athlon)(?:\s*(?:gold|silver))?(?:\s*[a-z]?\d{4}[a-z]?)?`,
  String.raw`snapdragon(?:\s*x(?:\s*(?:elite|plus))?)?`,
  String.raw`m[1-5](?:\s*(?:pro|max|ultra))?(?!\s*(?:nvme|ssd|2280))`,
].join("|");

export const CPU_PATTERN = new RegExp(
  String.raw`(?:\b(\d)\s*x\s*)?\b(?:(?:intel|amd|apple|qualcomm)(?:\s*\(r\))?\s*)?(?:${CPU_CORE})(?![\w])`,
  "i",
);

export const GRAPHICS_PATTERN =
  /\b(?:nvidia|geforce|rtx|gtx|quadro|radeon)\b[\w\s-]*?(?:\d{3,4}(?:\s*(?:ti|super|xt|ada))?)(?:\s*\d{1,2}\s*gb)?\b/i;

export const OS_PATTERN =
  /\b(?:windows|win) ?(?:server ?\d{4}|\d{1,2}(?:\.\d)?)(?: ?(?:pro|home|enterprise))?\b|\b(?:ubuntu|macos|rhel|debian)(?: ?\d+(?:\.\d+)?)?\b/i;

export const SCREEN_PATTERN =
  /(?<![\w.])(\d{1,2}(?:[.,]\d{1,2})?)\s*-?\s*(?:"|''|”|″|inch(?:es)?\b|in\b(?!\s+(?:use|stock|storage))|inches\b)/i;

export const CENTIMETRE_PATTERN = /(?<![\w.])(\d{2}(?:[.,]\d{1,2})?)\s*cm\b/i;

export const CAPACITY_PATTERN =
  /(?<![\w.])(?:(\d{1,2})\s*[x×*]\s*)?(\d+(?:[.,]\d+)*)\s*(tb|gb|mb|gigabytes?|gigs?|terabytes?|g|t|go|mo|to(?=\s*(?:ssd|hdd|nvme|sas|$)))\b(?!\s*\/\s*s)/gi;

export const RAM_HINT = /^[\s\-:(]*(?:of\s+)?(?:lp)?(?:ddr\d?\w*|ram|memory|mem|unified|ecc)\b/i;

export const STORAGE_HINT =
  /^[\s\-:(]*(?:m\.?2\s+)?(?:(?:pcie|sata|sas|nvme)\s+)*(?:ssd|hdd|nvme|sas|sata|emmc|disk|drive|hard|storage|rom)\w*/i;

export const RAM_PREFIX = /(?:\bram|\bmemory|\bmem|\bddr\d\w*)[\s:=-]*$/i;

export const STORAGE_PREFIX = /(?:\bssd|\bhdd|\bnvme|\bdisk|\bstorage|\bdrive)[\s:=-]*$/i;

/** Numbers outside these limits are typing mistakes or belong to another column. */
export const MAX_RAM_GB = 100_000;

export const MAX_DRIVE_GB = 1_000_000;

export const LABELLED_SERIAL_PATTERN =
  /\b(?:s\/n|sn|serial(?: (?:no\.?|number))?|service tag)[:#\s]+([a-z0-9][a-z0-9-]{4,})/i;
