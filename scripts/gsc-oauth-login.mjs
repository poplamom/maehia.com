#!/usr/bin/env node
// One-time sign-in, run by the site owner on their own computer, to make the
// GSC_OAUTH secret used by scripts/gsc-monthly.mjs. Read-only scope.
//
// 1. Google Cloud > APIs & Services > Credentials > Create OAuth client ID,
//    type "Desktop app"; download its JSON.
// 2. node scripts/gsc-oauth-login.mjs < ~/Downloads/client_secret_....json
// 3. Sign in with the Google account that owns sc-domain:maehia.com and allow.
// 4. The script stores the result as the repo secret GSC_OAUTH with the GitHub
//    CLI (`gh auth login` first). The secret is never printed or written to
//    disk. Then delete the downloaded client JSON.
import { createServer } from "node:http";
import { randomBytes, createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { text } from "node:stream/consumers";
import { existsSync } from "node:fs";

const REPO = "poplamom/maehia.com";
// Absolute path, not $PATH: Homebrew (Apple silicon, Intel) or system install.
const GH = ["/opt/homebrew/bin/gh", "/usr/local/bin/gh", "/usr/bin/gh"].find((p) => existsSync(p));
if (!GH) {
  console.error("GitHub CLI (gh) not found in /opt/homebrew/bin, /usr/local/bin or /usr/bin. Install it (brew install gh), run `gh auth login`, then run this script again.");
  process.exit(1);
}

const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";

if (process.stdin.isTTY) {
  console.error("Usage: node scripts/gsc-oauth-login.mjs < client_secret.json");
  process.exit(1);
}
const raw = JSON.parse(await text(process.stdin));
const { client_id, client_secret } = raw.installed ?? raw.web ?? raw;
if (!client_id || !client_secret) {
  console.error("That file has no client_id/client_secret. Use the JSON of a Desktop app OAuth client.");
  process.exit(1);
}

const state = randomBytes(16).toString("hex");
const verifier = randomBytes(32).toString("base64url");
const challenge = createHash("sha256").update(verifier).digest("base64url");

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  if (url.pathname !== "/") { res.writeHead(404).end(); return; }
  const redirect_uri = `http://127.0.0.1:${server.address().port}/`;
  if (url.searchParams.get("state") !== state || !url.searchParams.get("code")) {
    res.writeHead(400).end("Sign-in failed or was cancelled. Close this tab and run the script again.");
    server.close();
    process.exitCode = 1;
    return;
  }
  const tok = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code: url.searchParams.get("code"), client_id, client_secret, redirect_uri, code_verifier: verifier }),
  }).then((r) => r.json());
  res.writeHead(200, { "content-type": "text/plain; charset=utf-8" }).end("Done. Go back to the terminal.");
  server.close();
  if (!tok.refresh_token) {
    console.error("Google returned no refresh token. Remove this app's access at https://myaccount.google.com/permissions and run again.");
    process.exitCode = 1;
    return;
  }
  const gh = spawn(GH, ["secret", "set", "GSC_OAUTH", "--repo", REPO], { stdio: ["pipe", "inherit", "inherit"] });
  gh.on("error", () => {
    console.error("Could not start the GitHub CLI.");
    process.exitCode = 1;
  });
  gh.on("exit", (code) => {
    if (code === 0) console.log("Saved the GSC_OAUTH secret. You can delete the client JSON now.");
    else process.exitCode = code ?? 1;
  });
  gh.stdin.end(JSON.stringify({ client_id, client_secret, refresh_token: tok.refresh_token }));
});

server.listen(0, "127.0.0.1", () => {
  const redirect_uri = `http://127.0.0.1:${server.address().port}/`;
  const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  auth.search = new URLSearchParams({
    client_id, redirect_uri, response_type: "code", scope: SCOPE,
    access_type: "offline", prompt: "consent", state,
    code_challenge: challenge, code_challenge_method: "S256",
  }).toString();
  console.log("Open this link in your browser and sign in:\n\n" + auth.toString() + "\n");
});
