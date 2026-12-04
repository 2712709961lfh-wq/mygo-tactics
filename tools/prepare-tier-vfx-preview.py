from pathlib import Path
import sys
from PIL import Image

root = Path(__file__).resolve().parents[1]
out = root / 'docs' / 'previews'
if '--banshee' in sys.argv:
    strip = Image.open(root / '.tmp-banshee.png')
    samples = Image.new('RGB', (576, 324 * 5))
    for n, f in enumerate([10, 20, 27, 32, 39]):
        samples.paste(strip.crop((0, f * 324, 576, (f + 1) * 324)), (0, n * 324))
    palette = samples.quantize(colors=256)
    frames = [strip.crop((0, f * 324, 576, (f + 1) * 324)).convert('RGB').quantize(palette=palette, dither=Image.Dither.NONE) for f in range(48)]
    frames[0].save(out / 'banshee-vfx.gif', save_all=True, append_images=frames[1:], duration=[50] * 47 + [500], loop=0, optimize=False, disposal=2)
    strip.close()
    (root / '.tmp-banshee.png').unlink()
    print('Wrote banshee-vfx.gif')
    sys.exit(0)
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
