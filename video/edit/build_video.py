import os, json, subprocess, glob, sys
from pathlib import Path

ROOT = "/Users/alshadh/slotwise-new/video/edit"
RAW = os.path.join(ROOT, "raw")
FRAMED = os.path.join(ROOT, "framed")
VOICE = os.path.join(ROOT, "voice")
MUSIC = os.path.join(ROOT, "music")
CAPS = os.path.join(ROOT, "assets", "captions")
OUT = os.path.join(ROOT, "out")
os.makedirs(FRAMED, exist_ok=True)
os.makedirs(OUT, exist_ok=True)

# STRICT STYLE LOCK:
# Only frames, ripples, callouts, motion clips, and tile wipes from video/motion/out/.
# NO self-designed graphics. Colors only from frontend/DESIGN.md (void #0D0618 canvas).
MOTION_DIRS = [
    "/Users/alshadh/slotwise-new/video/motion/out",
    "/Users/alshadh/slotwise/video/motion/out",
]

def find_motion_asset(patterns):
    for d in MOTION_DIRS:
        if not os.path.isdir(d):
            continue
        for pat in patterns:
            matches = sorted(glob.glob(os.path.join(d, pat)))
            if matches:
                return matches[0]
    return None

def probe_duration(path):
    out = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", path
    ]).decode().strip()
    return float(out)

def probe_size(path):
    out = subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", "v:0",
        "-show_entries", "stream=width,height",
        "-of", "csv=s=x:p=0", path
    ]).decode().strip()
    w, h = out.split("x")
    return int(w), int(h)

def run(cmd):
    subprocess.run(cmd, check=True)

def check_required_motion_assets():
    required = {
        "M1": ["M1.mp4", "M1.mov", "M1_*.mp4", "M1_*.mov"],
        "M2": ["M2.mp4", "M2.mov", "M2_*.mp4", "M2_*.mov"],
        "M3": ["M3.mp4", "M3.mov", "M3_*.mp4", "M3_*.mov"],
        "M4": ["M4.mp4", "M4.mov", "M4_*.mp4", "M4_*.mov"],
        "M5": ["M5.mp4", "M5.mov", "M5_*.mp4", "M5_*.mov"],
        "M6": ["M6.mp4", "M6.mov", "M6_*.mp4", "M6_*.mov"],
        "O_phone_frame": ["O_phone_frame.png"],
        "O_browser_frame": ["O_browser_frame.png"],
        "O_tap_ripple": ["O_tap_ripple.mov", "O_tap_ripple.webm", "O_tap_ripple.mp4"],
        "T_tile_wipe": ["T_tile_wipe.mov", "T_tile_wipe.mp4", "T_tile_wipe.webm"],
    }
    found = {}
    missing = []
    for k, pats in required.items():
        p = find_motion_asset(pats)
        if p:
            found[k] = p
        else:
            missing.append(k)
    # Exact callout mapping from video/motion/out/
    callout_map = {
        "C1": "O_callout_no_login_to_browse.mov",
        "C2": "O_callout_two_taps.mov",
        "C3": "O_callout_someone_booked_this_first.mov",
        "C4": "O_callout_check_in_code.mov",
        "C6": "O_callout_logged_for_audit.mov",
    }
    callouts = {}
    for cid, fname in callout_map.items():
        cp = find_motion_asset([fname])
        if cp:
            callouts[cid] = cp
    generic_callout = find_motion_asset(["O_callout_join_waitlist.mov"])
    return found, callouts, generic_callout, missing

def main():
    found, callouts, generic_callout, missing = check_required_motion_assets()
    print("=== Motion Asset Check (Style Lock) ===")
    for k, v in found.items():
        print(f"  OK  {k}: {v}")
    for k, v in callouts.items():
        print(f"  OK  callout_{k}: {v}")
    if generic_callout:
        print(f"  OK  O_callout: {generic_callout}")
    if missing:
        print(f"\nWAITING: Missing {len(missing)} asset(s) from video/motion/out/: {', '.join(missing)}")
        print("Style lock is active: will NOT synthesize replacement graphics.")
        sys.exit(2)

    with open(os.path.join(RAW, "events.json")) as f:
        events = json.load(f)
    with open(os.path.join(CAPS, "manifest.json")) as f:
        caps = json.load(f)

    # Color canvas strictly from frontend/DESIGN.md: void #0D0618
    VOID_HEX = "0x0D0618"

    phone_frame = found["O_phone_frame"]
    browser_frame = found["O_browser_frame"]
    ripple_mov = found["O_tap_ripple"]
    wipe_mov = found["T_tile_wipe"]

    pfw, pfh = probe_size(phone_frame)
    bfw, bfh = probe_size(browser_frame)
    print(f"Frame sizes: phone={pfw}x{pfh}, browser={bfw}x{bfh}")

    def norm_motion(src, dur, out_mp4):
        run([
            "ffmpeg", "-y", "-v", "error", "-i", src,
            "-vf", f"scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,fps=30,tpad=stop_mode=clone:stop_duration={dur},format=yuv420p",
            "-t", f"{dur:.3f}",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-an", out_mp4
        ])
        return out_mp4

    def frame_desktop(src_webm, out_mp4, target_dur, cid=None, start_offset=0.0):
        src_dur = probe_duration(src_webm)
        avail = max(1.0, src_dur - start_offset)
        speed = max(0.75, min(2.2, avail / target_dur))
        use_src = min(avail, target_dur * speed)
        # Fit browser frame (1628x988, cutout 14,74 size 1600x900) inside 1920x1080
        scale_f = min(1680 / bfw, 990 / bfh)
        fw = int(round(bfw * scale_f))
        fh = int(round(bfh * scale_f))
        fx = (1920 - fw) // 2
        fy = (1080 - fh) // 2
        sx = fx + int(round(14 * scale_f))
        sy = fy + int(round(74 * scale_f))
        sw = int(round(1600 * scale_f))
        sh = int(round(900 * scale_f))

        inputs = [
            "-f", "lavfi", "-i", f"color=c={VOID_HEX}:s=1920x1080:r=30:d={target_dur:.3f}",
            "-ss", f"{start_offset:.3f}", "-t", f"{use_src:.3f}", "-i", src_webm,
            "-loop", "1", "-i", browser_frame,
        ]
        fc = (
            f"[1:v]setpts={1/speed:.5f}*PTS,fps=30,"
            f"scale={sw}:{sh}:force_original_aspect_ratio=increase,crop={sw}:{sh},format=rgba[vid];"
            f"[2:v]scale={fw}:{fh}[bfr];"
            f"[0:v][vid]overlay={sx}:{sy}:shortest=1[bgv];"
            f"[bgv][bfr]overlay={fx}:{fy}:shortest=1[fr]"
        )
        co = callouts.get(cid)
        if co:
            inputs += ["-itsoffset", "0.8", "-i", co]
            fc += f";[3:v]scale=640:-1[co];[fr][co]overlay=48:36:eof_action=pass[vout]"
        else:
            fc += ";[fr]null[vout]"
        fc += ";[vout]format=yuv420p[final]"
        run([
            "ffmpeg", "-y", "-v", "error", *inputs,
            "-filter_complex", fc, "-map", "[final]",
            "-t", f"{target_dur:.3f}",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-an", out_mp4
        ])
        return out_mp4

    def frame_phone(src_webm, out_mp4, target_dur, cid=None, taps=None, start_offset=0.0):
        src_dur = probe_duration(src_webm)
        avail = max(1.0, src_dur - start_offset)
        speed = max(0.75, min(1.8, avail / target_dur))
        use_src = min(avail, target_dur * speed)
        # Exact measured cutout: O_phone_frame.png is 848x1756, cutout (34,34) size 780x1688
        scale_f = min(960 / pfh, 520 / pfw)
        fw = int(round(pfw * scale_f))
        fh = int(round(pfh * scale_f))
        fx = (1920 - fw) // 2
        fy = (1080 - fh) // 2
        sx = fx + int(round(34 * scale_f))
        sy = fy + int(round(34 * scale_f))
        sw = int(round(780 * scale_f))
        sh = int(round(1688 * scale_f))

        inputs = [
            "-f", "lavfi", "-i", f"color=c={VOID_HEX}:s=1920x1080:r=30:d={target_dur:.3f}",
            "-ss", f"{start_offset:.3f}", "-t", f"{use_src:.3f}", "-i", src_webm,
            "-loop", "1", "-i", phone_frame,
        ]
        fc = (
            f"[1:v]crop=390:844:0:0,setpts={1/speed:.5f}*PTS,fps=30,"
            f"scale={sw}:{sh}:force_original_aspect_ratio=increase,crop={sw}:{sh},format=rgba[vid];"
            f"[2:v]scale={fw}:{fh}[pfr];"
            f"[0:v][vid]overlay={sx}:{sy}:shortest=1[bgv];"
            f"[bgv][pfr]overlay={fx}:{fy}:shortest=1[fr]"
        )
        co = callouts.get(cid)
        if co:
            inputs += ["-itsoffset", "1.2", "-i", co]
            fc += f";[3:v]scale=620:-1[co];[fr][co]overlay=48:48:eof_action=pass[vout]"
        else:
            fc += ";[fr]null[vout]"
        fc += ";[vout]format=yuv420p[final]"

        base_tmp = out_mp4 + ".base.mp4"
        run([
            "ffmpeg", "-y", "-v", "error", *inputs,
            "-filter_complex", fc, "-map", "[final]",
            "-t", f"{target_dur:.3f}",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-an", base_tmp
        ])

        mapped_taps = []
        if taps:
            for ev in taps[:4]:
                if ev.get("x") is None or ev.get("y") is None:
                    continue
                rt = (ev["t"] - start_offset) / speed
                if 0.2 <= rt <= target_dur - 0.5:
                    # O_tap_ripple.mov is 256x256 -> center offset is -128
                    rx = int(sx + (ev["x"] / 390.0) * sw) - 128
                    ry = int(sy + (ev["y"] / 844.0) * sh) - 128
                    mapped_taps.append((rt, rx, ry))

        if mapped_taps:
            r_inputs = ["-i", base_tmp]
            r_fc = ""
            cur = "[0:v]"
            for i, (rt, rx, ry) in enumerate(mapped_taps):
                r_inputs += ["-itsoffset", f"{rt:.3f}", "-i", ripple_mov]
                nxt = f"[r{i}]"
                r_fc += f"{cur}[{i+1}:v]overlay={rx}:{ry}:eof_action=pass{nxt};"
                cur = nxt
            r_fc = r_fc.rstrip(";")
            run([
                "ffmpeg", "-y", "-v", "error", *r_inputs,
                "-filter_complex", r_fc, "-map", cur,
                "-t", f"{target_dur:.3f}",
                "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-an", out_mp4
            ])
            os.remove(base_tmp)
        else:
            os.replace(base_tmp, out_mp4)
        return out_mp4, [rt for rt, _, _ in mapped_taps]

    def frame_c3(s1_webm, s2_webm, out_mp4, target_dur=24.0):
        d1 = probe_duration(s1_webm)
        d2 = probe_duration(s2_webm)
        play_dur = target_dur - 1.0
        src_dur = min(d1, d2)
        speed = max(0.85, min(1.8, src_dur / play_dur))
        use_src = min(src_dur, play_dur * speed)

        scale_f = min(920 / pfh, 490 / pfw)
        fw = int(round(pfw * scale_f))
        fh = int(round(pfh * scale_f))
        lfx, lfy = 960 - fw - 56, (1080 - fh) // 2
        rfx, rfy = 960 + 56, (1080 - fh) // 2
        ox = int(round(34 * scale_f))
        oy = int(round(34 * scale_f))
        sw = int(round(780 * scale_f))
        sh = int(round(1688 * scale_f))

        inputs = [
            "-f", "lavfi", "-i", f"color=c={VOID_HEX}:s=1920x1080:r=30:d={target_dur:.3f}",
            "-t", f"{use_src:.3f}", "-i", s1_webm,
            "-t", f"{use_src:.3f}", "-i", s2_webm,
            "-loop", "1", "-i", phone_frame,
        ]
        fc = (
            f"[1:v]crop=390:844:0:0,setpts={1/speed:.5f}*PTS,fps=30,scale={sw}:{sh}:force_original_aspect_ratio=increase,crop={sw}:{sh},format=rgba[v1];"
            f"[2:v]crop=390:844:0:0,setpts={1/speed:.5f}*PTS,fps=30,scale={sw}:{sh}:force_original_aspect_ratio=increase,crop={sw}:{sh},format=rgba[v2];"
            f"[3:v]scale={fw}:{fh},split=2[pf1][pf2];"
            f"[0:v][v1]overlay={lfx+ox}:{lfy+oy}:shortest=1[b1];"
            f"[b1][v2]overlay={rfx+ox}:{rfy+oy}:shortest=1[b2];"
            f"[b2][pf1]overlay={lfx}:{lfy}:shortest=1[b3];"
            f"[b3][pf2]overlay={rfx}:{rfy}:shortest=1[b4]"
        )
        co = callouts.get("C3")
        if co:
            inputs += ["-itsoffset", "5.5", "-i", co]
            fc += ";[4:v]scale=660:-1[co3];[b4][co3]overlay=630:40:eof_action=pass[b5]"
        else:
            fc += ";[b4]null[b5]"
        if generic_callout:
            inputs += ["-itsoffset", "11.0", "-i", generic_callout]
            idx_g = 5 if co else 4
            fc += f";[{idx_g}:v]scale=600:-1[co3b];[b5][co3b]overlay=660:40:eof_action=pass[b6]"
        else:
            fc += ";[b5]null[b6]"
        fc += ";[b6]tpad=stop_mode=clone:stop_duration=1.0,format=yuv420p[vout]"
        run([
            "ffmpeg", "-y", "-v", "error", *inputs,
            "-filter_complex", fc, "-map", "[vout]",
            "-t", f"{target_dur:.3f}",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-an", out_mp4
        ])
        return out_mp4

    # Build segments
    segs = {}
    for mid in ["M1", "M2", "M3", "M4", "M5", "M6"]:
        dur = max(2.0, probe_duration(found[mid]))
        segs[mid] = (norm_motion(found[mid], dur, os.path.join(FRAMED, f"seg_{mid}.mp4")), dur)

    c1a = frame_desktop(os.path.join(RAW, "C1_landing.webm"), os.path.join(FRAMED, "seg_C1a.mp4"), 17.0, "C1", start_offset=3.5)
    c1b = frame_desktop(os.path.join(RAW, "C1b_browse.webm"), os.path.join(FRAMED, "seg_C1b.mp4"), 7.0, "C1", start_offset=0.5)
    c1_list = os.path.join(FRAMED, "c1.txt")
    with open(c1_list, "w") as f:
        f.write(f"file '{c1a}'\nfile '{c1b}'\n")
    c1_full = os.path.join(FRAMED, "seg_C1.mp4")
    run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", c1_list, "-c", "copy", c1_full])
    segs["C1"] = (c1_full, 24.0)

    c2_full, c2_taps = frame_phone(os.path.join(RAW, "C2_student_book.webm"), os.path.join(FRAMED, "seg_C2.mp4"), 25.0, "C2", events.get("C2", []))
    segs["C2"] = (c2_full, 25.0)

    c3_full = frame_c3(os.path.join(RAW, "C3_student1.webm"), os.path.join(RAW, "C3_student2.webm"), os.path.join(FRAMED, "seg_C3.mp4"), 24.0)
    segs["C3"] = (c3_full, 24.0)

    c4_full, c4_taps = frame_phone(os.path.join(RAW, "C4_ticket_waitlist.webm"), os.path.join(FRAMED, "seg_C4.mp4"), 19.0, "C4", events.get("C4", []), start_offset=5.0)
    segs["C4"] = (c4_full, 19.0)

    c5_full = frame_desktop(os.path.join(RAW, "C5_staff.webm"), os.path.join(FRAMED, "seg_C5.mp4"), 19.0, "C5", start_offset=4.0)
    segs["C5"] = (c5_full, 19.0)

    c6a = frame_desktop(os.path.join(RAW, "C6_admin_block.webm"), os.path.join(FRAMED, "seg_C6a.mp4"), 16.0, "C6", start_offset=4.0)
    c6b, c6_taps = frame_phone(os.path.join(RAW, "C6_student_notice.webm"), os.path.join(FRAMED, "seg_C6b.mp4"), 8.0, "C6", [], start_offset=4.0)
    c6_list = os.path.join(FRAMED, "c6.txt")
    with open(c6_list, "w") as f:
        f.write(f"file '{c6a}'\nfile '{c6b}'\n")
    c6_full = os.path.join(FRAMED, "seg_C6.mp4")
    run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", c6_list, "-c", "copy", c6_full])
    segs["C6"] = (c6_full, 24.0)

    order = [
        ("M1", "V1", 0.8, []),
        ("M2", "V2", 0.8, []),
        ("M3", None, 0.0, []),
        ("C1", "V3", 0.8, []),
        ("C2", "V4", 1.0, c2_taps),
        ("C3", "V5", 0.8, []),
        ("M4", "V6", 0.8, []),
        ("C4", "V7", 0.8, c4_taps),
        ("C5", "V8", 0.8, []),
        ("C6", None, 0.0, [t + 16.0 for t in c6_taps]),
        ("M5", "V9", 0.8, []),
        ("M6", "V10", 0.8, []),
    ]

    # Concatenate video segments with T_tile_wipe overlaid at each cut!
    concat_list = os.path.join(FRAMED, "master.txt")
    starts = []
    cur = 0.0
    with open(concat_list, "w") as f:
        for sid, _, _, _ in order:
            p, d = segs[sid]
            f.write(f"file '{p}'\n")
            starts.append(cur)
            cur += d
    total_dur = cur
    print(f"Total duration: {total_dur:.2f}s ({int(total_dur//60)}:{int(total_dur%60):02d})")

    joined = os.path.join(FRAMED, "joined_raw.mp4")
    run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", concat_list, "-c", "copy", joined])

    # Overlay T_tile_wipe at every cut boundary
    wipe_dur = probe_duration(wipe_mov)
    w_inputs = ["-i", joined]
    w_fc = ""
    prev = "[0:v]"
    for i in range(1, len(order)):
        wt = max(0.0, starts[i] - wipe_dur / 2.0)
        w_inputs += ["-itsoffset", f"{wt:.3f}", "-i", wipe_mov]
        nxt = f"[w{i}]"
        w_fc += f"{prev}[{i}:v]overlay=0:0:eof_action=pass{nxt};"
        prev = nxt
    w_fc = w_fc.rstrip(";")
    wiped = os.path.join(FRAMED, "wiped.mp4")
    run(["ffmpeg", "-y", "-v", "error", *w_inputs, "-filter_complex", w_fc, "-map", prev, "-t", f"{total_dur:.3f}", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-an", wiped])

    # Burn in IBM Plex Sans 36px white on solid #0B0618 caption bars
    cap_items = []
    voice_events = []
    for i, (sid, vid, voff, _) in enumerate(order):
        if not vid:
            continue
        vt = starts[i] + voff
        voice_events.append((vid, vt))
        for c in caps[vid]:
            cap_items.append((c["png"], vt + c["start"], vt + c["end"] + 0.12))

    c_inputs = ["-i", wiped]
    c_fc = ""
    prev = "[0:v]"
    for idx, (png, t0, t1) in enumerate(cap_items):
        c_inputs += ["-loop", "1", "-i", png]
        nxt = f"[c{idx}]"
        c_fc += f"{prev}[{idx+1}:v]overlay=0:0:enable='between(t,{t0:.3f},{t1:.3f})':shortest=1{nxt};"
        prev = nxt
    c_fc = c_fc.rstrip(";")
    captioned = os.path.join(FRAMED, "captioned.mp4")
    run(["ffmpeg", "-y", "-v", "error", *c_inputs, "-filter_complex", c_fc, "-map", prev, "-t", f"{total_dur:.3f}", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-an", captioned])

    # Audio mix: voice + ducked music (-20 LUFS, -8dB under VO) + click SFX + whoosh SFX -> -14 LUFS / -1.2 dBTP
    vo_in = []
    vo_fc = ""
    for idx, (vid, vt) in enumerate(voice_events):
        vo_in += ["-i", os.path.join(VOICE, f"{vid}.wav")]
        ms = int(round(vt * 1000))
        vo_fc += f"[{idx}:a]adelay={ms}|{ms}[va{idx}];"
    vo_fc += "".join(f"[va{i}]" for i in range(len(voice_events))) + f"amix=inputs={len(voice_events)}:normalize=0,apad=whole_dur={total_dur:.3f}[vout]"
    vo_track = os.path.join(FRAMED, "voice_track.wav")
    run(["ffmpeg", "-y", "-v", "error", *vo_in, "-filter_complex", vo_fc, "-map", "[vout]", "-t", f"{total_dur:.3f}", "-ar", "48000", "-ac", "2", vo_track])

    click_wav = os.path.join(MUSIC, "click.wav")
    whoosh_wav = os.path.join(MUSIC, "whoosh.wav")
    music_wav = os.path.join(MUSIC, "music_105bpm.wav")

    sfx_ev = [(whoosh_wav, max(0.0, starts[i] - 0.15), 0.35) for i in range(1, len(order))]
    for i, (_, _, _, taps) in enumerate(order):
        for rt in taps:
            sfx_ev.append((click_wav, starts[i] + rt, 0.55))
    sfx_in = []
    sfx_fc = ""
    for idx, (sp, st, vol) in enumerate(sfx_ev):
        sfx_in += ["-i", sp]
        ms = int(round(st * 1000))
        sfx_fc += f"[{idx}:a]volume={vol},adelay={ms}|{ms}[sa{idx}];"
    sfx_fc += "".join(f"[sa{i}]" for i in range(len(sfx_ev))) + f"amix=inputs={len(sfx_ev)}:normalize=0,apad=whole_dur={total_dur:.3f}[sout]"
    sfx_track = os.path.join(FRAMED, "sfx_track.wav")
    run(["ffmpeg", "-y", "-v", "error", *sfx_in, "-filter_complex", sfx_fc, "-map", "[sout]", "-t", f"{total_dur:.3f}", "-ar", "48000", "-ac", "2", sfx_track])

    final_audio = os.path.join(FRAMED, "final_mix.wav")
    mix_fc = (
        f"[0:a]loudnorm=I=-20:TP=-2:LRA=9,atrim=0:{total_dur:.3f},asetpts=PTS-STARTPTS[mus];"
        f"[1:a]asplit=2[vo_sc][vo_main];"
        f"[mus][vo_sc]sidechaincompress=threshold=0.025:ratio=6:attack=35:release=380:makeup=1[mus_duck];"
        f"[vo_main]volume=1.35[vo_boost];"
        f"[mus_duck][vo_boost][2:a]amix=inputs=3:normalize=0:duration=first,"
        f"loudnorm=I=-14:TP=-1.2:LRA=9[aout]"
    )
    run([
        "ffmpeg", "-y", "-v", "error",
        "-i", music_wav, "-i", vo_track, "-i", sfx_track,
        "-filter_complex", mix_fc, "-map", "[aout]",
        "-t", f"{total_dur:.3f}", "-ar", "48000", "-ac", "2", final_audio
    ])

    out_mp4 = os.path.join(OUT, "slotwise_devduel_r1.mp4")
    run([
        "ffmpeg", "-y", "-v", "error",
        "-i", captioned, "-i", final_audio,
        "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart",
        "-shortest", out_mp4
    ])
    print(f"DONE! {out_mp4} ({probe_duration(out_mp4):.2f}s)")

if __name__ == "__main__":
    main()
