import type { VideoInfo } from "@/types";
import { videoCodecLabel } from "./videoFormat";
import { losslessPlaybackUrl } from "./videoPlaybackUrl";

/** Unknown metadata is checked by ffprobe before any HEVC conversion. */
export function canPrepareVideoCompatibility(video: VideoInfo): boolean {
  return (
    (!video.codec?.trim() || videoCodecLabel(video.codec) === "H.265") &&
    losslessPlaybackUrl(video) !== null
  );
}

export function shouldPrepareVideoCompatibility(
  video: VideoInfo,
  errorCode?: number,
): boolean {
  // Network errors and aborted loads do not indicate an unsupported decoder.
  return (
    (errorCode === 3 || errorCode === 4) && canPrepareVideoCompatibility(video)
  );
}
