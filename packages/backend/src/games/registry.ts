import type { GameType } from '@quizzem/shared';
import { ShowError } from '../show/show-error.js';
import { choiceGame, estimateGame, textGame } from './answers.game.js';
import { buzzerGame } from './buzzer.game.js';
import type { GameModule } from './engine.js';
import { physicalGame } from './physical.game.js';

const MODULES: Record<GameType, GameModule> = {
  buzzer: buzzerGame,
  choice: choiceGame,
  estimate: estimateGame,
  text: textGame,
  physical: physicalGame,
};

export function isGameType(type: unknown): type is GameType {
  return typeof type === 'string' && type in MODULES;
}

export function gameModule(type: unknown): GameModule {
  if (!isGameType(type)) throw new ShowError(`Unknown game type "${String(type)}".`);
  return MODULES[type];
}
