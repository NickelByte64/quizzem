import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Knex } from 'knex';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { BoardConfig } from '@quizzem/shared';
import { DiskMediaStore } from '../../core/media/media-store.js';
import { DIALECTS, closeTestDb, library, testDb } from '../../testing.js';
import { KnexMediaRepository } from '../media/media.repository.js';
import { MediaService } from '../media/media.service.js';
import type { ShowsService } from '../shows/shows.service.js';
import { ShowArchiveService, mediaRefs, remapMedia } from './show-archive.js';

describe.each(DIALECTS)('show archive (%s)', (dialect) => {
  let db: Knex;
  let dir: string;
  let shows: ShowsService;
  let media: MediaService;
  let archive: ShowArchiveService;

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'quizzem-'));
    process.env.QUIZZEM_DATA_DIR = dir;
    db = await testDb(dialect);
    const lib = library(db);
    shows = lib.shows;
    media = new MediaService(new DiskMediaStore(), new KnexMediaRepository(db));
    archive = new ShowArchiveService(shows, media, lib.categories);
  });
  afterEach(async () => {
    await closeTestDb(db);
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

  it('big media go through in pieces, and the server keeps running meanwhile', async () => {
    const big = Buffer.alloc(3.5 * 1024 * 1024, 7);
    const clip = await media.upload([big], 'video/mp4', 'clip.mp4');
    const show = await shows.create({
      title: 'Big',
      teams: [{ id: 'red', name: 'Red', color: '#ff0000' }],
      games: [{ title: 'G', type: 'buzzer', config: { questions: [{ prompt: 'Q', answer: 'A', media: { id: clip.id, kind: 'video' } }] } }],
    });
    let ticks = 0;
    let running = true;
    const tick = () => {
      ticks++;
      if (running) setImmediate(tick);
    };
    setImmediate(tick);
    const { data } = await archive.export(show.id);
    const copy = await archive.import(data);
    running = false;
    expect(ticks).toBeGreaterThan(4);
    const [ref] = mediaRefs(copy.games);
    expect(Buffer.from(await media.store.read((await media.get(ref.id))!.file)).equals(big)).toBe(true);
  });

  it('questions and tasks get new ids on import; v1 physical configs still load', async () => {
    const { show } = await showWithImage();
    const copy = await archive.import((await archive.export(show.id)).data);
    const id = (s: typeof show) => (s.games[0].config as { questions: { id: string }[] }).questions[0].id;
    expect(id(copy)).not.toBe(id(show));

    const v1 = {
      format: 'quizzem-show',
      version: 1,
      title: 'Old',
      teams: [{ id: 'a', name: 'A', color: '#000000' }],
      games: [{ title: 'Run', type: 'physical', config: { instructions: 'Go!', timer: 'countdown', seconds: 30, rounds: 2 } }],
      media: {},
    };
    const old = await archive.import(zipSync({ 'show.json': strToU8(JSON.stringify(v1)) }));
    expect(old.games[0].config).toMatchObject({ task: { title: 'Run', instructions: 'Go!', timer: 'countdown', seconds: 30 }, rounds: 2 });
  });

  it('categories travel with the show and are matched by name on import', async () => {
    const lib = library(db);
    const quiz = await lib.categories.create({ name: 'Pub quiz', color: '#111111' });
    const show = await shows.create({
      title: 'Board',
      teams: [{ id: 'red', name: 'Red', color: '#ff0000' }],
      games: [
        {
          title: 'Board',
          type: 'board',
          config: {
            categories: [
              { id: 'category-science', name: 'Science' },
              { id: quiz.id, name: 'Pub quiz' },
            ],
            points: [1, 2, 3],
            questions: [{ prompt: 'Q', answer: 'A', categoryId: quiz.id, level: 2 }],
          },
        },
      ],
    });
    const { data } = await archive.export(show.id);
    const json = JSON.parse(strFromU8(unzipSync(data)['show.json'])) as { categories: { name: string }[] };
    expect(json.categories.map((c) => c.name)).toEqual(['Science', 'Pub quiz']);

    // As if on another installation: "Pub quiz" is gone here (→ created anew), Science exists.
    await lib.categories.delete(quiz.id);
    await db('categories').where({ id: quiz.id }).update({ name: 'Renamed' });
    const copy = await archive.import(data);
    const config = copy.games[0].config as BoardConfig;
    expect(config.categories.map((c) => c.name)).toEqual(['Science', 'Pub quiz']);
    expect(config.categories[0].id).toBe('category-science');
    expect(config.categories[1].id).not.toBe(quiz.id);
    expect(config.questions[0]).toMatchObject({ categoryId: config.categories[1].id, level: 2 });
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
