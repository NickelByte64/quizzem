import { createContext } from "react";

/** Where media uploads go: the show being edited (`/shows/:id/media`) or the plain library (`/media`). */
export const UploadPathContext = createContext("/media");
