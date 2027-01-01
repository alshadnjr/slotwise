import os, json, textwrap
from PIL import Image, ImageDraw, ImageFont

VOICE_DIR = "/Users/alshadh/slotwise-new/video/edit/voice"
CAP_DIR = "/Users/alshadh/slotwise-new/video/edit/assets/captions"
os.makedirs(CAP_DIR, exist_ok=True)

with open(os.path.join(VOICE_DIR, "durations.json")) as f:
    voice_meta = json.load(f)

FONT_PATH = "/System/Library/Fonts/Avenir Next.ttc"
font = ImageFont.truetype(FONT_PATH, 34, index=2)  # DemiBold

def split_chunks(text, max_chars=42):
    """Split text into chunks of at most 2 lines x max_chars characters."""
    words = text.split()
    lines = []
    cur = ""
    for w in words:
        cand = (cur + " " + w).strip()
        if len(cand) <= max_chars:
            cur = cand
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    # Group lines into pairs (max 2 lines per caption card)
    chunks = []
    for i in range(0, len(lines), 2):
        pair = lines[i:i+2]
        for ln in pair:
            assert len(ln) <= max_chars, f"Line too long ({len(ln)}): {ln}"
        chunks.append(pair)
    return chunks

def render_caption(lines, out_path):
    W, H = 1920, 1080
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    line_h = 46
    widths = [d.textbbox((0, 0), ln, font=font)[2] for ln in lines]
    max_w = max(widths)
    pad_x, pad_y = 34, 18
    box_w = max_w + pad_x * 2
    box_h = len(lines) * line_h + pad_y * 2 - 4
    bx = (W - box_w) // 2
    by = 1080 - 68 - box_h  # Bottom safe area (68px margin)
    d.rounded_rectangle([bx, by, bx + box_w, by + box_h], radius=16, fill=(13, 6, 24, 224), outline=(108, 43, 255, 130), width=2)
    for i, ln in enumerate(lines):
        ty = by + pad_y + i * line_h + 18
        d.text((W // 2, ty), ln, fill=(255, 249, 242, 255), font=font, anchor="mm")
    img.save(out_path)

manifest = {}
for vid, info in voice_meta.items():
    chunks = split_chunks(info["text"], 42)
    dur = info["duration"]
    total_chars = sum(len(" ".join(c)) for c in chunks)
    t_cursor = 0.0
    entries = []
    for idx, pair in enumerate(chunks):
        c_chars = len(" ".join(pair))
        c_dur = dur * (c_chars / max(1, total_chars))
        p = os.path.join(CAP_DIR, f"{vid}_{idx}.png")
        render_caption(pair, p)
        entries.append({
            "png": p,
            "start": round(t_cursor, 3),
            "end": round(t_cursor + c_dur, 3),
            "lines": pair,
        })
        t_cursor += c_dur
    manifest[vid] = entries
    print(f"{vid}: {len(chunks)} cards (all <= 2x42 chars)")

with open(os.path.join(CAP_DIR, "manifest.json"), "w") as f:
    json.dump(manifest, f, indent=2)
print("Saved captions manifest.json")
