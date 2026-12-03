"""Encode the real BattleScene Nosferatu frames rendered with --drain."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1] / 'docs/previews'
strip = Image.open(root / 'drain-vfx-strip.png')
frames = [strip.crop((0, i * 324, 576, (i + 1) * 324)).convert('RGB') for i in range(60)]
samples = Image.new('RGB', (576, 972))
for row, index in enumerate([32, 42, 52]):
    samples.paste(frames[index], (0, row * 324))
palette = samples.quantize(colors=256)
frames = [frame.quantize(palette=palette, dither=Image.Dither.NONE) for frame in frames]
frames[0].save(root / 'drain-vfx-battle.gif', save_all=True, append_images=frames[1:],
               duration=[39] * 59 + [700], loop=0, disposal=2, optimize=False)
print('Wrote drain-vfx-battle.gif (60 production BattleScene frames).')
