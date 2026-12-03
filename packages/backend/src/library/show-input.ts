import type { GameType } from '@quizzem/shared';
import type { NewShow } from '../db/repositories.js';
import { list, obj, optionalText, text } from '../games/config.js';
import { gameModule, isGameType } from '../games/registry.js';
import { ShowError } from '../show/show-error.js';

export const MAX_TEAMS = 8;
export const MAX_GAMES = 50;
const COLOR = /^#[0-9a-f]{6}$/i;
const PALETTE = ['#dc2626', '#2563eb', '#16a34a', '#ca8a04', '#9333ea', '#ea580c', '#0891b2', '#db2777'];

/**
 * Checks a show from the editor, a show file or an import and fills defaults.
 * Throws ShowError with a message the editor can show.
 */
export function normalizeShow(raw: unknown): NewShow {
  const r = obj(raw);
  const title = text(r.title, 100);
  if (!title) throw new ShowError('The show needs a title.');

  const teamsRaw = list(r.teams);
  if (teamsRaw.length === 0) throw new ShowError('Add at least one team.');
  if (teamsRaw.length > MAX_TEAMS) throw new ShowError(`At most ${MAX_TEAMS} teams.`);
  const ids = new Set<string>();
  const teams = teamsRaw.map((t, i) => {
    const team = obj(t);
    const name = text(team.name, 40);
    if (!name) throw new ShowError(`Team ${i + 1} needs a name.`);
    let id = text(team.id, 40);
    // Ids are only the editor's business; make missing or repeated ones unique instead of failing.
    if (!id || ids.has(id)) id = uniqueId(ids, i);
    ids.add(id);
    const color = typeof team.color === 'string' && COLOR.test(team.color) ? team.color : PALETTE[i % PALETTE.length];
    return { id, name, color };
  });

  const gamesRaw = list(r.games);
  if (gamesRaw.length === 0) throw new ShowError('Add at least one game.');
  if (gamesRaw.length > MAX_GAMES) throw new ShowError(`At most ${MAX_GAMES} games.`);
  const games = gamesRaw.map((g, i) => {
    const game = obj(g);
    const gameTitle = text(game.title, 100);
    const where = `Game ${i + 1}${gameTitle ? ` "${gameTitle}"` : ''}`;
    if (!gameTitle) throw new ShowError(`${where} needs a title.`);
    const type: GameType = game.type === undefined ? 'buzzer' : isGameType(game.type) ? game.type : badType(where);
    let config: unknown;
    try {
      config = gameModule(type).normalizeConfig(game.config);
    } catch (err) {
      if (err instanceof ShowError) throw new ShowError(`${where}: ${err.message}`);
      throw err;
    }
    return { id: optionalText(game.id, 64), title: gameTitle, description: optionalText(game.description, 1000), type, config };
  });

  return { title, teams, games };
}

function uniqueId(ids: Set<string>, i: number): string {
  let n = i + 1;
  while (ids.has(`team-${n}`)) n++;
  return `team-${n}`;
}

function badType(where: string): never {
  throw new ShowError(`${where}: unknown game type.`);
}

/** Starting point for "New show". */
export function blankShow(): NewShow {
  return {
    title: 'New show',
    teams: [
      { id: 'red', name: 'Team Red', color: PALETTE[0] },
      { id: 'blue', name: 'Team Blue', color: PALETTE[1] },
    ],
    games: [{ title: 'Buzzer round', type: 'buzzer', config: { questions: [] } }],
  };
}
