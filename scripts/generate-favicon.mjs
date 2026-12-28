import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';

// 以小电视主体的中心取景。按透明度裁边会把底部阴影算进去，导致主体偏上。
export async function generateFavicon(source, destination) {
  const size = 48;
  const icon = sharp(source);
  const { width } = await icon.metadata();
  // 从 192px 方形画布居中取 120px，24px 标签图标里的小电视约宽 20px。
  const inset = Math.round((width * 3) / 16);
  const crop = width - 2 * inset;
  const png = await icon
    .extract({ left: inset, top: inset, width: crop, height: crop })
    .resize(size, size)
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
