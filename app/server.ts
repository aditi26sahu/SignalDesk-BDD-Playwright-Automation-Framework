import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

type Event = { actor: string; action: string };
const rooms = new Map<string, Event[]>([["demo", []]]);
const users = ["Mira", "Dev", "Observer"];
const html = readFileSync(new URL("./index.html", import.meta.url));

createServer(async (req, res) => {
  const { pathname } = new URL(req.url!, "http://localhost");
  res.setHeader("Cache-Control", "no-store");
  if (pathname === "/") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(html);
  }
  const reply = (status: number, data: unknown) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  };
  if (pathname === "/rooms" && req.method === "POST") {
    const id = randomUUID();
    rooms.set(id, []);
    return reply(201, { id });
  }
  const id = pathname.split("/")[2] ?? "";
  const log = rooms.get(id);
  if (!log || pathname !== "/rooms/" + id) return reply(404, "Unknown drill");
  if (req.method === "DELETE" && id !== "demo") {
    rooms.delete(id);
    return reply(200, "Deleted");
  }
  const snapshot = () => ({
    version: log.length,
    state: ["Open", "Claimed", "Resolved"][log.length],
    owner: log[0]?.actor ?? null,
    log,
  });
  if (req.method === "GET") return reply(200, snapshot());
  if (req.method !== "POST") return reply(405, "Unsupported method");
  const actor = req.headers["x-actor"];
  if (typeof actor !== "string" || !users.includes(actor))
    return reply(401, "Unknown actor");
  if (actor === "Observer") return reply(403, "Read only");
  let raw = "";
  for await (const chunk of req) raw += chunk;
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return reply(400, "Invalid JSON");
  }
  const { action, version } = body ?? {};
  if (!["claim", "resolve"].includes(action) || !Number.isInteger(version))
    return reply(400, "Invalid command");
  // A synchronous compare-and-append within this single Node process.
  if (version !== log.length) return reply(409, "Refresh required");
  if (action !== ["claim", "resolve"][log.length])
    return reply(422, "Invalid transition");
  if (action === "resolve" && log[0]?.actor !== actor)
    return reply(403, "Owner only");
  log.push({ actor, action });
  reply(200, snapshot());
}).listen(4173, "127.0.0.1");
