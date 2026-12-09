import jetbrainsCyrillic from './fonts/jetbrains-mono-cyrillic.woff2';
import jetbrainsLatin from './fonts/jetbrains-mono-latin.woff2';
import manropeCyrillic from './fonts/manrope-cyrillic.woff2';
import manropeLatin from './fonts/manrope-latin.woff2';

const CYRILLIC = 'U+0400-052F, U+2116';
const LATIN = 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+2074, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD';
const loaded = new WeakMap<Document, Promise<void>>();

export function loadGraphFonts(document: Document): Promise<void> {
  const existing = loaded.get(document);
  if (existing) return existing;

  const load = async () => {
    const faces = [
      new FontFace('Clew Manrope', `url(${manropeLatin})`, { weight: '200 800', unicodeRange: LATIN }),
      new FontFace('Clew Manrope', `url(${manropeCyrillic})`, { weight: '200 800', unicodeRange: CYRILLIC }),
      new FontFace('Clew JetBrains Mono', `url(${jetbrainsLatin})`, { weight: '100 800', unicodeRange: LATIN }),
      new FontFace('Clew JetBrains Mono', `url(${jetbrainsCyrillic})`, { weight: '100 800', unicodeRange: CYRILLIC }),
    ];
    await Promise.allSettled(faces.map(async face => document.fonts.add(await face.load())));
  };
  const pending = load();
  loaded.set(document, pending);
  return pending;
}
