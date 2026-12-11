#!/usr/bin/env node
// Build supply-chain records for one commit, written to out/supply-chain/:
//   sbom.cdx.json           CycloneDX 1.5 SBOM: npm lockfile + vendored files
//   assets-manifest.json    sha256 of every file the Worker serves (public/)
//   provenance.intoto.json  SLSA v1 provenance statement (unsigned)
//   SHA256SUMS              digests of the build subjects
// Run after `npx wrangler deploy --dry-run --outdir dist`.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const OUT = "out/supply-chain";
mkdirSync(OUT, { recursive: true });
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
const env = process.env;

function walk(dir) {
  return readdirSync(dir).sort().flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

// 1. SBOM from the lockfile, plus third-party code that is vendored, not installed by npm.
const sbom = JSON.parse(
  execFileSync("npm", ["sbom", "--sbom-format", "cyclonedx", "--package-lock-only"], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  }),
);
const vendored = [
  {
    name: "leaflet",
    version: "1.9.4",
    purl: "pkg:npm/leaflet@1.9.4",
    licenses: [{ license: { id: "BSD-2-Clause" } }],
    dir: "public/assets/vendor/leaflet-1.9.4",
  },
  {
    name: "IBM Plex Sans Thai",
    version: "google-fonts-v11",
    licenses: [{ license: { id: "OFL-1.1" } }],
    dir: "public/assets/fonts",
  },
];
for (const v of vendored) {
  const files = walk(v.dir);
  const digest = sha256(files.map((f) => `${sha256(readFileSync(f))}  ${f}\n`).join(""));
  sbom.components.push({
    type: "library",
    "bom-ref": `vendored:${v.name}@${v.version}`,
    name: v.name,
    version: v.version,
    ...(v.purl ? { purl: v.purl } : {}),
    licenses: v.licenses,
    hashes: [{ alg: "SHA-256", content: digest }],
    properties: [
      { name: "maehia:vendored-path", value: v.dir },
      { name: "maehia:hash-of", value: "sha256 list of files in vendored-path" },
    ],
  });
}
writeFileSync(join(OUT, "sbom.cdx.json"), JSON.stringify(sbom, null, 2) + "\n");

// 2. Build subjects: the bundled Worker and a manifest of every static asset.
const assets = walk("public").map((f) => ({ path: relative("public", f), sha256: sha256(readFileSync(f)) }));
const manifest = JSON.stringify({ files: assets }, null, 2) + "\n";
writeFileSync(join(OUT, "assets-manifest.json"), manifest);
const subjects = [
  { name: "dist/worker.js", digest: { sha256: sha256(readFileSync("dist/worker.js")) } },
  { name: "assets-manifest.json", digest: { sha256: sha256(manifest) } },
  { name: "sbom.cdx.json", digest: { sha256: sha256(readFileSync(join(OUT, "sbom.cdx.json"))) } },
];
writeFileSync(join(OUT, "SHA256SUMS"), subjects.map((s) => `${s.digest.sha256}  ${s.name}\n`).join(""));

// 3. SLSA v1 provenance (unsigned: GitHub artifact attestations need a public repo
//    or GitHub Enterprise Cloud for private repos).
const server = env.GITHUB_SERVER_URL || "https://github.com";
const repo = env.GITHUB_REPOSITORY || "local/maehia.com";
const sha = env.GITHUB_SHA || execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const runUrl = env.GITHUB_RUN_ID ? `${server}/${repo}/actions/runs/${env.GITHUB_RUN_ID}/attempts/${env.GITHUB_RUN_ATTEMPT || 1}` : "local";
const provenance = {
  _type: "https://in-toto.io/Statement/v1",
  subject: subjects,
  predicateType: "https://slsa.dev/provenance/v1",
  predicate: {
    buildDefinition: {
      buildType: `${server}/${repo}/blob/${sha}/.github/workflows/supply-chain.yml`,
      externalParameters: {
        workflow: { ref: env.GITHUB_REF || "local", repository: `${server}/${repo}`, path: ".github/workflows/supply-chain.yml" },
        event: env.GITHUB_EVENT_NAME || "local",
      },
      internalParameters: { node: process.version, runner: `${env.RUNNER_OS || "local"}-${env.RUNNER_ARCH || ""}` },
      resolvedDependencies: [
        { uri: `git+${server}/${repo}@${env.GITHUB_REF || "local"}`, digest: { gitCommit: sha } },
        { uri: "file:package-lock.json", digest: { sha256: sha256(readFileSync("package-lock.json")) } },
      ],
    },
    runDetails: {
      builder: { id: `${server}/${repo}/.github/workflows/supply-chain.yml` },
      metadata: { invocationId: runUrl, startedOn: new Date().toISOString() },
    },
  },
};
writeFileSync(join(OUT, "provenance.intoto.json"), JSON.stringify(provenance, null, 2) + "\n");

// 4. Job summary.
const lines = [
  "### Supply chain",
  `SBOM: ${sbom.components.length} components (CycloneDX ${sbom.specVersion}), ${assets.length} served files.`,
  "",
  "| Subject | sha256 |",
  "| --- | --- |",
  ...subjects.map((s) => `| ${s.name} | \`${s.digest.sha256}\` |`),
  "",
  "Provenance is unsigned (SLSA v1 format). Download: the `supply-chain-<sha>` artifact of this run.",
];
console.log(lines.join("\n"));
if (env.GITHUB_STEP_SUMMARY) writeFileSync(env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n", { flag: "a" });
