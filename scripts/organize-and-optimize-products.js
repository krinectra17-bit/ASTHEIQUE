const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const sourceDir = path.join(__dirname, '..', 'temp_products_extracted');
const targetDir = path.join(__dirname, '..', 'public', 'products', 'actual');
const targetWebpDir = path.join(targetDir, 'webp');

if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}
if (!fs.existsSync(targetWebpDir)) {
  fs.mkdirSync(targetWebpDir, { recursive: true });
}

const photoMappings = [
  {
    rawName: 'WhatsApp Image 2026-11-19 at 15.16.11.jpeg',
    slug: 'hello-kitty-tutu-plush',
    title: 'Hello Kitty Ballerina Tutu Plush Doll',
    category: 'Gifts & Collections / Plush Toys',
    description: 'White plush Hello Kitty doll dressed in a soft pink ballerina tutu with snowflake embroidery and signature head bow.',
  },
  {
    rawName: 'WhatsApp Image 2026-11-19 at 15.16.28.jpeg',
    slug: 'pink-kitten-bell-plush',
    title: 'Fluffy Pink Kitten Plush with Golden Bell Collar',
    category: 'Gifts & Collections / Plush Toys',
    description: 'Pastel pink fluffy kitten plush with deep blue eyes, red collar with golden bell, and embroidered paw pads.',
  },
  {
    rawName: 'WhatsApp Image 2026-11-19 at 15.16.57.jpeg',
    slug: 'kuromi-charm-winter-gloves',
    title: 'Kuromi Lavender Knitted Winter Gloves with Character Finger Charms',
    category: 'Lifestyle Accessories / Winter Wear',
    description: 'Soft knit lavender winter gloves featuring a center Kuromi plush face patch and 3D character charms on each finger tip.',
  },
  {
    rawName: 'WhatsApp Image 2026-11-19 at 15.17.15.jpeg',
    slug: 'bunny-charm-winter-gloves',
    title: 'Bunny Face Lavender Knitted Winter Gloves with Character Finger Charms',
    category: 'Lifestyle Accessories / Winter Wear',
    description: 'Soft knit lavender winter gloves featuring a center plush bunny face with floppy ears and 3D character charms on each finger tip.',
  },
  {
    rawName: 'WhatsApp Image 2026-11-19 at 15.17.28.jpeg',
    slug: 'my-melody-hooded-plush-scarf',
    title: 'Sanrio My Melody Plush Hooded Scarf with Mittens',
    category: 'Lifestyle Accessories / Winter Wear',
    description: 'Ultra-soft pink faux fur hooded winter scarf with My Melody bunny ears, turquoise bow, and integrated pocket mittens.',
  },
  {
    rawName: 'WhatsApp Image 2026-11-19 at 15.18.50.jpeg',
    slug: 'happy-sunday-vacuum-cups',
    title: 'Happy Sunday Portable Insulated Vacuum Tumbler Cups (Set of 4 Colorways)',
    category: 'Kitchen & Daily Essentials / Drinkware',
    description: '350ml double-wall insulated stainless steel travel tumblers with leak-proof character lids and portable silicone carry straps.',
  },
];

async function processImages() {
  console.log('--- PROCESSING AND OPTIMIZING ACTUAL PRODUCT PHOTOGRAPHS ---');
  const results = [];

  for (const item of photoMappings) {
    const srcPath = path.join(sourceDir, item.rawName);
    if (!fs.existsSync(srcPath)) {
      console.warn(`File not found: ${srcPath}`);
      continue;
    }

    const jpegDest = path.join(targetDir, `${item.slug}.jpeg`);
    const webpDest = path.join(targetWebpDir, `${item.slug}.webp`);

    // Copy high-res original JPEG
    fs.copyFileSync(srcPath, jpegDest);

    // Optimize to WebP
    const metadata = await sharp(srcPath).metadata();
    await sharp(srcPath)
      .webp({ quality: 85, effort: 6 })
      .toFile(webpDest);

    const origStats = fs.statSync(jpegDest);
    const webpStats = fs.statSync(webpDest);

    results.push({
      slug: item.slug,
      title: item.title,
      width: metadata.width,
      height: metadata.height,
      origKB: (origStats.size / 1024).toFixed(1),
      webpKB: (webpStats.size / 1024).toFixed(1),
      savedRatio: `${(((origStats.size - webpStats.size) / origStats.size) * 100).toFixed(1)}%`,
      publicJpegUrl: `/products/actual/${item.slug}.jpeg`,
      publicWebpUrl: `/products/actual/webp/${item.slug}.webp`,
    });
  }

  console.log(JSON.stringify(results, null, 2));

  // Write catalog manifest of actual products
  const manifestPath = path.join(__dirname, '..', 'public', 'products', 'actual', 'products-manifest.json');
  fs.writeFileSync(
    manifestPath,
    JSON.stringify(
      {
        totalPhotosFound: results.length,
        extractedAt: new Date().toISOString(),
        products: photoMappings.map((m, idx) => ({
          ...m,
          ...results[idx],
        })),
      },
      null,
      2
    )
  );
  console.log(`\nManifest written to: ${manifestPath}`);
}

processImages().catch(console.error);
