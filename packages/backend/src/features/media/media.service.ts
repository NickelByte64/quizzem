import { BadRequestException, Injectable, NotFoundException, UnsupportedMediaTypeException } from '@nestjs/common';
import type { MediaKind, MediaRef } from '@quizzem/shared';
import { type Media, MediaRepository } from './media.repository.js';
import { type Chunks, MediaStore } from '../../core/media/media-store.js';

export const MAX_MEDIA_BYTES = 100 * 1024 * 1024;
/** Pictures from before uploads were shrunk in the browser (plan 20, B4): the same limit the browser keeps below. */
export const LARGE_IMAGE_BYTES = 400_000;

/** image/png → image. Only images, audio and video are allowed. */
export function mediaKind(mime: string): MediaKind | undefined {
  const top = mime.split('/')[0];
  return top === 'image' || top === 'audio' || top === 'video' ? top : undefined;
}

/** File extension from the original name, else from the MIME subtype. Only [a-z0-9]. */
export function extension(name: string | undefined, mime: string): string {
  const fromName = /\.([a-z0-9]{1,8})$/i.exec(name ?? '')?.[1];
  const fromMime = /^[a-z]+\/(?:x-)?([a-z0-9]{1,8})/i.exec(mime)?.[1];
  return (fromName ?? fromMime ?? 'bin').toLowerCase();
}

export const toRef = (m: Media): MediaRef => ({ id: m.id, kind: mediaKind(m.mime)!, ...(m.name ? { name: m.name } : {}) });

@Injectable()
export class MediaService {
  constructor(
    readonly store: MediaStore,
    private readonly media: MediaRepository,
  ) {}

  async upload(data: Chunks, mime: string, name: string | undefined, showId?: string): Promise<Media> {
    mime = mime.split(';')[0].trim().toLowerCase();
    if (!mediaKind(mime)) throw new UnsupportedMediaTypeException('Only images, audio and video files.');
    if (name && name.length > 200) throw new BadRequestException('File name too long.');
    const stored = await this.store.save(data, extension(name, mime), MAX_MEDIA_BYTES);
    return this.media.create({ showId, hash: stored.hash, file: stored.file, mime, size: stored.size, name });
  }

  get(id: string): Promise<Media | undefined> {
    return this.media.get(id);
  }

  largeImages(): Promise<Media[]> {
    return this.media.largeImages(LARGE_IMAGE_BYTES);
  }

  /**
   * Swaps a big picture for the smaller copy the browser made of it, under the same id, so every question,
   * show and saved match keeps working. Only ever a smaller picture: a phone that cached the old one just
   * keeps the bigger file. The old file stays on disk (files are shared by content hash).
   */
  async replaceImage(id: string, data: Chunks, mime: string, name: string | undefined): Promise<Media> {
    const old = await this.media.get(id);
    if (!old || mediaKind(old.mime) !== 'image') throw new NotFoundException('No such picture.');
    mime = mime.split(';')[0].trim().toLowerCase();
    if (mediaKind(mime) !== 'image') throw new UnsupportedMediaTypeException('Only a picture can replace a picture.');
    if (name && name.length > 200) throw new BadRequestException('File name too long.');
    const stored = await this.store.save(data, extension(name, mime), old.size);
    if (stored.size >= old.size) throw new BadRequestException('The new file is not smaller.');
    const next = { hash: stored.hash, file: stored.file, mime, size: stored.size, name: name ?? old.name };
    await this.media.replaceFile(id, next);
    return { ...old, ...next };
  }

  setShow(ids: string[], showId: string): Promise<void> {
    return this.media.setShow(ids, showId);
  }
}
