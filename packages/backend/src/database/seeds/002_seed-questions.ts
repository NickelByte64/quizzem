import { Logger } from '@nestjs/common';
import { type Knex } from 'knex';
import { QuestionsConstants } from '~/features/questions/questions.constants.js';
import { MEMORIZE_WHERE } from '~/features/questions/model/enums/memorize-where.enum.js';
import { QUESTION_TYPES } from '~/features/questions/model/enums/question-type.enum.js';
import { REVEAL_KINDS } from '~/features/questions/model/enums/reveal-kind.enum.js';
import { QuestionModel } from '~/features/questions/model/question.model.js';

const SEED_QUESTIONS_DATA: QuestionModel[] = [
  {
    id: '43269b7d-c98e-42a5-b9bd-67e5bcb97d34',
    type: QUESTION_TYPES.BUZZER,
    prompt: 'Welches grüne Pigment ermöglicht Pflanzen die Photosynthese?',
    level: 1,
    memorize: null,
    media_id: null,
    body: { answer: 'Chlorophyll', reveal: null },
    user_id: '081d6cd5-03ff-4e50-b58b-c5cb3ee1e3e4',
    created_at: new Date(),
    updated_at: null,
    deleted_at: null,
  },
  {
    id: 'bd69d61c-58aa-4dd9-be68-c3018a776029',
    type: QUESTION_TYPES.BUZZER,
    prompt: 'Wie viele Tage hat ein Schaltjahr?',
    level: 1,
    memorize: null,
    media_id: null,
    body: {
      answer: '366',
      reveal: {
        kind: REVEAL_KINDS.BLUR,
        seconds: 20,
        steps: [],
      },
    },
    user_id: '081d6cd5-03ff-4e50-b58b-c5cb3ee1e3e4',
    created_at: new Date(),
    updated_at: null,
    deleted_at: null,
  },
  {
    id: '110c2825-7ea0-458c-9241-6cf04f69c07f',
    type: QUESTION_TYPES.CHOICE,
    prompt: 'Wie heißt der flächenmäßig größte See, an den Deutschland grenzt?',
    level: 1,
    memorize: null,
    media_id: null,
    body: {
      options: ['Müritz', 'Chiemsee', 'Bodensee', 'Schweriner See'],
      correct: 2,
    },
    user_id: '081d6cd5-03ff-4e50-b58b-c5cb3ee1e3e4',
    created_at: new Date(),
    updated_at: null,
    deleted_at: null,
  },
  {
    id: '3b1ca979-9d3a-4e68-90c9-b1fc79010e34',
    type: QUESTION_TYPES.CHOICE,
    prompt: 'Welche dieser Nummern waren zu sehen?',
    level: 3,
    memorize: {
      text: '17 · 42 · 8 · 93 · 25',
      media_id: null,
      seconds: 5,
      where: MEMORIZE_WHERE.SCREEN,
    },
    media_id: null,
    body: { options: ['18', '42', '39', '52'], correct: 1 },
    user_id: '081d6cd5-03ff-4e50-b58b-c5cb3ee1e3e4',
    created_at: new Date(),
    updated_at: null,
    deleted_at: null,
  },
  {
    id: '83959aff-54e0-4270-8ccf-e2523909c5df',
    type: QUESTION_TYPES.ESTIMATE,
    prompt: 'Wie hoch ist der Mount Everest?',
    level: 2,
    memorize: null,
    media_id: null,
    body: { answer: 8849, unit: 'm' },
    user_id: '081d6cd5-03ff-4e50-b58b-c5cb3ee1e3e4',
    created_at: new Date(),
    updated_at: null,
    deleted_at: null,
  },
  {
    id: 'daee4692-7e1a-40ab-9ba2-54093073ba65',
    type: QUESTION_TYPES.ESTIMATE,
    prompt: 'In welchem Jahr fiel die Berliner Mauer?',
    level: 1,
    memorize: null,
    media_id: null,
    body: { answer: 1989, unit: null },
    user_id: '081d6cd5-03ff-4e50-b58b-c5cb3ee1e3e4',
    created_at: new Date(),
    updated_at: null,
    deleted_at: null,
  },
  {
    id: '5549db61-90e1-4b15-b483-46967e6989c9',
    type: QUESTION_TYPES.TEXT,
    prompt: 'Wie lautet das chemische Zeichen für Gold?',
    level: 2,
    memorize: null,
    media_id: null,
    body: { answer: 'Au' },
    user_id: '081d6cd5-03ff-4e50-b58b-c5cb3ee1e3e4',
    created_at: new Date(),
    updated_at: null,
    deleted_at: null,
  },
  {
    id: 'b946339a-4cfc-4e24-87eb-f399d3fa428f',
    type: QUESTION_TYPES.TEXT,
    prompt: 'Wie lautet der Name der Stadt im Text?',
    level: 3,
    memorize: {
      text: 'Maria nahm den Zug um 7:15 Uhr nach Hamburg, um ihren Bruder Jonas zu besuchen.',
      media_id: null,
      seconds: 8,
      where: MEMORIZE_WHERE.PHONES,
    },
    media_id: null,
    body: { answer: 'Hamburg' },
    user_id: '081d6cd5-03ff-4e50-b58b-c5cb3ee1e3e4',
    created_at: new Date(),
    updated_at: null,
    deleted_at: null,
  },
  {
    id: 'e2f24581-3672-4830-8705-844906925c37',
    type: QUESTION_TYPES.MAP,
    prompt: 'Wo liegt Timbuktu?',
    level: 3,
    memorize: null,
    media_id: null,
    body: {
      answer: { x: 0.47, y: 0.42 },
      label: 'Timbuktu, Mali',
      aspect: 2,
    },
    user_id: '081d6cd5-03ff-4e50-b58b-c5cb3ee1e3e4',
    created_at: new Date(),
    updated_at: null,
    deleted_at: null,
  },
  {
    id: '7f9b8e99-dc09-410e-99cc-0757962e44fe',
    type: QUESTION_TYPES.ORDER,
    prompt:
      'Ordne diese Ereignisse chronologisch, beginnend mit dem frühesten.',
    level: 2,
    memorize: null,
    media_id: null,
    body: {
      items: [
        { text: 'Erste Mond Landung', media_id: null, value: '1969' },
        { text: 'Fall der Berliner Mauer', media_id: null, value: '1989' },
        { text: 'Einführung der Euro-Münzen', media_id: null, value: '2002' },
        { text: 'Erstes iPhone', media_id: null, value: '2007' },
      ],
    },
    user_id: '081d6cd5-03ff-4e50-b58b-c5cb3ee1e3e4',
    created_at: new Date(),
    updated_at: null,
    deleted_at: null,
  },
];

async function seedQuestion(db: Knex, question: QuestionModel): Promise<void> {
  const existing = await db<QuestionModel>(QuestionsConstants.table)
    .where({ id: question.id })
    .first('id');
  if (existing?.id) return;

  await db<QuestionModel>(QuestionsConstants.table).insert(question);
}

export async function seedQuestions(db: Knex, logger: Logger): Promise<void> {
  logger.debug('Start seeding questions');

  for (const question of SEED_QUESTIONS_DATA) {
    // oxlint-disable-next-line no-await-in-loop -- one transaction is one connection: queries must not overlap
    await seedQuestion(db, question); // NOSONAR: sequential on purpose, see above
  }
  logger.debug('Finished seeding questions');
}
