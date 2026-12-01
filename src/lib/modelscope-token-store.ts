import { randomBytes } from "node:crypto";
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { resolveLocalDatasetRoot } from "@/lib/local-datasets-discovery";
import { pythonSpawnEnv, resolvePython } from "@/lib/python-runtime";

const STORE_DIR = ".xense-viewer";
const SECRETS_DIR = "secrets";
const TOKEN_FILE = "modelscope-token";
const MAX_TOKEN_LENGTH = 4096;
const CACHED_TOKEN_TIMEOUT_MS = 10_000;
const execFileAsync = promisify(execFile);

function expandHome(value: string): string {
  if (value === "~") return os.homedir();
  if (value.startsWith("~/") || value.startsWith("~\\")) {
    return path.join(os.homedir(), value.slice(2));
  }
  return value;
}

export type ModelScopeTokenSource = "viewer" | "environment" | "cache" | "none";

export type ResolvedModelScopeToken = {
  token: string | null;
  source: ModelScopeTokenSource;
};

function tokenPath(root: string): string {
  return path.join(root, STORE_DIR, SECRETS_DIR, TOKEN_FILE);
}

function trimToken(value: string | null | undefined): string | null {
  const token = value?.trim() ?? "";
  return !token || token.length > MAX_TOKEN_LENGTH ? null : token;
}

export async function readViewerModelScopeToken(
  root = resolveLocalDatasetRoot(),
): Promise<string | null> {
  try {
    return trimToken(await fs.readFile(tokenPath(root), "utf8"));
  } catch {
    return null;
  }
}

function cachedCredentialFiles(): string[] {
  const credentialsPath = process.env.MODELSCOPE_CREDENTIALS_PATH?.trim();
  if (credentialsPath) {
    return [path.join(expandHome(credentialsPath), "cookies")];
  }
  const home = process.env.MODELSCOPE_HOME?.trim();
  const directory = home
    ? path.join(expandHome(home), "credentials")
    : path.join(os.homedir(), ".modelscope", "credentials");
  return [path.join(directory, "cookies")];
}

/** Read the SDK's persisted login without putting the cookie in argv or logs. */
export async function readCachedModelScopeToken(): Promise<string | null> {
  const cookieFiles = cachedCredentialFiles();
  let hasCachedLogin = false;
  for (const file of cookieFiles) {
    try {
      await fs.access(file);
      hasCachedLogin = true;
      break;
    } catch {
      // Try the next configured location.
    }
  }
  if (!hasCachedLogin) return null;

  try {
    const python = await resolvePython(["modelscope"]);
    const script = path.join(
      process.cwd(),
      "scripts",
      "modelscope_cached_token.py",
    );
    const { stdout } = await execFileAsync(python.bin, [script], {
      cwd: process.cwd(),
      env: pythonSpawnEnv(),
      encoding: "utf8",
      timeout: CACHED_TOKEN_TIMEOUT_MS,
      maxBuffer: MAX_TOKEN_LENGTH * 2,
      windowsHide: true,
    });
    return trimToken(stdout);
  } catch {
    // The ModelScope SDK is optional. An unreadable or expired login is absent.
    return null;
  }
}

export async function writeViewerModelScopeToken(
  value: string,
  root = resolveLocalDatasetRoot(),
): Promise<void> {
  const token = trimToken(value);
  if (!token) throw new Error("A non-empty ModelScope token is required.");

  const secretsDir = path.join(root, STORE_DIR, SECRETS_DIR);
  await fs.mkdir(secretsDir, { recursive: true, mode: 0o700 });
  await fs.chmod(path.join(root, STORE_DIR), 0o700).catch(() => undefined);
  await fs.chmod(secretsDir, 0o700).catch(() => undefined);

  const destination = tokenPath(root);
  const temporary = `${destination}.${process.pid}.${randomBytes(6).toString("hex")}.tmp`;
  try {
    await fs.writeFile(temporary, `${token}\n`, {
      encoding: "utf8",
      mode: 0o600,
    });
    await fs.chmod(temporary, 0o600).catch(() => undefined);
    await fs.rename(temporary, destination);
    await fs.chmod(destination, 0o600).catch(() => undefined);
  } finally {
    await fs.unlink(temporary).catch(() => undefined);
  }
}

export async function clearViewerModelScopeToken(
  root = resolveLocalDatasetRoot(),
): Promise<void> {
  await fs.unlink(tokenPath(root)).catch((error: unknown) => {
    if ((error as NodeJS.ErrnoException)?.code !== "ENOENT") throw error;
  });
}

export async function resolveModelScopeToken(
  root = resolveLocalDatasetRoot(),
  readCachedToken: () => Promise<string | null> = readCachedModelScopeToken,
): Promise<ResolvedModelScopeToken> {
  const viewer = await readViewerModelScopeToken(root);
  if (viewer) return { token: viewer, source: "viewer" };

  const environment = trimToken(process.env.MODELSCOPE_API_TOKEN);
  if (environment) return { token: environment, source: "environment" };

  const cached = await readCachedToken();
  if (cached) return { token: cached, source: "cache" };

  return { token: null, source: "none" };
}

export function modelScopeTokenStorePath(
  root = resolveLocalDatasetRoot(),
): string {
  return tokenPath(root);
}
