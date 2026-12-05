import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Knex } from 'knex';
import { DiskMediaStore } from '../../core/media/media-store.js';
import { DIALECTS, closeTestDb, testDb } from '../../testing.js';
import { KnexMediaRepository } from './media.repository.js';
import { LARGE_IMAGE_BYTES, MediaService } from './media.service.js';

describe.each(DIALECTS)('shrinking pictures uploaded earlier (%s)', (dialect) => {
  let db: Knex;
  let dir: string;
  let media: MediaService;

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'quizzem-'));
    process.env.QUIZZEM_DATA_DIR = dir;
    db = await testDb(dialect);
    media = new MediaService(new DiskMediaStore(), new KnexMediaRepository(db));
  });
  afterEach(async () => {
    await closeTestDb(db);
    rmSync(dir, { recursive: true, force: true });
    delete process.env.QUIZZEM_DATA_DIR;
  });

  const bytes = (n: number, fill = 1) => [Buffer.alloc(n, fill)];

  it('lists only big JPEG, PNG and WebP pictures', async () => {
    const big = await media.upload(bytes(LARGE_IMAGE_BYTES), 'image/jpeg', 'big.jpg');
    await media.upload(bytes(1000), 'image/png', 'small.png');
    await media.upload(bytes(LARGE_IMAGE_BYTES, 2), 'image/gif', 'anim.gif');
    await media.upload(bytes(LARGE_IMAGE_BYTES, 3), 'video/mp4', 'clip.mp4');
    expect((await media.largeImages()).map((m) => m.id)).toEqual([big.id]);
  });

  it('swaps in a smaller copy under the same id', async () => {
    const big = await media.upload(bytes(LARGE_IMAGE_BYTES), 'image/jpeg', 'big.jpg');
    const small = await media.replaceImage(big.id, bytes(5000, 7), 'image/webp', 'big.webp');
    expect(small).toMatchObject({ id: big.id, mime: 'image/webp', size: 5000, name: 'big.webp' });
    expect(await media.get(big.id)).toMatchObject({ mime: 'image/webp', size: 5000 });
    expect(await media.largeImages()).toEqual([]);
  });

  it('refuses anything but a smaller picture for a picture', async () => {
    const big = await media.upload(bytes(LARGE_IMAGE_BYTES), 'image/jpeg', 'big.jpg');
    const clip = await media.upload(bytes(LARGE_IMAGE_BYTES, 3), 'video/mp4', 'clip.mp4');
    await expect(media.replaceImage(big.id, bytes(100), 'video/mp4', 'x.mp4')).rejects.toThrow('Only a picture');
    await expect(media.replaceImage(clip.id, bytes(100), 'image/webp', 'x.webp')).rejects.toThrow('No such picture');
    await expect(media.replaceImage(big.id, bytes(LARGE_IMAGE_BYTES, 9), 'image/webp', 'x.webp')).rejects.toThrow('not smaller');
    expect(await media.get(big.id)).toMatchObject({ mime: 'image/jpeg', size: LARGE_IMAGE_BYTES });
  });
});
