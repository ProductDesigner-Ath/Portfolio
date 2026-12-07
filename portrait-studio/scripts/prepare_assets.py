"""Generate portrait, cutout, and packed inverse-depth/matte textures."""
import argparse
from pathlib import Path

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageFilter, ImageOps

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("image", type=Path)
parser.add_argument("--depth", type=Path, required=True)
parser.add_argument("--matte", type=Path, required=True)
parser.add_argument("--output", type=Path, default=Path("public/assets"))
parser.add_argument("--reference-refinement", action="store_true")
args = parser.parse_args()

image = ImageOps.exif_transpose(Image.open(args.image)).convert("RGB")
image.thumbnail((1100, 1500), Image.Resampling.LANCZOS)
args.output.mkdir(parents=True, exist_ok=True)
image.save(args.output / "portrait.webp", quality=95)
size = (round(720 * image.width / image.height), 720)

options = ort.SessionOptions()
options.intra_op_num_threads = 3

def infer(model, dimensions, normalize):
    session = ort.InferenceSession(str(model), options, providers=["CPUExecutionProvider"])
    resized = np.asarray(image.resize(dimensions, Image.Resampling.BICUBIC), dtype=np.float32) / 255
    tensor = normalize(resized).transpose(2, 0, 1)[None].astype(np.float32)
    return session.run(None, {session.get_inputs()[0].name: tensor})[0].squeeze()

mean = np.array([.485, .456, .406])
std = np.array([.229, .224, .225])
depth_size = (max(28, round(518 * image.width / image.height / 14) * 14), 518)
depth = infer(args.depth, depth_size, lambda values: (values - mean) / std)
matte = infer(args.matte, (320, 320), lambda values: (values / values.max() - mean) / std)

def resize_float(values):
    return np.array(Image.fromarray(values.astype(np.float32)).resize(size, Image.Resampling.BICUBIC))

alpha = np.clip((resize_float(matte) - .12) / .78, 0, 1)
depth = resize_float(depth)
valid = depth[alpha > .94]
if not valid.size:
    raise ValueError("The matte model did not find a confident foreground")
low, high = np.percentile(valid, (1, 99))
depth = np.clip((depth - low) / max(high - low, 1e-6), 0, 1) * .76 + .12

if args.reference_refinement:
    y, x = np.mgrid[0:size[1], 0:size[0]]
    x, y = x / size[0], y / size[1]
    def bump(cx, cy, wx, wy):
        return np.exp(-(((x-cx)/wx)**2 + ((y-cy)/wy)**2) / 2)
    depth += .08 * bump(.487, .471, .035, .036)
    depth += .025 * (bump(.35, .43, .050, .026) + bump(.62, .43, .050, .026))
    depth -= .045 * (bump(.19, .48, .030, .060) + bump(.785, .48, .030, .060))
    depth += .03 * bump(.50, .75, .25, .07)

def byte(values):
    return np.round(255 * np.clip(values, 0, 1)).astype(np.uint8)

packed = Image.fromarray(np.stack([byte(depth), byte(alpha), byte(depth)], axis=2))
packed.save(args.output / "depth.webp", lossless=True)
Image.fromarray(byte(depth)).save(args.output / "depth-preview.png", optimize=True)
cutout = image.convert("RGBA")
cutout.putalpha(Image.fromarray(byte(alpha)).resize(image.size, Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(.4)))
cutout.save(args.output / "cutout.webp", quality=92)
