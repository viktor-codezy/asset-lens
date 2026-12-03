import type { AssetType, StorageDrive } from "./domain.interfaces";
import { COMPUTER_TYPES, UNDECIDED_TYPES } from "./domain.constants";

export function isComputerType(assetType: AssetType): boolean | null {
  if (UNDECIDED_TYPES.includes(assetType)) return null;
  return COMPUTER_TYPES.includes(assetType);
}

export function formatCapacity(capacityGb: number): string {
  if (capacityGb < 1000) return `${capacityGb} GB`;
  // 1024 and 2048 are binary terabytes; 1920 is the usual decimal SSD size.
  const divisor = capacityGb % 1024 === 0 ? 1024 : 1000;
  return `${Number((capacityGb / divisor).toFixed(2))} TB`;
}

export function formatDrive(drive: StorageDrive): string {
  const quantity = drive.driveQuantity > 1 ? `${drive.driveQuantity} x ` : "";
  const driveType =
    drive.driveType === "unknown"
      ? ""
      : ` ${drive.driveType === "nvme" ? "NVMe" : drive.driveType === "emmc" ? "eMMC" : drive.driveType.toUpperCase()}`;
  const raid = drive.raidLevel ? ` (${drive.raidLevel})` : "";
  return `${quantity}${formatCapacity(drive.capacityGb)}${driveType}${raid}`;
}

export function formatStorage(drives: StorageDrive[]): string {
  return drives.map(formatDrive).join(" + ");
}
