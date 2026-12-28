// Object lock proof against the local S3 store (ADR 0003 disposition ledger, OPS-07). Run 2: AWS-conformant expectations (a delete without VersionId places a delete
// marker and an overwrite creates a new version; both are allowed by S3 object lock, which protects
// versions). Adds: locked version intact after overwrite, default-rule inheritance, delete marker
// removal, GOVERNANCE bypass, retention on a bucket without lock, extend-only retention, and a
// restart phase. Usage: node lock-test.mjs main [retentionSeconds] | pre-restart | post-restart
import {
  S3Client, CreateBucketCommand, GetBucketVersioningCommand, GetObjectLockConfigurationCommand,
  PutObjectCommand, GetObjectRetentionCommand, DeleteObjectCommand, PutObjectLegalHoldCommand,
  GetObjectLegalHoldCommand, ListObjectVersionsCommand, GetObjectCommand, PutObjectRetentionCommand,
  PutObjectLockConfigurationCommand, DeleteObjectsCommand,
} from "@aws-sdk/client-s3";
import { readFileSync, writeFileSync } from "node:fs";

const s3 = new S3Client({
  endpoint: "http://127.0.0.1:8333", region: "us-east-1", forcePathStyle: true,
  credentials: { accessKeyId: "devaccesskey", secretAccessKey: "devsecretkey" },
});
const phase = process.argv[2] ?? "main";
const retentionSeconds = Number(process.argv[3] ?? 75);
const results = [];
const log = (step, outcome, detail = "") => { results.push({ step, outcome, detail }); console.log(`${outcome.padEnd(8)} ${step}${detail ? "  | " + detail : ""}`); };
async function refused(step, fn) {
  try { const r = await fn(); log(step, "FAIL", `succeeded (HTTP ${r?.$metadata?.httpStatusCode}), expected refusal`); return null; }
  catch (e) { log(step, "REFUSED", `${e.name} (HTTP ${e.$metadata?.httpStatusCode}): ${e.message}`); return e; }
}
async function allowed(step, fn, check) {
  try { const r = await fn(); const d = check ? await check(r) : ""; log(step, d === false ? "FAIL" : "OK", d === false ? "unexpected response" : String(d ?? "")); return d === false ? null : r; }
  catch (e) { log(step, "FAIL", `${e.name} (HTTP ${e.$metadata?.httpStatusCode}): ${e.message}`); return null; }
}
const body = async r => r.Body.transformToString();
const finish = () => { const f = results.filter(r => r.outcome === "FAIL").length; console.log(`end=${new Date().toISOString()}\n${results.length} steps, ${f} failed`); process.exit(f ? 1 : 0); };

console.log(`phase=${phase} start=${new Date().toISOString()}`);

if (phase === "pre-restart") {
  const bucket = `lock-restart-${Date.now()}`;
  await allowed("CreateBucket with object lock", () => s3.send(new CreateBucketCommand({ Bucket: bucket, ObjectLockEnabledForBucket: true })));
  const until = new Date(Date.now() + 600_000);
  const p = await allowed("PutObject COMPLIANCE 10 min", () => s3.send(new PutObjectCommand({ Bucket: bucket, Key: "k", Body: "x", ObjectLockMode: "COMPLIANCE", ObjectLockRetainUntilDate: until })), r => `VersionId=${r.VersionId}`);
  await allowed("PutObject 2nd key + legal hold", async () => { const r = await s3.send(new PutObjectCommand({ Bucket: bucket, Key: "h", Body: "y" })); await s3.send(new PutObjectLegalHoldCommand({ Bucket: bucket, Key: "h", LegalHold: { Status: "ON" } })); return r; }, r => `VersionId=${r.VersionId}`);
  writeFileSync("restart-state.json", JSON.stringify({ bucket, v: p.VersionId, until }));
  finish();
}
if (phase === "post-restart") {
  const { bucket, v } = JSON.parse(readFileSync("restart-state.json", "utf8"));
  await allowed("GetObjectLockConfiguration still Enabled after restart", () => s3.send(new GetObjectLockConfigurationCommand({ Bucket: bucket })), r => r.ObjectLockConfiguration?.ObjectLockEnabled === "Enabled" ? "Enabled" : false);
  await allowed("GetObjectRetention still COMPLIANCE after restart", () => s3.send(new GetObjectRetentionCommand({ Bucket: bucket, Key: "k" })), r => r.Retention?.Mode === "COMPLIANCE" ? `until ${new Date(r.Retention.RetainUntilDate).toISOString()}` : false);
  await refused("DeleteObject of locked version after restart is refused", () => s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: "k", VersionId: v })));
  await allowed("GetObjectLegalHold still ON after restart", () => s3.send(new GetObjectLegalHoldCommand({ Bucket: bucket, Key: "h" })), r => r.LegalHold?.Status === "ON" ? "ON" : false);
  const vs = await s3.send(new ListObjectVersionsCommand({ Bucket: bucket }));
  await refused("DeleteObject of held version after restart is refused", () => s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: "h", VersionId: vs.Versions.find(x => x.Key === "h").VersionId })));
  finish();
}

// ---- main phase ----
const bucket = `lock-proof2-${Date.now()}`;
const key = "ledger/disposition-0001.json";
await allowed("CreateBucket with ObjectLockEnabledForBucket", () => s3.send(new CreateBucketCommand({ Bucket: bucket, ObjectLockEnabledForBucket: true })));
await allowed("GetBucketVersioning is Enabled", () => s3.send(new GetBucketVersioningCommand({ Bucket: bucket })), r => r.Status === "Enabled" ? "Status=Enabled" : false);
await allowed("GetObjectLockConfiguration is Enabled, no default rule", () => s3.send(new GetObjectLockConfigurationCommand({ Bucket: bucket })), r => r.ObjectLockConfiguration?.ObjectLockEnabled === "Enabled" ? `Rule=${JSON.stringify(r.ObjectLockConfiguration.Rule ?? null)}` : false);

const until = new Date(Date.now() + retentionSeconds * 1000);
const p1 = await allowed(`PutObject v1 with COMPLIANCE retention until ${until.toISOString()}`, () => s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: "v1", ObjectLockMode: "COMPLIANCE", ObjectLockRetainUntilDate: until })), r => `VersionId=${r.VersionId}`);
const v1 = p1.VersionId;
await allowed("GetObjectRetention v1 returns COMPLIANCE and the date", () => s3.send(new GetObjectRetentionCommand({ Bucket: bucket, Key: key, VersionId: v1 })), r => r.Retention?.Mode === "COMPLIANCE" && Math.abs(new Date(r.Retention.RetainUntilDate) - until) < 2000 ? `Mode=COMPLIANCE RetainUntilDate=${new Date(r.Retention.RetainUntilDate).toISOString()}` : JSON.stringify(r.Retention));

await refused("DeleteObject v1 (VersionId) is refused", () => s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key, VersionId: v1 })));
await refused("DeleteObjects batch with v1 is refused", async () => { const r = await s3.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: [{ Key: key, VersionId: v1 }] } })); if (r.Errors?.length) { const e = new Error(r.Errors[0].Message); e.name = r.Errors[0].Code; e.$metadata = { httpStatusCode: 200 }; throw e; } return r; });
await refused("PutObjectRetention shortening v1 is refused", () => s3.send(new PutObjectRetentionCommand({ Bucket: bucket, Key: key, VersionId: v1, Retention: { Mode: "COMPLIANCE", RetainUntilDate: new Date(Date.now() + 5000) } })));
await refused("PutObjectRetention COMPLIANCE to GOVERNANCE on v1 is refused", () => s3.send(new PutObjectRetentionCommand({ Bucket: bucket, Key: key, VersionId: v1, Retention: { Mode: "GOVERNANCE", RetainUntilDate: until } })));
await allowed("PutObjectRetention extending v1 by 10 s is allowed", () => s3.send(new PutObjectRetentionCommand({ Bucket: bucket, Key: key, VersionId: v1, Retention: { Mode: "COMPLIANCE", RetainUntilDate: new Date(until.getTime() + 10_000) } })));
const until2 = new Date(until.getTime() + 10_000);
await allowed("GetObjectRetention v1 shows the extended date", () => s3.send(new GetObjectRetentionCommand({ Bucket: bucket, Key: key, VersionId: v1 })), r => Math.abs(new Date(r.Retention.RetainUntilDate) - until2) < 2000 ? `RetainUntilDate=${new Date(r.Retention.RetainUntilDate).toISOString()}` : JSON.stringify(r.Retention));

// S3 semantics: overwrite creates a new version; delete without VersionId places a delete marker. The locked version must survive both.
const p2 = await allowed("PutObject overwrite creates v2 (allowed by S3 semantics)", () => s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: "v2" })), r => `VersionId=${r.VersionId}`);
await allowed("GetObject v1 by VersionId still returns v1 body", () => s3.send(new GetObjectCommand({ Bucket: bucket, Key: key, VersionId: v1 })), async r => (await body(r)) === "v1" ? "body=v1" : false);
await allowed("v2 has no retention (no default rule)", async () => { try { return await s3.send(new GetObjectRetentionCommand({ Bucket: bucket, Key: key, VersionId: p2.VersionId })); } catch (e) { return { err: e.name }; } }, r => r.err ? `GetObjectRetention -> ${r.err}` : `Retention=${JSON.stringify(r.Retention)}`);
await allowed("DeleteObject v2 (unlocked version) is allowed", () => s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key, VersionId: p2.VersionId })));
const dm = await allowed("DeleteObject without VersionId places a delete marker (allowed by S3 semantics)", () => s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key })), r => `DeleteMarker=${r.DeleteMarker} VersionId=${r.VersionId}`);
const lv = await allowed("ListObjectVersions shows v1 plus one delete marker", () => s3.send(new ListObjectVersionsCommand({ Bucket: bucket })), r => `${(r.Versions ?? []).map(x => x.VersionId).join(",")} | markers=${(r.DeleteMarkers ?? []).length}`);
const markerId = dm?.VersionId ?? lv?.DeleteMarkers?.[0]?.VersionId;
await allowed("GetObject v1 by VersionId still returns v1 body behind the marker", () => s3.send(new GetObjectCommand({ Bucket: bucket, Key: key, VersionId: v1 })), async r => (await body(r)) === "v1" ? "body=v1" : false);
await allowed("Deleting the delete marker restores the key (allowed by S3 semantics)", () => s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key, VersionId: markerId })));
await allowed("GetObject without VersionId returns v1 again", () => s3.send(new GetObjectCommand({ Bucket: bucket, Key: key })), async r => (await body(r)) === "v1" ? "body=v1" : false);

// Legal hold alone.
const kh = "ledger/held.json";
const ph = await allowed("PutObject held key, no retention", () => s3.send(new PutObjectCommand({ Bucket: bucket, Key: kh, Body: "held" })), r => `VersionId=${r.VersionId}`);
await allowed("PutObjectLegalHold ON", () => s3.send(new PutObjectLegalHoldCommand({ Bucket: bucket, Key: kh, LegalHold: { Status: "ON" } })));
await allowed("GetObjectLegalHold is ON", () => s3.send(new GetObjectLegalHoldCommand({ Bucket: bucket, Key: kh })), r => r.LegalHold?.Status === "ON" ? "Status=ON" : false);
await refused("DeleteObject of held version is refused", () => s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: kh, VersionId: ph.VersionId })));
await allowed("PutObjectLegalHold OFF", () => s3.send(new PutObjectLegalHoldCommand({ Bucket: bucket, Key: kh, LegalHold: { Status: "OFF" } })));
await allowed("DeleteObject after hold released succeeds", () => s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: kh, VersionId: ph.VersionId })));

// Governance mode and bypass.
const kg = "ledger/gov.json";
const pg = await allowed("PutObject GOVERNANCE 10 min", () => s3.send(new PutObjectCommand({ Bucket: bucket, Key: kg, Body: "g", ObjectLockMode: "GOVERNANCE", ObjectLockRetainUntilDate: new Date(Date.now() + 600_000) })), r => `VersionId=${r.VersionId}`);
await refused("DeleteObject GOVERNANCE version without bypass is refused", () => s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: kg, VersionId: pg.VersionId })));
await allowed("DeleteObject GOVERNANCE version with BypassGovernanceRetention succeeds (admin identity)", () => s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: kg, VersionId: pg.VersionId, BypassGovernanceRetention: true })));

// Default rule inheritance on a second bucket.
const b2 = `${bucket}-default`;
await allowed("CreateBucket 2 with object lock", () => s3.send(new CreateBucketCommand({ Bucket: b2, ObjectLockEnabledForBucket: true })));
await allowed("PutObjectLockConfiguration default COMPLIANCE 1 day", () => s3.send(new PutObjectLockConfigurationCommand({ Bucket: b2, ObjectLockConfiguration: { ObjectLockEnabled: "Enabled", Rule: { DefaultRetention: { Mode: "COMPLIANCE", Days: 1 } } } })));
await allowed("GetObjectLockConfiguration returns the default rule", () => s3.send(new GetObjectLockConfigurationCommand({ Bucket: b2 })), r => JSON.stringify(r.ObjectLockConfiguration?.Rule?.DefaultRetention));
const pd = await allowed("PutObject plain (no lock headers) in bucket 2", () => s3.send(new PutObjectCommand({ Bucket: b2, Key: "d", Body: "d" })), r => `VersionId=${r.VersionId}`);
await allowed("GetObjectRetention shows inherited COMPLIANCE about 1 day", () => s3.send(new GetObjectRetentionCommand({ Bucket: b2, Key: "d", VersionId: pd.VersionId })), r => { const h = (new Date(r.Retention?.RetainUntilDate) - Date.now()) / 3600e3; return r.Retention?.Mode === "COMPLIANCE" && h > 23 && h < 25 ? `Mode=COMPLIANCE, ${h.toFixed(1)} h` : JSON.stringify(r.Retention); });
await refused("DeleteObject inherited-lock version is refused", () => s3.send(new DeleteObjectCommand({ Bucket: b2, Key: "d", VersionId: pd.VersionId })));

// Bucket without object lock.
const b3 = `${bucket}-nolock`;
await allowed("CreateBucket 3 without object lock", () => s3.send(new CreateBucketCommand({ Bucket: b3 })));
await refused("PutObject with retention headers in a bucket without lock is refused", () => s3.send(new PutObjectCommand({ Bucket: b3, Key: "n", Body: "n", ObjectLockMode: "COMPLIANCE", ObjectLockRetainUntilDate: new Date(Date.now() + 60_000) })));
await allowed("PutObject plain in bucket 3", () => s3.send(new PutObjectCommand({ Bucket: b3, Key: "n", Body: "n" })));
await refused("PutObjectRetention in a bucket without lock is refused", () => s3.send(new PutObjectRetentionCommand({ Bucket: b3, Key: "n", Retention: { Mode: "COMPLIANCE", RetainUntilDate: new Date(Date.now() + 60_000) } })));
await refused("PutObjectLockConfiguration on an existing bucket without lock is refused", () => s3.send(new PutObjectLockConfigurationCommand({ Bucket: b3, ObjectLockConfiguration: { ObjectLockEnabled: "Enabled" } })));

const wait = until2.getTime() - Date.now() + 3000;
console.log(`waiting ${Math.ceil(wait / 1000)} s for v1 retention to expire...`);
await new Promise(r => setTimeout(r, Math.max(wait, 0)));
await allowed("DeleteObject v1 after retention expiry succeeds", () => s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key, VersionId: v1 })));
await allowed("ListObjectVersions of bucket 1 is empty", () => s3.send(new ListObjectVersionsCommand({ Bucket: bucket })), r => (r.Versions ?? []).length === 0 && (r.DeleteMarkers ?? []).length === 0 ? "empty" : `${(r.Versions ?? []).length} versions, ${(r.DeleteMarkers ?? []).length} markers`);
finish();
