"""Fine brushed grain laid over the metal parts of the interface. Tiles in both directions.

    blender -b -P scripts/art/grain.py -- src/assets/season27/grain.webp
"""

import sys
from pathlib import Path

import bpy
import numpy as np

OUT = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
SIZE = 192

noise = np.random.default_rng(27).standard_normal((SIZE, SIZE))
fx = np.fft.fftfreq(SIZE)[None, :]
fy = np.fft.fftfreq(SIZE)[:, None]
# Long streaks along x, plus a little even grain so it does not read as lines.
streak = np.fft.ifft2(np.fft.fft2(noise) * np.exp(-((fx * 24) ** 2) - (fy * 1.3) ** 2)).real
grain = np.fft.ifft2(np.fft.fft2(noise.T) * np.exp(-((fx * 2.2) ** 2) - (fy * 2.2) ** 2)).real
value = streak / streak.std() + 0.55 * grain / grain.std()

pixels = np.zeros((SIZE, SIZE, 4), dtype=np.float32)
pixels[..., :3] = (value > 0)[..., None]
pixels[..., 3] = np.clip(np.abs(value) * np.where(value > 0, 0.003, 0.009), 0, 0.035)

image = bpy.data.images.new("grain", SIZE, SIZE, alpha=True)
image.alpha_mode = "STRAIGHT"
image.pixels.foreach_set(pixels.ravel())
image.file_format = "WEBP"
image.filepath_raw = str(OUT)
image.save()
