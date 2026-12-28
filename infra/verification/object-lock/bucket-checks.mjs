// Bucket-level checks after lock-test.mjs pre-restart: DeleteBucket and versioning suspension must be refused.
import { S3Client, DeleteBucketCommand, PutBucketVersioningCommand, GetBucketVersioningCommand, ListObjectVersionsCommand } from "@aws-sdk/client-s3";
import { readFileSync } from "node:fs";
const s3 = new S3Client({ endpoint: "http://127.0.0.1:8333", region: "us-east-1", forcePathStyle: true, credentials: { accessKeyId: "devaccesskey", secretAccessKey: "devsecretkey" } });
const { bucket } = JSON.parse(readFileSync("restart-state.json", "utf8"));
let fails = 0;
const refused = async (step, fn) => { try { const r = await fn(); console.log(`FAIL     ${step}  | succeeded HTTP ${r?.$metadata?.httpStatusCode}`); fails++; } catch (e) { console.log(`REFUSED  ${step}  | ${e.name} (HTTP ${e.$metadata?.httpStatusCode}): ${e.message}`); } };
await refused("DeleteBucket holding a locked version is refused", () => s3.send(new DeleteBucketCommand({ Bucket: bucket })));
await refused("PutBucketVersioning Suspended on a locked bucket is refused", () => s3.send(new PutBucketVersioningCommand({ Bucket: bucket, VersioningConfiguration: { Status: "Suspended" } })));
const v = await s3.send(new GetBucketVersioningCommand({ Bucket: bucket }));
console.log(`${v.Status === "Enabled" ? "OK      " : "FAIL    "} GetBucketVersioning still Enabled  | Status=${v.Status}`); if (v.Status !== "Enabled") fails++;
const l = await s3.send(new ListObjectVersionsCommand({ Bucket: bucket }));
console.log(`OK       ListObjectVersions  | ${(l.Versions ?? []).length} versions`);
process.exit(fails ? 1 : 0);
