"""构建《小刺猬与暖围巾》拼接音轨、时间线与 SRT/ASS 字幕。"""
from __future__ import annotations

import json
import subprocess
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
AUDIO_DIR = ROOT / "audio" / "fairy-tale"
META_FILE = AUDIO_DIR / "tts_meta.json"
FULL_WAV = AUDIO_DIR / "full_mix.wav"
TIMELINE_FILE = AUDIO_DIR / "timeline.json"
SRT_FILE = AUDIO_DIR / "fairy-tale.srt"
ASS_FILE = AUDIO_DIR / "fairy-tale.ass"
FFMPEG = ROOT / "node_modules" / "ffmpeg-static" / "ffmpeg.exe"
FFPROBE = ROOT / "node_modules" / "ffprobe-static" / "bin" / "win32" / "x64" / "ffprobe.exe"

SAMPLE_RATE = 44100
CHANNELS = 2
SAMPLE_WIDTH = 2
GAP_SECONDS = 0.32


def ffprobe_duration(path: Path) -> float:
    out = subprocess.check_output(
        [str(FFPROBE), "-v", "error", "-show_entries", "format=duration",
         "-of", "default=noprint_wrappers=1:nokey=1", str(path)],
        text=True,
    )
    return float(out.strip())


def decode_to_wav(src: Path, dst: Path) -> None:
    subprocess.run(
        [str(FFMPEG), "-y", "-v", "error", "-i", str(src),
         "-ar", str(SAMPLE_RATE), "-ac", str(CHANNELS), "-c:a", "pcm_s16le", str(dst)],
        check=True,
    )


def srt_time(seconds: float) -> str:
    ms = int(round(seconds * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def ass_time(seconds: float) -> str:
    cs = int(round(seconds * 100))
    h, cs = divmod(cs, 360000)
    m, cs = divmod(cs, 6000)
    s, cs = divmod(cs, 100)
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def main() -> None:
    meta = json.loads(META_FILE.read_text(encoding="utf-8"))
    lines = meta["lines"]
    if len(lines) != 7:
        raise SystemExit(f"预期 7 句配音，实际 {len(lines)} 句")

    gap_frames = round(GAP_SECONDS * SAMPLE_RATE)
    silence = b"\x00" * (gap_frames * CHANNELS * SAMPLE_WIDTH)
    segments: list[bytes] = []
    timeline = []
    cursor_frames = 0

    for idx, line in enumerate(lines):
        src = ROOT / line["file"]
        seg_wav = AUDIO_DIR / f"seg_s{line['shot']}.wav"
        decode_to_wav(src, seg_wav)
        with wave.open(str(seg_wav), "rb") as wf:
            if (wf.getframerate(), wf.getnchannels(), wf.getsampwidth()) != (
                SAMPLE_RATE, CHANNELS, SAMPLE_WIDTH
            ):
                raise SystemExit(f"音频参数异常：{seg_wav}")
            pcm = wf.readframes(wf.getnframes())
        mp3_duration = float(line["duration"])
        target_frames = round(mp3_duration * SAMPLE_RATE)
        frame_bytes = CHANNELS * SAMPLE_WIDTH
        actual_frames = len(pcm) // frame_bytes
        if actual_frames < target_frames:
            pcm += b"\x00" * ((target_frames - actual_frames) * frame_bytes)
        elif actual_frames > target_frames:
            pcm = pcm[: target_frames * frame_bytes]

        start = cursor_frames / SAMPLE_RATE
        end = (cursor_frames + target_frames) / SAMPLE_RATE
        segments.append(pcm)
        timeline.append(
            {
                **line,
                "start": round(start, 6),
                "end": round(end, 6),
                "duration": round(target_frames / SAMPLE_RATE, 6),
                "ffprobeDuration": mp3_duration,
                "decodedFrames": actual_frames,
            }
        )
        cursor_frames += target_frames
        if idx < len(lines) - 1:
            segments.append(silence)
            cursor_frames += gap_frames

    with wave.open(str(FULL_WAV), "wb") as wf:
        wf.setnchannels(CHANNELS)
        wf.setsampwidth(SAMPLE_WIDTH)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(b"".join(segments))

    total_duration = cursor_frames / SAMPLE_RATE
    timeline_data = {
        "title": "小刺猬与暖围巾",
        "gapSeconds": GAP_SECONDS,
        "sampleRate": SAMPLE_RATE,
        "totalDuration": round(total_duration, 6),
        "audioFile": str(FULL_WAV.relative_to(ROOT)).replace("\\", "/"),
        "shots": timeline,
    }
    TIMELINE_FILE.write_text(json.dumps(timeline_data, ensure_ascii=False, indent=2), encoding="utf-8")

    srt_blocks = []
    for i, shot in enumerate(timeline, 1):
        srt_blocks.append(
            f"{i}\n{srt_time(shot['start'])} --> {srt_time(shot['end'])}\n"
            + shot["subtitle"].replace("\\N", "\n")
            + "\n"
        )
    SRT_FILE.write_text("\n".join(srt_blocks), encoding="utf-8")

    ass_header = """[Script Info]
Title: 小刺猬与暖围巾
ScriptType: v4.00+
PlayResX: 1280
PlayResY: 720
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Bar,Microsoft YaHei,32,&HFF000000,&H000000FF,&H701A2E4A,&H00000000,0,0,0,0,100,100,1,0,3,10,0,2,80,80,46,1
Style: Text,Microsoft YaHei,32,&H00FFFFFF,&H000000FF,&H0014243A,&H00000000,-1,0,0,0,100,100,1,0,1,2.5,0,2,80,80,46,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    ass_events = []
    for shot in timeline:
        start, end = ass_time(shot["start"]), ass_time(shot["end"])
        ass_events.append(f"Dialogue: 0,{start},{end},Bar,,0,0,0,,{shot['subtitle']}")
        ass_events.append(f"Dialogue: 0,{start},{end},Text,,0,0,0,,{shot['subtitle']}")
    ASS_FILE.write_text(ass_header + "\n".join(ass_events) + "\n", encoding="utf-8")

    print(f"[audio] 拼接完成：{FULL_WAV.relative_to(ROOT)}")
    print(f"[audio] 实际时长：{total_duration:.3f}s（ffprobe={ffprobe_duration(FULL_WAV):.3f}s）")
    for shot in timeline:
        print(
            f"  镜{shot['shot']} {shot['start']:.3f}-{shot['end']:.3f}s "
            f"({shot['duration']:.3f}s, mp3={shot['ffprobeDuration']:.3f}s)"
        )
    print(f"[subs] SRT={SRT_FILE.relative_to(ROOT)} ASS={ASS_FILE.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
