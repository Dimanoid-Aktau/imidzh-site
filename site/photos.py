"""Фото салона → assets: ужимаем под веб (ширина 1100, jpeg q82)."""
import pathlib
from PIL import Image, ImageOps

SRC = pathlib.Path('../Фото для сайта')
OUT = pathlib.Path('src/photos')
OUT.mkdir(exist_ok=True)

NAMES = {
    'Женский зал': 'women.jpg',
    'Мужской зал': 'men.jpg',
    'Покраска волос': 'colour.jpg',
    'Макияж': 'makeup.jpg',
    'Маникюр': 'nails.jpg',
    'Косметолог': 'skin.jpg',
    'Шугаринг': 'sugaring.jpg',
    'Детские стрижки': 'kids.jpg',
    'Блок награда 2ГИС': 'award.jpg',
}

for ru, out in NAMES.items():
    src = SRC / f'{ru}.jpg'
    if not src.exists():
        raise SystemExit(f'нет файла: {src}')
    im = ImageOps.exif_transpose(Image.open(src)).convert('RGB')
    w = 1100
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save(OUT / out, 'JPEG', quality=82, optimize=True, progressive=True)
    print(f'{out}: {im.size[0]}x{im.size[1]}, {(OUT / out).stat().st_size // 1024} КБ')
