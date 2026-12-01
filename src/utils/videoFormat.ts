import type { VideoInfo } from "@/types";

export function videoFormatFromFeature(feature: {
  info?: Record<string, unknown>;
  video_info?: Record<string, unknown>;
  shape?: number[];
  names?: string[] | Record<string, unknown> | null;
}): Pick<VideoInfo, "codec" | "width" | "height"> {
  const positiveInteger = (value: unknown): number | undefined =>
    typeof value === "number" && Number.isSafeInteger(value) && value > 0
      ? value
      : undefined;
  const dimension = (name: "width" | "height", index: number) => {
    const axis = Array.isArray(feature.names)
      ? feature.names.indexOf(name)
      : -1;
    return (
      positiveInteger(feature.info?.[`video.${name}`]) ??
      positiveInteger(feature.video_info?.[`video.${name}`]) ??
      positiveInteger(feature.shape?.[axis < 0 ? index : axis])
    );
  };
  const codec = [
    feature.info?.["video.codec"],
    feature.video_info?.["video.codec"],
  ]
    .find(
      (value): value is string => typeof value === "string" && !!value.trim(),
    )
    ?.trim();
  const width = dimension("width", 1);
  const height = dimension("height", 0);
  return {
    ...(codec ? { codec } : {}),
    ...(width ? { width } : {}),
    ...(height ? { height } : {}),
  };
}

export function videoCodecLabel(codec?: string): string | undefined {
  if (!codec) return;
  switch (
    codec
      .trim()
      .toLowerCase()
      .replace(/^h\.(26[45])$/, "h$1")
      .split(".")[0]
  ) {
    case "h264":
    case "avc":
    case "avc1":
    case "avc3":
      return "H.264";
    case "h265":
    case "hevc":
    case "hev1":
    case "hvc1":
      return "H.265";
    case "av01":
      return "AV1";
    case "vp09":
      return "VP9";
    default:
      return codec.toUpperCase();
  }
}

export function videoResolutionLabel(
  width?: number,
  height?: number,
): string | undefined {
  if (
    !Number.isSafeInteger(width) ||
    !Number.isSafeInteger(height) ||
    width! <= 0 ||
    height! <= 0
  )
    return;
  return `${width}×${height}`;
}
