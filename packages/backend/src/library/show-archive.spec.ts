import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { SqliteMediaRepository, SqliteShowRepository } from '../db/sqlite-repositories.js';
import { openDatabase } from '../db/sqlite.js';
import { DiskMediaStore } from '../media/media-store.js';
import { MediaService } from '../media/media.service.js';
import { ShowArchiveService, mediaRefs, remapMedia } from './show-archive.js';

describe('show archive', () => {
  let db: DatabaseSync;
  let dir: string;
  let shows: SqliteShowRepository;
  let media: MediaService;
  let archive: ShowArchiveService;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'quizzem-'));
    process.env.QUIZZEM_DATA_DIR = dir;
    db = openDatabase(':memory:');
    shows = new SqliteShowRepository(db);
    media = new MediaService(new DiskMediaStore(), new SqliteMediaRepository(db));
    archive = new ShowArchiveService(shows, media);
  });
  afterEach(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
    delete process.env.QUIZZEM_DATA_DIR;
  });

  async function showWithImage() {
    const png = await media.upload([Buffer.from('fake png')], 'image/png', 'cat.png');
    const show = await shows.create({
      title: 'Cats & Dogs!',
      teams: [{ id: 'red', name: 'Red', color: '#ff0000' }],
      games: [
        {
          title: 'Which animal?',
          type: 'buzzer',
          config: { questions: [{ prompt: 'Who?', answer: 'Cat', media: { id: png.id, kind: 'image', name: 'cat.png' } }] },
        },
      ],
    });
    return { show, png };
  }

  it('stores the same content once', async () => {
    const a = await media.upload([Buffer.from('same')], 'audio/mpeg', 'a.mp3');
    const b = await media.upload([Buffer.from('sa'), Buffer.from('me')], 'audio/mpeg', 'b.mp3');
    expect(a.id).not.toBe(b.id);
    expect(a.file).toBe(b.file);
    await expect(media.upload([Buffer.from('x')], 'text/html', 'x.html')).rejects.toThrow('Only images');
  });

  it('export → import gives a new show with the same content and new media ids', async () => {
    const { show, png } = await showWithImage();
    const { filename, data } = await archive.export(show.id);
    expect(filename).toBe('cats-dogs.zip');
    expect(Object.keys(unzipSync(data)).sort()).toEqual([`media/${png.file}`, 'show.json']);

    const copy = await archive.import(data);
    expect(copy.id).not.toBe(show.id);
    expect(copy.title).toBe(show.title);
    const [ref] = mediaRefs(copy.games);
    expect(ref).toMatchObject({ kind: 'image', name: 'cat.png' });
    expect(ref.id).not.toBe(png.id);
    expect((await media.get(ref.id))?.file).toBe(png.file);
    expect((await media.get(ref.id))?.showId).toBe(copy.id);
  });

  it('rejects files that are not show archives', async () => {
    await expect(archive.import(strToU8('nope'))).rejects.toThrow('Not a valid show file');
    await expect(archive.import(zipSync({ 'x.txt': strToU8('hi') }))).rejects.toThrow('show.json is missing');
    const newer = zipSync({ 'show.json': strToU8(JSON.stringify({ format: 'quizzem-show', version: 99 })) });
    await expect(archive.import(newer)).rejects.toThrow('newer version');
  });

  it('ignores paths outside media/ and drops broken media references', async () => {
    const json = {
      format: 'quizzem-show',
      version: 1,
      title: 'Evil',
      teams: [{ id: 'a', name: 'A', color: '#000000' }],
      games: [{ title: 'G', type: 'buzzer', config: { questions: [{ prompt: 'Q', answer: 'A', media: { id: 'm1', kind: 'image' } }] } }],
      media: { m1: { file: '../../evil.png', mime: 'image/png' } },
    };
    const zip = zipSync({ 'show.json': strToU8(JSON.stringify(json)), '../../evil.png': strToU8('x') });
    const show = await archive.import(zip);
    expect(mediaRefs(show.games)).toEqual([]);
  });

  it('remapMedia replaces nested references', () => {
    const value = { a: [{ media: { id: 'x', kind: 'image' } }, { media: { id: 'y', kind: 'audio' } }] };
    expect(remapMedia(value, (r) => (r.id === 'x' ? { ...r, id: 'z' } : undefined))).toEqual({
      a: [{ media: { id: 'z', kind: 'image' } }, {}],
    });
  });
});
