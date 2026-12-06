"""兩個遊戲的圖片改用 WebP（載入速度，見 docs/LOAD-SPEED.md）。原檔保留不動。

python3 scripts/build-game-images.py
- 飛行遊戲：vendor/game1-frameless/assets/ 的四張 PNG → 同資料夾同名 .webp（game.js 載入 .webp）。
- 配對遊戲：vendor/game2/images/ 的原作副本 → images/game2/ 同名 .webp（副本雜湊不變，頁面改引用這裡）。
畫質 88、透明度無損：放大兩倍比對看不出差別，總量約為原本的五分之一。需要 Pillow（含 WebP）。
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
QUALITY = dict(format='WEBP', quality=88, alpha_quality=100, method=6)


def convert(source: Path, target: Path) -> tuple[int, int]:
    target.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(source) as image:
        image.save(target, **QUALITY)
    return source.stat().st_size, target.stat().st_size


def main() -> None:
    pairs = [(ROOT / 'vendor/game1-frameless/assets' / f'{name}.png', ROOT / 'vendor/game1-frameless/assets' / f'{name}.webp')
             for name in ('santa-reindeer', 'winter-village', 'obstacles', 'handwriting')]
    pairs += [(path, ROOT / 'images/game2' / f'{path.stem}.webp')
              for path in sorted((ROOT / 'vendor/game2/images').iterdir()) if path.suffix.lower() == '.png']
    before = after = 0
    for source, target in pairs:
        a, b = convert(source, target); before += a; after += b
        print(f'{target.relative_to(ROOT)}  {a // 1024} KB → {b // 1024} KB')
    print(f'共 {len(pairs)} 張：{before / 1e6:.1f} MB → {after / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
