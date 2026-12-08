const faces = [
  {
    family: 'Fredoka',
    file: new URL('../assets/fonts/fredoka-bold.woff2', import.meta.url),
    weight: '700',
  },
  {
    family: 'Nunito',
    file: new URL('../assets/fonts/nunito.woff2', import.meta.url),
    weight: '400 700',
  },
];

/** Load local fonts before Phaser rasterizes the first scene's text. */
export async function loadGameFonts(): Promise<void> {
  await Promise.allSettled(
    faces.map(async ({ family, file, weight }) => {
      const face = new FontFace(family, `url("${file.href}") format("woff2")`, { weight });
      document.fonts.add(await face.load());
    }),
  );
}
