import { describe, expect, test } from "bun:test";
import {
  canPrepareVideoCompatibility,
  shouldPrepareVideoCompatibility,
} from "../videoCompatibility";

const video = { filename: "camera", url: "/api/local-datasets/root/cam.mp4" };

describe("HEVC playback compatibility", () => {
  test("accepts HEVC aliases and missing codec metadata for a single local MP4", () => {
    for (const codec of [
      undefined,
      "",
      "  ",
      "h265",
      "H.265",
      " HEVC ",
      "hev1.1.6.L93.B0",
      "hvc1.2.4.L153.B0",
    ]) {
      const source = { ...video, codec };
      expect(canPrepareVideoCompatibility(source)).toBe(true);
      expect(shouldPrepareVideoCompatibility(source, 3)).toBe(true);
      expect(shouldPrepareVideoCompatibility(source, 4)).toBe(true);
    }
  });

  test("does not transcode known non-HEVC codecs or external and non-MP4 sources", () => {
    for (const codec of ["h264", "H.264", "avc1.640028", "av01", "vp9"]) {
      expect(canPrepareVideoCompatibility({ ...video, codec })).toBe(false);
      expect(shouldPrepareVideoCompatibility({ ...video, codec }, 3)).toBe(
        false,
      );
    }
    for (const url of [
      "/clip.mp4",
      "https://example.com/movie.mp4",
      "/api/local-datasets/root/cam.webm",
      "/api/local-datasets/root/%ZZ.mp4",
    ])
      expect(
        shouldPrepareVideoCompatibility({ ...video, url, codec: "hevc" }, 4),
      ).toBe(false);
  });

  test("aborted, network and absent media errors never trigger conversion", () => {
    for (const code of [undefined, 0, 1, 2, 5])
      expect(
        shouldPrepareVideoCompatibility({ ...video, codec: "hevc" }, code),
      ).toBe(false);
  });
});
