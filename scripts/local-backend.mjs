import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
const cli = ["node_modules/supabase/dist/supabase.js"];
const redact = (s) =>
  s
    .split("\n")
    .map((line) =>
      /secret|password|anon|jwt|token|postgres(ql)?:\/\//i.test(line)
        ? "[configuration line hidden]"
        : line.replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, "[token hidden]"),
    )
    .join("\n");
if (existsSync(".env.local")) {
  process.loadEnvFile(".env.local");
  if (process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:55321")
    throw Error(
      "Existing non-local configuration was preserved. Use a separate checkout for a local backend.",
    );
}
console.log(
  "Starting the isolated Carter local backend on ports 55321-55324. Other project containers are not changed.",
);
const child = spawn(
  process.execPath,
  [
    ...cli,
    "start",
    "--exclude",
    "realtime,imgproxy,studio,edge-runtime,logflare,vector,supavisor,postgres-meta",
  ],
  { stdio: ["ignore", "pipe", "pipe"] },
);
let output = "";
child.stdout.on("data", (d) => (output += d));
child.stderr.on("data", (d) => (output += d));
const timer = setInterval(
  () =>
    console.log(
      "Local backend setup is still running; service images may be downloading.",
    ),
  30000,
);
const code = await new Promise((resolve) => {
  child.on("close", resolve);
  child.on("error", () => resolve(1));
});
clearInterval(timer);
if (code !== 0) {
  console.error(redact(output).slice(-10000));
  process.exit(1);
}
const status = spawnSync(
  process.execPath,
  [...cli, "status", "--output", "json"],
  { encoding: "utf8" },
);
if (status.status !== 0)
  throw Error("Local services started, but status could not be read.");
let info;
try {
  info = JSON.parse(status.stdout);
} catch {
  const a = status.stdout.indexOf("{"),
    b = status.stdout.lastIndexOf("}");
  info = JSON.parse(status.stdout.slice(a, b + 1));
}
const values = [];
function walk(obj, path = []) {
  for (const [k, v] of Object.entries(obj || {})) {
    if (typeof v === "string")
      values.push({ key: [...path, k].join("."), value: v });
    else if (v && typeof v === "object") walk(v, [...path, k]);
  }
}
walk(info);
let anon, service;
for (const item of values) {
  try {
    const payload = JSON.parse(
      Buffer.from(item.value.split(".")[1] || "", "base64url").toString(),
    );
    if (payload.role === "anon") anon = item.value;
    if (payload.role === "service_role") service = item.value;
  } catch {}
  if (item.value.startsWith("sb_publishable_") && !anon) anon = item.value;
  if (item.value.startsWith("sb_secret_") && !service) service = item.value;
}
if (!anon || !service) {
  console.error(
    "Could not identify API keys. Available status field names:",
    values.map((x) => x.key).join(", "),
  );
  process.exit(1);
}
const entries = {
  NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3000",
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:55321",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: anon,
  SUPABASE_SERVICE_ROLE_KEY: service,
  DEMO_ADMIN_PASSWORD:
    process.env.DEMO_ADMIN_PASSWORD || randomBytes(18).toString("base64url"),
  DEMO_STUDENT_PASSWORD:
    process.env.DEMO_STUDENT_PASSWORD || randomBytes(18).toString("base64url"),
  CRON_SECRET: process.env.CRON_SECRET || randomBytes(24).toString("base64url"),
};
let env = existsSync(".env.local")
  ? readFileSync(".env.local", "utf8")
  : readFileSync(".env.example", "utf8");
for (const [key, value] of Object.entries(entries)) {
  const re = new RegExp(`^${key}=.*$`, "m");
  env = re.test(env)
    ? env.replace(re, `${key}=${value}`)
    : env + `\n${key}=${value}\n`;
}
writeFileSync(".env.local", env, { mode: 0o600 });
console.log(
  "Local Supabase is ready. Connection values and generated development passwords were saved to ignored .env.local; no secrets were printed.",
);

for (const script of ["scripts/seed-users.mjs", "scripts/seed-assets.mjs"]) {
  const result = spawnSync(
    process.execPath,
    ["--env-file=.env.local", script],
    { encoding: "utf8" },
  );
  if (result.status !== 0) {
    console.error(redact(result.stderr || "Local seed failed."));
    process.exit(1);
  }
  console.log(redact(result.stdout).trim());
}
console.log(
  "Development accounts and private study assets are ready. Open /login and use the passwords saved in .env.local.",
);

writeFileSync(
  "LOCAL-ACCOUNTS.private.md",
  `# Local development accounts

These accounts belong only to the isolated local Carter Supabase project.

Login: http://127.0.0.1:3000/login

Teacher email: teacher@example.com
Teacher password: ${entries.DEMO_ADMIN_PASSWORD}

Student email: student@example.com
Student password: ${entries.DEMO_STUDENT_PASSWORD}

Keep Docker running. These are not production credentials.
`,
  { mode: 0o600 },
);
console.log(
  "Private local login details saved to ignored LOCAL-ACCOUNTS.private.md.",
);
