// Три игры и показ без игры. Здесь только рисование: правила упражнения живут в coach.js.
// У каждой есть onEvent(event), куда приходят события тренера, и draw(ctx, w, h, dt, coach).
export { PLACES } from "./world.js";
export { ShowView, FIELD, drawMannequin, mannequinPlace } from "./show.js";
import { FlightGame } from "./flight.js";
import { BridgeGame } from "./bridge.js";
import { FrogGame } from "./frog.js";
export const GAMES = { seated: FlightGame, raise: BridgeGame, squat: FrogGame };
