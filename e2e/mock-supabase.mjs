// Kleiner Nachbau der Supabase-API (Auth + REST) für UI-Tests ohne echte Datenbank.
// Deckt genau die Abfragen ab, die die App stellt. Rechte prüft hier niemand –
// die werden in supabase/tests gegen echtes Postgres getestet.
import http from "node:http";

const PORT = Number(process.env.MOCK_PORT ?? 54321);
const YEAR = new Date().getFullYear();

const users = [
  ["11111111-1111-4111-8111-111111111111", "anna.muster@firma.ch", "Anna", "Muster"],
  ["22222222-2222-4222-8222-222222222222", "ben.keller@firma.ch", "Ben", "Keller"],
  ["33333333-3333-4333-8333-333333333333", "carla.schmid@firma.ch", "Carla", "Schmid"],
  ["44444444-4444-4444-8444-444444444444", "david.huber@firma.ch", "David", "Huber"],
  ["55555555-5555-4555-8555-555555555555", "elena.meier@firma.ch", "Elena", "Meier"],
  ["66666666-6666-4666-8666-666666666666", "fabio.rossi@firma.ch", "Fabio", "Rossi"],
];
export const ME = process.env.MOCK_USER ?? users[0][0];
const DEPT = "d0000000-0000-4000-8000-000000000001";

const db = {
  profiles: users.map(([id, email, first_name, last_name]) => ({ id, email, first_name, last_name })),
  departments: [
    { id: DEPT, name: "Projektmanagement Schweiz", created_by: users[0][0], max_percent: 100, auto_reset: false,
      current_year: YEAR, invite_domain: "firma.ch", created_at: new Date().toISOString() },
  ],
  department_members: users.map(([id], i) => ({
    department_id: DEPT, user_id: id, role: i === 0 ? "owner" : i === 1 ? "admin" : "member",
    team_lead: i === 0 ? null : i < 4 ? "Anna Muster" : "Ben Keller",
    org_unit: i % 2 ? "PM Industrie" : "PM Infrastruktur", joined_at: new Date().toISOString(),
  })),
  invitations: [
    { id: "i1", department_id: DEPT, email: "gina.weber@firma.ch", role: "member", created_at: new Date().toISOString() },
  ],
  capacities: [],
};
const seed = [
  [80, 80, 90, 100, 100, 90, 60, 50, 80, 90, 100, 70],
  [50, 60, 60, 70, 80, 80, 40, 40, 70, 70, 60, 50],
  [100, 100, 100, 90, 80, 60, 30, 30, 50, 60, 60, 40],
  [30, 40, 50, 50, 60, 70, 70, 60, 80, 80, 90, 90],
  [70, 70, 80, 80, 90, 100, 50, 40, 60, 70, 70, 60],
  [0, 0, 20, 40, 60, 80, 80, 60, 50, 40, 30, 20],
];
users.forEach(([id], u) =>
  seed[u].forEach((percent, m) => {
    db.capacities.push({ department_id: DEPT, user_id: id, year: YEAR, month: m + 1, percent });
    db.capacities.push({ department_id: DEPT, user_id: id, year: YEAR - 1, month: m + 1, percent: Math.max(0, percent - 20) });
  }),
);

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
export function makeToken(sub = ME) {
  const email = db.profiles.find((p) => p.id === sub)?.email;
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub, email, role: "authenticated", aud: "authenticated", iat: now, exp: now + 86400, session_id: "s1", aal: "aal1" })}.c2ln`;
}

function parseFilters(params) {
  const filters = [];
  for (const [k, v] of params) {
    if (["select", "order", "limit", "on_conflict", "columns"].includes(k)) continue;
    const [op, ...rest] = v.split(".");
    const val = rest.join(".");
    filters.push((row) => {
      const x = row[k];
      if (op === "eq") return String(x) === val;
      if (op === "lt") return Number(x) < Number(val);
      if (op === "in") return val.replace(/[()"]/g, "").split(",").includes(String(x));
      return true;
    });
  }
  return (row) => filters.every((f) => f(row));
}

function shape(table, rows, select) {
  return rows.map((r) => {
    const out = { ...r };
    if (table === "department_members" && select.includes("department:departments")) {
      const d = db.departments.find((x) => x.id === r.department_id);
      out.department = d && { ...d, department_members: [{ count: db.department_members.filter((m) => m.department_id === d.id).length }] };
    }
    if (table === "department_members" && select.includes("profile:profiles")) {
      out.profile = db.profiles.find((p) => p.id === r.user_id);
    }
    return out;
  }).filter((r) => !(table === "department_members" && select.includes("department:departments") && !r.department));
}

function rpc(name, body) {
  if (name === "accept_my_invitations") return 0;
  if (name === "ensure_current_year") return db.departments.find((d) => d.id === body.dept)?.current_year ?? YEAR;
  if (name === "create_department") {
    const id = crypto.randomUUID();
    db.departments.push({ id, name: body.dept_name, created_by: ME, max_percent: 100, auto_reset: false, current_year: YEAR, invite_domain: "firma.ch", created_at: new Date().toISOString() });
    db.department_members.push({ department_id: id, user_id: ME, role: "owner", team_lead: null, org_unit: null, joined_at: new Date().toISOString() });
    return id;
  }
  if (name === "start_new_year") {
    const d = db.departments.find((x) => x.id === body.dept);
    d.current_year += 1;
    return d.current_year;
  }
  if (name === "transfer_ownership") return null;
  return null;
}

const KEYS = { capacities: ["department_id", "user_id", "year", "month"], department_members: ["department_id", "user_id"] };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  let body = "";
  for await (const c of req) body += c;
  const json = body ? JSON.parse(body) : null;
  const send = (status, data, headers = {}) => {
    res.writeHead(status, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*", "Access-Control-Expose-Headers": "*", ...headers });
    res.end(data === undefined ? "" : JSON.stringify(data));
  };
  if (req.method === "OPTIONS") return send(204);
  if (process.env.MOCK_LOG) console.log(req.method, url.pathname + url.search, body.slice(0, 200));

  if (url.pathname === "/auth/v1/user") {
    const token = (req.headers.authorization ?? "").replace("Bearer ", "");
    const sub = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString() || "{}").sub;
    const p = db.profiles.find((x) => x.id === sub);
    if (!p) return send(401, { message: "invalid" });
    return send(200, { id: p.id, email: p.email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() });
  }
  if (url.pathname === "/auth/v1/.well-known/jwks.json") return send(200, { keys: [] });
  if (url.pathname.startsWith("/auth/v1/logout")) return send(204);
  if (url.pathname.startsWith("/auth/v1/")) return send(200, {});

  const m = url.pathname.match(/^\/rest\/v1\/(rpc\/)?(\w+)$/);
  if (!m) return send(404, { message: "not found" });
  if (m[1]) return send(200, rpc(m[2], json ?? {}));

  const table = m[2];
  const rows = db[table];
  if (!rows) return send(404, { message: "unknown table" });
  const match = parseFilters(url.searchParams);
  const single = (req.headers.accept ?? "").includes("vnd.pgrst.object");
  const select = url.searchParams.get("select") ?? "*";

  if (req.method === "GET" || req.method === "HEAD") {
    let result = shape(table, rows.filter(match), select);
    const order = url.searchParams.get("order");
    if (order) {
      const [col, dir] = order.split(".");
      result.sort((a, b) => (a[col] > b[col] ? 1 : -1) * (dir === "desc" ? -1 : 1));
    }
    if (single) return result.length === 1 ? send(200, result[0]) : send(406, { message: "not single" });
    return send(200, result, { "Content-Range": `0-${result.length - 1}/${result.length}` });
  }
  if (req.method === "POST") {
    const items = Array.isArray(json) ? json : [json];
    for (const item of items) {
      const keys = KEYS[table];
      const existing = keys && rows.find((r) => keys.every((k) => String(r[k]) === String(item[k])));
      if (existing) Object.assign(existing, item);
      else rows.push({ id: crypto.randomUUID(), created_at: new Date().toISOString(), ...item });
    }
    return send(201, undefined);
  }
  if (req.method === "PATCH") {
    const hit = rows.filter(match);
    hit.forEach((r) => Object.assign(r, json));
    return send(204, undefined, { "Content-Range": `*/${hit.length}` });
  }
  if (req.method === "DELETE") {
    const hit = rows.filter(match);
    db[table] = rows.filter((r) => !hit.includes(r));
    return send(204, undefined, { "Content-Range": `*/${hit.length}` });
  }
  send(405, { message: "method" });
});

server.listen(PORT, () => console.log(`mock supabase on :${PORT} as ${ME}`));
