const fs = require('fs');
const path = require('path');

function getJpegDimensions(buffer) {
  let offset = 2; // skip SOI marker (0xFFD8)
  while (offset < buffer.length) {
    if (buffer[offset] !== 0xFF) {
      break;
    }
    const marker = buffer[offset + 1];
    // Check for SOF markers (SOF0: 0xC0, SOF2: 0xC2, etc.)
    if (marker === 0xC0 || marker === 0xC1 || marker === 0xC2) {
      const height = buffer.readUInt16BE(offset + 5);
      const width = buffer.readUInt16BE(offset + 7);
      return { width, height };
    } else {
      const length = buffer.readUInt16BE(offset + 2);
      offset += 2 + length;
    }
  }
  return { width: null, height: null };
}

const dir = path.join(__dirname, '..', 'temp_products_extracted');
const files = fs.readdirSync(dir);

console.log('--- EXTRACTED IMAGES AUDIT ---');
files.forEach((file) => {
  const filePath = path.join(dir, file);
  const stats = fs.statSync(filePath);
  const buf = fs.readFileSync(filePath);
  const { width, height } = getJpegDimensions(buf);
  console.log({
    file,
    sizeKB: (stats.size / 1024).toFixed(1),
    width,
    height,
    aspectRatio: width && height ? (width / height).toFixed(2) : 'unknown',
  });
});
