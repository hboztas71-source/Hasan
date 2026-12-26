import horseRaceImg from '../assets/images/mini_horse_race_1798309004079.jpg';
import cardMatchImg from '../assets/images/mini_card_match_1798309005157.jpg';
import rocketImg from '../assets/images/mini_rocket_adventure_1798309006586.jpg';
import fruitPopImg from '../assets/images/mini_fruit_pop_1798309005433.jpg';
import memoryImg from '../assets/images/mini_memory_game_1798309005611.jpg';
import luckyWheelImg from '../assets/images/mini_lucky_wheel_1798309005540.jpg';

export const MINI_GAME_ART: Record<string, string> = {
  'mini-horse-race': horseRaceImg,
  'mini-card-match': cardMatchImg,
  'mini-rocket': rocketImg,
  'mini-fruit-pop': fruitPopImg,
  'mini-memory': memoryImg,
  'mini-lucky-wheel': luckyWheelImg,
};

export function resolveSpecialCover(id: string, fallback: string): string {
  return MINI_GAME_ART[id] ?? fallback;
}
