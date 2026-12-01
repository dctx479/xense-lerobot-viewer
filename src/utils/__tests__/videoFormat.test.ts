import { describe, expect, test } from "bun:test";
import {
  videoCodecLabel,
  videoFormatFromFeature,
  videoResolutionLabel,
} from "../videoFormat";

describe("video format labels", () => {
  test("reads LeRobot video metadata and shape dimensions", () => {
    expect(
      videoFormatFromFeature({
        shape: [480, 640, 3],
        info: { "video.codec": "h264", "video.width": 640 },
      }),
    ).toEqual({ codec: "h264", width: 640, height: 480 });
  });

  test("supports nested video_info metadata and named axes", () => {
    expect(
      videoFormatFromFeature({
        shape: [3, 1280, 720],
        names: ["channels", "width", "height"],
        video_info: { "video.codec": "hevc" },
      }),
    ).toEqual({ codec: "hevc", width: 1280, height: 720 });
  });

  test("formats common codec names and rejects invalid dimensions", () => {
    expect(videoCodecLabel("h265")).toBe("H.265");
    expect(videoCodecLabel("avc1.640028")).toBe("H.264");
    expect(videoResolutionLabel(640, 480)).toBe("640×480");
    expect(videoResolutionLabel(0, 480)).toBeUndefined();
  });
});
