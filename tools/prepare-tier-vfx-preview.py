from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
out = root / 'docs' / 'previews'
for name in ['melee', 'classes', 'spells', 'dark', 'light']:
    strip = Image.open(root / f'.tmp-tier-{name}.png')
    # One global palette keeps particles from flickering between frames.
    samples = Image.new('RGB', (1152, 648 * 5))
    for n, f in enumerate([9, 18, 27, 36, 45]):
        samples.paste(strip.crop((0, f * 648, 1152, (f + 1) * 648)), (0, n * 648))
    palette = samples.quantize(colors=256)
    frames = [strip.crop((0, f * 648, 1152, (f + 1) * 648)).convert('RGB').quantize(palette=palette, dither=Image.Dither.NONE) for f in range(60)]
    frames[0].save(out / f'pixelfx-native-{name}.gif', save_all=True, append_images=frames[1:], duration=[60] * 59 + [500], loop=0, optimize=False, disposal=2)
    print(f'Wrote pixelfx-native-{name}.gif')
    strip.close()
    (root / f'.tmp-tier-{name}.png').unlink()
