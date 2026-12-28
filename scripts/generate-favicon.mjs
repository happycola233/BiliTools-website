import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';

// 标签页尺寸下去掉应用图标四周的透明留白。ICO 的单个图像条目直接使用 PNG。
export async function generateFavicon(source, destination) {
  const size = 48;
  const png = await sharp(source)
    .trim()
    .resize(size, size, { fit: 'contain', background: 'transparent' })
    .png()
    .toBuffer();
  const header = Buffer.alloc(22); // 6 字节 ICONDIR + 16 字节 ICONDIRENTRY
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  header[6] = header[7] = size;
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(32, 12);
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(header.length, 18);
  await writeFile(destination, Buffer.concat([header, png]));
}
