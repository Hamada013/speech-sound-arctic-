// Phone icons from the app's own transparent logo. Requires Sharp (ARTIC_SHARP may point to it).
const sharp = require(process.env.ARTIC_SHARP || 'sharp'), path = require('node:path');
const root = path.resolve(__dirname, '..'), CLEAR = { r: 0, g: 0, b: 0, alpha: 0 }, SOFT = '#fbe6ec';
(async () => {
  // Clear background for the app and the boards, the app's soft colour for the two icons a phone cuts to its own shape.
  for (const [name, size, scale, background] of [
    ['icon-192', 192, .98, CLEAR], ['icon-512', 512, .98, CLEAR], ['apple-touch-icon', 180, .86, SOFT], ['icon-maskable-512', 512, .7, SOFT]
  ]) {
    const inset = Math.round(size * scale);
    const logo = await sharp(path.join(root, '../assets/logo.webp')).trim().resize(inset, inset, { fit: 'inside' }).png().toBuffer();
    await sharp({ create: { width: size, height: size, channels: 4, background } })
      .composite([{ input: logo, gravity: 'center' }]).png().toFile(path.join(root, 'assets/icons', name + '.png'));
  }
  console.log('Built app icons.');
})().catch(error => { console.error(error); process.exitCode = 1; });
