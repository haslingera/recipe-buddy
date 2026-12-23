# Makes the web version's font files (assets/fonts/*.woff2) from the font packages: compressed, and IBM Plex Sans in two
# parts, the Latin letters and the rest (see src/fontFiles.web.ts). Only needed when a font changes:
#   pip install fonttools brotli && python scripts/web-fonts.py
#
# IBM Plex's license (SIL OFL) reserves the name "Plex" for the unchanged files, so inside the changed ones the font is
# called "RecipeBuddy Sans"; its copyright and license stay in the file and beside it. DM Sans reserves no name.
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

PACKAGES = 'node_modules/@expo-google-fonts'
OUT = 'assets/fonts'
# Latin with accents (Vietnamese too), punctuation, currencies, fractions, arrows, math, shapes, ligatures
LATIN = '0000-024F,02B0-036F,1E00-1EFF,2000-20CF,2100-218F,2190-23FF,2500-27BF,2B00-2BFF,FB00-FB06,FFFD-FFFD'


def in_latin(code):
    return any(int(a, 16) <= code <= int(b, 16) for a, b in (part.split('-') for part in LATIN.split(',')))


def make(source, target, keep, rename=False):
    font = TTFont(f'{PACKAGES}/{source}')
    options = Options()
    options.layout_features = ['*']
    options.name_IDs = ['*']
    subsetter = Subsetter(options)
    subsetter.populate(unicodes=[code for code in font.getBestCmap() if keep(code)])
    subsetter.subset(font)
    if rename:
        for record in font['name'].names:
            if record.nameID in (1, 3, 4, 6, 16, 18, 21, 25):
                record.string = record.toUnicode().replace('IBM Plex Sans', 'RecipeBuddy Sans').replace('IBMPlexSans', 'RecipeBuddySans')
    font.flavor = 'woff2'
    font.save(f'{OUT}/{target}.woff2')
    codes = sorted(font.getBestCmap())
    print(target, len(codes), 'letters', f'U+{codes[0]:04X} to U+{codes[-1]:04X}')


make('dm-sans/600SemiBold/DMSans_600SemiBold.ttf', 'display-semibold', lambda code: True)
for weight, name in (('400Regular', 'regular'), ('500Medium', 'medium'), ('600SemiBold', 'semibold')):
    file = f'ibm-plex-sans/{weight}/IBMPlexSans_{weight}.ttf'
    make(file, f'body-{name}', in_latin, rename=True)
    make(file, f'body-{name}-more', lambda code: not in_latin(code), rename=True)
