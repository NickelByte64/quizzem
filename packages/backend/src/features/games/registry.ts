import type { GameType } from '@quizzem/shared';
import { AppError } from '../../core/errors/app-error.js';
import { choiceGame, estimateGame, mapGame, matchGame, orderGame, textGame } from './answers.game.js';
import { boardGame } from './board.game.js';
import { buzzerGame } from './buzzer.game.js';
import type { GameModule } from './engine.js';
import { physicalGame } from './physical.game.js';

const MODULES: Record<GameType, GameModule> = {
  buzzer: buzzerGame,
  choice: choiceGame,
  estimate: estimateGame,
  text: textGame,
  map: mapGame,
  order: orderGame,
  match: matchGame,
  physical: physicalGame,
  board: boardGame,
};

export function isGameType(type: unknown): type is GameType {
  return typeof type === 'string' && type in MODULES;
}

export function gameModule(type: unknown): GameModule {
  if (!isGameType(type)) throw new AppError(`Unknown game type "${String(type)}".`);
  return MODULES[type];
}
