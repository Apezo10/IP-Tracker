import { execFile } from "node:child_process";
import { networkInterfaces } from "node:os";
import { promisify } from "node:util";
import { assertAllowedPrivateCidr } from "@ip-tracker/shared";

const execFileAsync = promisify(execFile);

export interface NetworkAdapter {
  id: string;
  name: string;
  address: string;
  cidr: string;
  family: "IPv4";
  warning?: string;
}

export interface ScanDevice {
  ip: string;
  mac?: string;
  hostname?: string;
  manufacturer?: string;
  openPorts: number[];
}

export function listAdapters(): NetworkAdapter[] {
  const adapters: NetworkAdapter[] = [];
  for (const [name, infos] of Object.entries(networkInterfaces())) {
    for (const info of infos ?? []) {
      if (info.family !== "IPv4" || info.internal || !info.cidr) continue;
      const warning = /vpn|virtual|vmware|virtualbox|docker|tailscale|wireguard/i.test(name)
        ? "Virtual or VPN adapter; results may be limited."
        : undefined;
      adapters.push({ id: `${name}:${info.address}`, name, address: info.address, cidr: info.cidr, family: "IPv4", warning });
    }
  }
  return adapters;
}

export async function scanPrivateRange(cidr: string, ports = defaultPorts): Promise<ScanDevice[]> {
  assertAllowedPrivateCidr(cidr);
  const candidates = enumerateSmallRange(cidr).slice(0, 254);
  await Promise.allSettled(candidates.map((ip) => ping(ip)));
  const arpRows = await readArpTable();
  const devices = await Promise.all(
    arpRows.map(async (row) => ({
      ...row,
      hostname: await reverseLookup(row.ip),
      manufacturer: lookupOui(row.mac),
      openPorts: await scanCommonPorts(row.ip, ports)
    }))
  );
  return devices;
}

export const defaultPorts = [22, 53, 80, 135, 139, 443, 445, 548, 631, 3389, 5000, 5900, 8000, 8080, 9100];

async function ping(ip: string) {
  const args = process.platform === "win32" ? ["-n", "1", "-w", "750", ip] : ["-c", "1", "-W", "1", ip];
  try {
    await execFileAsync("ping", args, { timeout: 1500 });
  } catch {
    // Devices may block ICMP; ARP and port checks can still reveal them.
  }
}

async function readArpTable(): Promise<Array<{ ip: string; mac?: string }>> {
  try {
    const { stdout } = await execFileAsync("arp", ["-a"], { timeout: 3000 });
    const rows: Array<{ ip: string; mac?: string }> = [];
    const regex = /(\d{1,3}(?:\.\d{1,3}){3})\s+([0-9a-f:-]{11,17})/gi;
    for (const match of stdout.matchAll(regex)) {
      rows.push({ ip: match[1], mac: match[2].replaceAll("-", ":").toUpperCase() });
    }
    return dedupe(rows);
  } catch {
    return [];
  }
}

async function reverseLookup(ip: string): Promise<string | undefined> {
  try {
    const dns = await import("node:dns/promises");
    const names = await dns.reverse(ip);
    return names[0];
  } catch {
    return undefined;
  }
}

async function scanCommonPorts(ip: string, ports: number[]): Promise<number[]> {
  const checks = ports.map((port) => checkPort(ip, port));
  const results = await Promise.all(checks);
  return results.filter((port): port is number => typeof port === "number");
}

function checkPort(ip: string, port: number): Promise<number | undefined> {
  return new Promise((resolve) => {
    import("node:net").then((net) => {
      const socket = new net.Socket();
      socket.setTimeout(500);
      socket.once("connect", () => {
        socket.destroy();
        resolve(port);
      });
      socket.once("timeout", () => {
        socket.destroy();
        resolve(undefined);
      });
      socket.once("error", () => resolve(undefined));
      socket.connect(port, ip);
    });
  });
}

function enumerateSmallRange(cidr: string): string[] {
  const [baseIp, prefixText] = cidr.split("/");
  const prefix = Number(prefixText);
  if (prefix < 24) return [];
  const base = baseIp.split(".").map(Number);
  const prefixBase = base.slice(0, 3).join(".");
  return Array.from({ length: 254 }, (_, index) => `${prefixBase}.${index + 1}`);
}

function dedupe(rows: Array<{ ip: string; mac?: string }>) {
  return [...new Map(rows.map((row) => [row.ip, row])).values()];
}

function lookupOui(mac?: string) {
  if (!mac) return undefined;
  const prefix = mac.split(":").slice(0, 3).join(":");
  return localOui[prefix];
}

const localOui: Record<string, string> = {
  "00:1A:11": "Google",
  "3C:22:FB": "Apple",
  "F4:F5:D8": "Google",
  "B8:27:EB": "Raspberry Pi Foundation",
  "DC:A6:32": "Raspberry Pi Trading",
  "00:15:5D": "Microsoft",
  "00:50:56": "VMware",
  "AC:DE:48": "Private/Randomized MAC"
};
