import { BadRequestException, Injectable, NotFoundException, PayloadTooLargeException } from '@nestjs/common';
import type { Category, MediaRef, ShowDoc } from '@quizzem/shared';
import { strFromU8, strToU8, Unzip, UnzipInflate, Zip, ZipDeflate, ZipPassThrough } from 'fflate';
import { CategoriesService } from '../categories/categories.service.js';
import { MAX_MEDIA_BYTES, MediaService, mediaKind, toRef } from '../media/media.service.js';
import { ShowsService } from '../shows/shows.service.js';

/**
 * Bump when the file format changes; import must keep reading older versions.
 * v2: physical games hold `task: { title, instructions, timer, seconds }` (v1: those fields in the config).
 * v3: `categories` used by questions and boards (matched by name on import); questions have `categoryId` and `level`.
 * Questions and tasks are inline without ids: an import always creates new ones.
 */
export const ARCHIVE_VERSION = 3;
export const MAX_ARCHIVE_BYTES = 500 * 1024 * 1024;
const MAX_UNPACKED_BYTES = 1024 * 1024 * 1024;
const MEDIA_FILE = /^media\/[0-9a-f]{64}\.[a-z0-9]{1,8}$/;
/**
 * Zipping and unzipping run in pieces of this size, with a pause for the server in between: a show with a few
 * hundred MB of media would otherwise hold up the running match (timers, buzzers) for seconds.
 */
const PIECE_BYTES = 1024 * 1024;
const breathe = () => new Promise<void>((resolve) => setImmediate(resolve));

/** `show.json` in a `.zip`. Media files sit next to it as `media/<sha256>.<ext>`. */
interface ArchiveJson {
  format: 'quizzem-show';
  version: number;
  title: string;
  teams: unknown;
  games: unknown;
  /** v3: categories the questions and boards use. */
  categories?: Category[];
  /** Media id used in the games → its file in the zip. */
  media: Record<string, { file: string; mime: string; name?: string }>;
}

@Injectable()
export class ShowArchiveService {
  constructor(
    private readonly shows: ShowsService,
    private readonly media: MediaService,
    private readonly categories: CategoriesService,
  ) {}

  async export(showId: string): Promise<{ filename: string; data: Uint8Array }> {
    const show = await this.shows.get(showId);
    if (!show) throw new NotFoundException('Show not found.');
    const zip = new ZipWriter();
    const media: ArchiveJson['media'] = {};
    const written = new Set<string>();
    for (const ref of mediaRefs(show.games)) {
      const m = await this.media.get(ref.id);
      if (!m || media[m.id]) continue;
      const file = `media/${m.file}`;
      // Images/audio/video are compressed already: stored as they are.
      if (!written.has(file)) await zip.add(file, await this.media.store.read(m.file), false);
      written.add(file);
      media[m.id] = { file, mime: m.mime, ...(m.name ? { name: m.name } : {}) };
    }
    const json: ArchiveJson = {
      format: 'quizzem-show',
      version: ARCHIVE_VERSION,
      title: show.title,
      teams: show.teams,
      games: withoutIds(show.games),
      categories: await this.categories.resolve(usedCategories(show.games)),
      media,
    };
    await zip.add('show.json', strToU8(JSON.stringify(json, null, 2)), true);
    return { filename: `${fileName(show.title)}.zip`, data: zip.finish() };
  }

  /** Always creates a new show (new ids). Media with the same content is stored once. */
  async import(data: Uint8Array): Promise<ShowDoc> {
    const files = await unpack(data);
    const json = parseJson(files['show.json']);

    // New media rows; old id → new ref. Unknown or broken references are dropped.
    const refs = new Map<string, MediaRef>();
    for (const [oldId, entry] of Object.entries(json.media ?? {})) {
      const mime = typeof entry?.mime === 'string' ? entry.mime : '';
      const content = typeof entry?.file === 'string' && MEDIA_FILE.test(entry.file) ? files[entry.file] : undefined;
      if (!content || !mediaKind(mime)) continue;
      const name = typeof entry.name === 'string' ? entry.name.slice(0, 200) : undefined;
      refs.set(oldId, toRef(await this.media.upload([content], mime, name)));
    }
    const games = remapMedia(json.games, (ref) => refs.get(ref.id));
    const categories = Array.isArray(json.categories) ? json.categories : [];
    const show = await this.shows.importShow({ title: json.title, teams: json.teams, games }, categories);
    await this.media.setShow(
      [...refs.values()].map((r) => r.id),
      show.id,
    );
    return show;
  }
}

/** A zip built piece by piece (see PIECE_BYTES). */
class ZipWriter {
  private readonly chunks: Uint8Array[] = [];
  private error: Error | null = null;
  private readonly zip = new Zip((err, chunk) => {
    if (err) this.error = err;
    else this.chunks.push(chunk);
  });

  async add(name: string, data: Uint8Array, compress: boolean): Promise<void> {
    const entry = compress ? new ZipDeflate(name, { level: 6 }) : new ZipPassThrough(name);
    this.zip.add(entry);
    if (!data.length) entry.push(data, true);
    for (let at = 0; at < data.length; at += PIECE_BYTES) {
      entry.push(data.subarray(at, at + PIECE_BYTES), at + PIECE_BYTES >= data.length);
      await breathe();
    }
    if (this.error) throw this.error;
  }

  finish(): Uint8Array {
    this.zip.end();
    if (this.error) throw this.error;
    return concat(this.chunks);
  }
}

function concat(chunks: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

/** The files we use from an uploaded zip, unpacked piece by piece. */
async function unpack(data: Uint8Array): Promise<Record<string, Uint8Array>> {
  // The streaming reader skips anything it doesn't recognize, so check that this is a zip at all ("PK", then 3 4 or 5 6).
  const zipStart = data[0] === 0x50 && data[1] === 0x4b && ((data[2] === 3 && data[3] === 4) || (data[2] === 5 && data[3] === 6));
  if (!zipStart) throw new BadRequestException('Not a valid show file (.zip).');
  const files: Record<string, Uint8Array> = {};
  let total = 0;
  let failure: unknown;
  const fail = (err: unknown) => (failure ??= err);
  const unzip = new Unzip((file) => {
    // Only read what we use; never trust paths for anything but this lookup (no writes by name).
    if (file.name !== 'show.json' && !MEDIA_FILE.test(file.name)) return;
    const parts: Uint8Array[] = [];
    let size = 0;
    file.ondata = (err, chunk, final) => {
      if (err) return fail(err);
      size += chunk.length;
      total += chunk.length;
      if (size > MAX_MEDIA_BYTES || total > MAX_UNPACKED_BYTES) {
        file.terminate();
        return fail(new PayloadTooLargeException('The show file is too big.'));
      }
      parts.push(chunk);
      if (final) files[file.name] = concat(parts);
    };
    file.start();
  });
  unzip.register(UnzipInflate);
  try {
    for (let at = 0; at < data.length && !failure; at += PIECE_BYTES) {
      unzip.push(data.subarray(at, at + PIECE_BYTES), at + PIECE_BYTES >= data.length);
      await breathe();
    }
    if (!data.length) unzip.push(data, true);
  } catch (err) {
    fail(err);
  }
  if (failure instanceof PayloadTooLargeException) throw failure;
  if (failure) throw new BadRequestException('Not a valid show file (.zip).');
  return files;
}

function parseJson(file: Uint8Array | undefined): Partial<ArchiveJson> {
  if (!file) throw new BadRequestException('show.json is missing in the .zip.');
  let json: Partial<ArchiveJson>;
  try {
    json = JSON.parse(strFromU8(file)) as Partial<ArchiveJson>;
  } catch {
    throw new BadRequestException('show.json is not valid JSON.');
  }
  if (json.format !== 'quizzem-show') throw new BadRequestException('Not a Quizzem show.');
  if (typeof json.version !== 'number' || json.version > ARCHIVE_VERSION) {
    throw new BadRequestException('This show was made with a newer version of Quizzem.');
  }
  return json;
}

/** Every `media` reference in the games' configs. */
export function mediaRefs(value: unknown): MediaRef[] {
  const found: MediaRef[] = [];
  remapMedia(value, (ref) => {
    found.push(ref);
    return ref;
  });
  return found;
}

/** Deep copy with every `{ media: { id, … } }` replaced via `fn` (undefined removes it). */
export function remapMedia(value: unknown, fn: (ref: MediaRef) => MediaRef | undefined): unknown {
  if (Array.isArray(value)) return value.map((v) => remapMedia(v, fn));
  if (!value || typeof value !== 'object') return value;
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value)) {
    if (key === 'media' && v && typeof v === 'object' && typeof (v as MediaRef).id === 'string') {
      const ref = fn(v as MediaRef);
      if (ref) out[key] = ref;
    } else {
      out[key] = remapMedia(v, fn);
    }
  }
  return out;
}

/** Category ids of the games' questions and boards. */
function usedCategories(games: ShowDoc['games']): string[] {
  const ids = new Set<string>();
  for (const game of games) {
    const config = game.config as { questions?: { categoryId?: string }[]; categories?: Category[] };
    for (const c of config.categories ?? []) ids.add(c.id);
    for (const q of config.questions ?? []) if (q.categoryId) ids.add(q.categoryId);
  }
  return [...ids];
}

/** Games without their own, their questions' and their task's ids. */
function withoutIds(games: ShowDoc['games']): unknown[] {
  return games.map(({ id: _id, ...game }) => {
    const config = { ...game.config } as Record<string, unknown>;
    if (Array.isArray(config.questions)) config.questions = config.questions.map(({ id: _q, ...q }: { id?: string }) => q);
    if (config.task) {
      const { id: _t, ...task } = config.task as { id?: string };
      config.task = task;
    }
    return { ...game, config };
  });
}

function fileName(title: string): string {
  return (
    title
      .replace(/[^\w\- ]+/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .toLowerCase() || 'show'
  );
}
