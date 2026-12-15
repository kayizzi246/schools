import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { env } from '../config/env';

const run = promisify(execFile);

/** A problem with the school's file itself, in words the school can act on. */
export class VideoError extends Error {}

export const MAX_VIDEO_MINUTES = 10;
/** Only plain video files, read from disk: a playlist dressed up as a video could otherwise make ffmpeg open other files. */
const SAFE_INPUT = [
  '-protocol_whitelist',
  'file',
  '-format_whitelist',
  'mov,mp4,m4a,3gp,3g2,mj2,matroska,webm',
];

/** Length in seconds; throws VideoError when the file is not a video we can read, or is too long. */
export async function probeVideo(file: string): Promise<number> {
  let out: string;
  try {
    ({ stdout: out } = await run(
      env.FFPROBE_PATH,
      [
        '-v',
        'error',
        ...SAFE_INPUT,
        '-select_streams',
        'v:0',
        '-show_entries',
        'stream=codec_name:format=duration',
        '-of',
        'json',
        file,
      ],
      { timeout: 60_000 },
    ));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') throw e; // ffprobe is not installed: not the school's fault
    throw new VideoError('We could not read this video. Save it as MP4 and upload it again.');
  }
  const info = JSON.parse(out) as { streams?: unknown[]; format?: { duration?: string } };
  if (!info.streams?.length)
    throw new VideoError('We could not read this video. Save it as MP4 and upload it again.');
  const seconds = Number(info.format?.duration ?? 0);
  if (seconds > MAX_VIDEO_MINUTES * 60)
    throw new VideoError(
      `Videos can be up to ${MAX_VIDEO_MINUTES} minutes long. Cut it shorter and try again.`,
    );
  return Number.isFinite(seconds) ? seconds : 0;
}

/**
 * ffmpeg arguments for a small MP4 that plays on every phone: H.264 + AAC, longest side at most 1280 px, at most
 * 30 pictures a second, starts before it is fully loaded (faststart), and no metadata (phones store the GPS place).
 * Two threads, so the server stays responsive.
 */
export function compressArgs(input: string, output: string): string[] {
  return [
    ...['-y', '-v', 'error', ...SAFE_INPUT, '-i', input],
    ...['-map', '0:v:0', '-map', '0:a:0?', '-map_metadata', '-1', '-map_chapters', '-1'],
    '-vf',
    "scale='min(1280,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2",
    ...['-fpsmax', '30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '27'],
    ...['-maxrate', '2000k', '-bufsize', '4000k', '-pix_fmt', 'yuv420p', '-threads', '2'],
    ...['-c:a', 'aac', '-b:a', '96k', '-ac', '2', '-movflags', '+faststart', output],
  ];
}

export async function compressVideo(input: string, output: string) {
  await run(env.FFMPEG_PATH, compressArgs(input, output), {
    timeout: 30 * 60_000,
    maxBuffer: 4 * 1024 * 1024,
  });
}

/** One picture from the video, shown before it plays. */
export async function videoPoster(input: string, output: string, atSecond: number) {
  await run(
    env.FFMPEG_PATH,
    ['-y', '-v', 'error', '-ss', String(atSecond), '-i', input, '-frames:v', '1', '-q:v', '3', output],
    { timeout: 60_000 },
  );
}
