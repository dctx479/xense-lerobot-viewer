import { afterEach, describe, expect, test } from "bun:test";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  clearViewerModelScopeToken,
  modelScopeTokenStorePath,
  resolveModelScopeToken,
  writeViewerModelScopeToken,
} from "@/lib/modelscope-token-store";

const originalEnvironmentToken = process.env.MODELSCOPE_API_TOKEN;
const originalCredentialsPath = process.env.MODELSCOPE_CREDENTIALS_PATH;
const temporaryRoots: string[] = [];

afterEach(async () => {
  if (originalEnvironmentToken === undefined)
    delete process.env.MODELSCOPE_API_TOKEN;
  else process.env.MODELSCOPE_API_TOKEN = originalEnvironmentToken;
  if (originalCredentialsPath === undefined)
    delete process.env.MODELSCOPE_CREDENTIALS_PATH;
  else process.env.MODELSCOPE_CREDENTIALS_PATH = originalCredentialsPath;
  await Promise.all(
    temporaryRoots
      .splice(0)
      .map((root) => fs.rm(root, { recursive: true, force: true })),
  );
});

async function temporaryRoot(): Promise<string> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "xense-ms-token-"));
  temporaryRoots.push(root);
  process.env.MODELSCOPE_CREDENTIALS_PATH = path.join(root, "sdk-cache");
  delete process.env.MODELSCOPE_API_TOKEN;
  return root;
}

describe("ModelScope credential resolution", () => {
  test("prefers the Workbench token over environment and SDK credentials", async () => {
    const root = await temporaryRoot();
    process.env.MODELSCOPE_API_TOKEN = "ms_environment";
    await writeViewerModelScopeToken("ms_viewer", root);

    await expect(
      resolveModelScopeToken(root, async () => "ms_cached"),
    ).resolves.toEqual({ token: "ms_viewer", source: "viewer" });
  });

  test("uses the environment token before the SDK cache", async () => {
    const root = await temporaryRoot();
    process.env.MODELSCOPE_API_TOKEN = "ms_environment";
    let cacheRead = false;

    await expect(
      resolveModelScopeToken(root, async () => {
        cacheRead = true;
        return "ms_cached";
      }),
    ).resolves.toEqual({ token: "ms_environment", source: "environment" });
    expect(cacheRead).toBe(false);
  });

  test("uses the SDK cache after clearing the Workbench override", async () => {
    const root = await temporaryRoot();
    await writeViewerModelScopeToken("ms_viewer", root);
    await clearViewerModelScopeToken(root);

    await expect(
      resolveModelScopeToken(root, async () => "ms_cached"),
    ).resolves.toEqual({ token: "ms_cached", source: "cache" });
    expect(
      await fs.stat(modelScopeTokenStorePath(root)).catch(() => null),
    ).toBe(null);
  });

  test("reports no credential when the SDK cache has no usable session", async () => {
    const root = await temporaryRoot();

    await expect(
      resolveModelScopeToken(root, async () => null),
    ).resolves.toEqual({ token: null, source: "none" });
  });
});
