import express from "express";
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { getLocalConfig } from "./config.js";
import { LocalAuthState } from "./localAuth.js";
import { LocalStore } from "./storage/localStore.js";
import { listAdapters, scanPrivateRange } from "./scanner/adapters.js";
import { assertAllowedPrivateCidr, shouldWarnLargeRange, type DeviceRecord, type NetworkProfile } from "@ip-tracker/shared";

const config = getLocalConfig();
const auth = new LocalAuthState(config.authServerUrl);
let store: LocalStore | undefined;
let lockedAt: number | undefined;
let monitoringTimer: NodeJS.Timeout | undefined;

const app = express();
app.use(express.json());

app.post("/api/login", async (req, res) => {
  try {
    const user = await auth.login(req.body.email, req.body.password);
    store = new LocalStore(user.id);
    lockedAt = undefined;
    resumeMonitoring();
    res.json({ user });
  } catch (error) {
    res.status(401).json({ error: (error as Error).message });
  }
});

app.get("/api/session", (_req, res) => {
  const session = auth.getSession();
  res.json({ session, locked: Boolean(lockedAt) });
});

app.post("/api/lock", (_req, res) => {
  lockedAt = Date.now();
  res.json({ ok: true });
});

app.get("/api/adapters", (_req, res) => res.json(listAdapters()));

app.post("/api/authorized-use", (_req, res) => {
  requireStore().setSetting("authorizedUseAccepted", true);
  res.json({ ok: true });
});

app.get("/api/state", (_req, res) => {
  const db = requireStore();
  res.json({
    authorizedUseAccepted: db.getSetting<boolean>("authorizedUseAccepted") ?? false,
    profiles: db.listProfiles(),
    devices: db.listDevices(),
    monitoring: db.getSetting("monitoring") ?? { enabled: false, intervalSeconds: 60 },
    defaultTimeRange: "24h",
    alertMode: "in-app"
  });
});

app.post("/api/scan", async (req, res) => {
  try {
    const db = requireStore();
    const cidr = req.body.cidr as string;
    const profile = await performScan(db, cidr, req.body.adapterName ?? "Manual private range");
    db.setSetting("selectedNetwork", { cidr, adapterName: req.body.adapterName ?? "Manual private range" });
    res.json({ profile, devices: db.listDevices(profile.id), warning: shouldWarnLargeRange(cidr) ? "Large private range; scanning may be slow." : undefined });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
});

app.get("/api/monitoring", (_req, res) => {
  const db = requireStore();
  res.json(db.getSetting("monitoring") ?? { enabled: false, intervalSeconds: 60 });
});

app.post("/api/monitoring", (req, res) => {
  const db = requireStore();
  const intervalSeconds = Math.min(3600, Math.max(30, Number(req.body.intervalSeconds ?? 60)));
  const monitoring = {
    enabled: Boolean(req.body.enabled),
    intervalSeconds,
    cidr: req.body.cidr,
    adapterName: req.body.adapterName
  };
  if (monitoring.enabled) assertAllowedPrivateCidr(monitoring.cidr);
  db.setSetting("monitoring", monitoring);
  if (monitoring.enabled) db.setSetting("selectedNetwork", { cidr: monitoring.cidr, adapterName: monitoring.adapterName });
  resumeMonitoring();
  res.json(monitoring);
});

app.patch("/api/devices/:id", (req, res) => {
  const db = requireStore();
  const device = db.listDevices().find((candidate) => candidate.id === req.params.id);
  if (!device) return res.status(404).json({ error: "Device not found" });
  const updated = { ...device, label: req.body.label ?? device.label, notes: req.body.notes ?? device.notes, trustState: req.body.trustState ?? device.trustState };
  db.upsertDevice(updated);
  db.addEvent("device-edited", { label: updated.label, trustState: updated.trustState }, updated.networkProfileId, updated.id);
  res.json(updated);
});

app.post("/api/export/json", (req, res) => {
  try {
    const db = requireStore();
    const encrypted = encryptJson(db.exportSnapshot(), req.body.password);
    db.addEvent("export", { format: "json", passwordProtected: true });
    res.json(encrypted);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
});

app.get("/api/export/csv", (_req, res) => {
  const db = requireStore();
  const rows = db.listDevices();
  db.addEvent("export", { format: "csv", passwordProtected: true });
  const header = ["status", "trust_state", "label", "ip", "mac", "hostname", "manufacturer", "open_ports", "first_seen", "last_seen"];
  const body = rows.map((device) =>
    [device.status, device.trustState, device.label ?? "", device.ip, device.mac ?? "", device.hostname ?? "", device.manufacturer ?? "", device.openPorts.join(" "), device.firstSeen, device.lastSeen]
      .map((value) => `"${String(value).replaceAll('"', '""')}"`)
      .join(",")
  );
  res.type("text/csv").send([header.join(","), ...body].join("\n"));
});

app.post("/api/import/json", (req, res) => {
  try {
    const db = requireStore();
    const snapshot = decryptJson(req.body.backup, req.body.password);
    db.importSnapshot(snapshot);
    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
});

serveUi(app, "Local Monitor");

const server = createServer(app);
server.listen(config.port, "127.0.0.1", () => {
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : config.port;
  console.log(`Local Monitor listening on http://127.0.0.1:${port}`);
});

function requireStore() {
  const session = auth.getSession();
  if (!session) throw new Error("Remote auth session required");
  if (lockedAt) throw new Error("Local app is locked");
  if (!store) store = new LocalStore(session.user.id);
  return store;
}

function ensureProfile(db: LocalStore, adapterName: string, cidr: string): NetworkProfile {
  const id = `${adapterName}:${cidr}`;
  const existing = db.listProfiles().find((profile) => profile.id === id);
  if (existing) return existing;
  const profile: NetworkProfile = {
    id,
    name: adapterName,
    adapterName,
    subnetCidr: cidr,
    monitoringPaused: false,
    createdAt: new Date().toISOString()
  };
  db.upsertProfile(profile);
  return profile;
}

async function performScan(db: LocalStore, cidr: string, adapterName: string): Promise<NetworkProfile> {
  assertAllowedPrivateCidr(cidr);
  const profile = ensureProfile(db, adapterName, cidr);
  const scanned = await scanPrivateRange(cidr);
  const now = new Date().toISOString();
  const existingById = new Map(db.listDevices(profile.id).map((device) => [device.id, device]));
  for (const item of scanned) {
    const id = item.mac ? `${profile.id}:${item.mac}` : `${profile.id}:${item.ip}`;
    const previous = existingById.get(id);
    const newPorts = item.openPorts.filter((port) => !(previous?.openPorts ?? []).includes(port));
    const device: DeviceRecord = {
      id,
      networkProfileId: profile.id,
      status: "online",
      trustState: previous?.trustState ?? "unknown",
      label: previous?.label,
      notes: previous?.notes,
      ip: item.ip,
      mac: item.mac,
      hostname: item.hostname,
      manufacturer: item.manufacturer,
      openPorts: item.openPorts,
      firstSeen: previous?.firstSeen ?? now,
      lastSeen: now
    };
    db.upsertDevice(device);
    if (!previous) db.addEvent("first-seen", device, profile.id, id);
    if (newPorts.length) db.addEvent("new-open-port", { newPorts, device }, profile.id, id);
  }
  db.addEvent("scanner-started", { cidr, count: scanned.length }, profile.id);
  return profile;
}

function resumeMonitoring() {
  if (monitoringTimer) clearInterval(monitoringTimer);
  if (!store || lockedAt) return;
  const monitoring = store.getSetting<{ enabled: boolean; intervalSeconds: number; cidr?: string; adapterName?: string }>("monitoring");
  if (!monitoring?.enabled || !monitoring.cidr) return;
  const run = () => {
    if (!store || lockedAt) return;
    performScan(store, monitoring.cidr!, monitoring.adapterName ?? "Auto-selected adapter").catch((error) => {
      store?.addEvent("scanner-error", { message: (error as Error).message }, undefined);
    });
  };
  run();
  monitoringTimer = setInterval(run, monitoring.intervalSeconds * 1000);
}

function serveUi(appInstance: express.Express, title: string) {
  const distUi = join(process.cwd(), "dist-ui");
  if (existsSync(distUi)) {
    appInstance.use(express.static(distUi));
    appInstance.get("*", (_req, res) => res.sendFile(join(distUi, "index.html")));
  } else {
    appInstance.get("/", (_req, res) => {
      res
        .type("html")
        .send(`<!doctype html><title>${title}</title><div id="root"></div><script type="module" src="/src/ui/App.tsx"></script>`);
    });
  }
}

function encryptJson(data: unknown, password: string) {
  if (!password) throw new Error("Export password is required");
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = scryptSync(password, salt, 32);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(data), "utf8"), cipher.final()]);
  return {
    format: "ip-tracker-encrypted-json-v1",
    salt: salt.toString("base64url"),
    iv: iv.toString("base64url"),
    tag: cipher.getAuthTag().toString("base64url"),
    ciphertext: ciphertext.toString("base64url")
  };
}

function decryptJson(backup: { salt: string; iv: string; tag: string; ciphertext: string }, password: string) {
  if (!password) throw new Error("Import password is required");
  const key = scryptSync(password, Buffer.from(backup.salt, "base64url"), 32);
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(backup.iv, "base64url"));
  decipher.setAuthTag(Buffer.from(backup.tag, "base64url"));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(backup.ciphertext, "base64url")), decipher.final()]).toString("utf8"));
}
