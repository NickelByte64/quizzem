import type { TaskInput } from "@quizzem/shared";
import { newId } from "@/core/api/ids";

/** A new, empty task with its library id. */
export const blankTask = (title = ""): TaskInput => ({ id: newId(), title, instructions: "", timer: "none", seconds: 60 });
