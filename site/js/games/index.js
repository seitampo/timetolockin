// Игры, по одной на упражнение. Режим «Без игры» лежит в moves.js. Здесь только рисование: правила упражнения живут в coach.js.
// У каждой есть onEvent(event), куда приходят события тренера, и draw(ctx, w, h, dt, coach).
export { PLACES } from "./world.js";
import { FlightGame } from "./flight.js";
import { BridgeGame } from "./bridge.js";
import { FrogGame } from "./frog.js";
import { SailGame } from "./sail.js";
import { BowGame } from "./bow.js";
import { LemonGame } from "./lemon.js";
import { ChoirGame } from "./choir.js";
export const GAMES = { seated: FlightGame, raise: BridgeGame, squat: FrogGame, arm_side: SailGame, arm_back: BowGame, fist: LemonGame, pinch: ChoirGame };
