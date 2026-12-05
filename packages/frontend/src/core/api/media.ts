import type { MediaRef } from "@quizzem/shared";

export const mediaUrl = (ref: MediaRef) => `/media/${ref.id}`;
