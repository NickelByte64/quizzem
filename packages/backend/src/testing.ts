import type { DatabaseSync } from 'node:sqlite';
import { QuestionRepository, SqliteQuestionRepository } from './features/questions/questions.repository.js';
import { QuestionsService } from './features/questions/questions.service.js';
import { ShowRepository, SqliteShowRepository } from './features/shows/shows.repository.js';
import { ShowsService } from './features/shows/shows.service.js';
import { SqliteTaskRepository, TaskRepository } from './features/tasks/tasks.repository.js';
import { TasksService } from './features/tasks/tasks.service.js';

/** Tests only: the library services (questions, tasks, shows) wired by hand on one database, like Nest does. */
export function library(db: DatabaseSync) {
  const questionRepo: QuestionRepository = new SqliteQuestionRepository(db);
  const taskRepo: TaskRepository = new SqliteTaskRepository(db);
  const showRepo: ShowRepository = new SqliteShowRepository(db);
  const questions = new QuestionsService(questionRepo);
  const tasks = new TasksService(taskRepo);
  const shows = new ShowsService(showRepo, questions, tasks);
  return { questions, tasks, shows, showRepo };
}
