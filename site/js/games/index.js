// Игры, по одной на упражнение. Режим «Без игры» лежит в moves.js. Здесь только рисование: правила упражнения живут в coach.js.
// У каждой есть onEvent(event), куда приходят события тренера, и draw(ctx, w, h, dt, coach).
// «Музей», «Рыбалка», «Переезд на кране», «Автомат с игрушками», «Спасатель», «Рогатка» и «Оркестр» с заводным героем идут на готовых кадрах из new/img. У таких игр есть ещё fetch (скачать), load (распаковать), free (отдать память) и ready (можно показывать).
export { PLACES } from "./world.js";
import { FlightGame } from "./flight.js";
import { BridgeGame } from "./bridge.js";
import { FrogGame } from "./frog.js";
import { SailGame } from "./sail.js";
import { BowGame } from "./bow.js";
import { LemonGame } from "./lemon.js";
import { ChoirGame } from "./choir.js";
import { PICTURES } from "../../new/frames.js";
import { MuseumGame } from "../../new/museum.js";
import { FishingGame } from "../../new/fishing.js";
import { CraneGame } from "../../new/crane.js";
import { ClawGame } from "../../new/claw.js";
import { HelicopterGame } from "../../new/helicopter.js";
import { SlingshotGame } from "../../new/slingshot.js";
import { OrchestraGame } from "../../new/orchestra.js";
// В файле без интернета картинок рядом нет, поэтому там остаются нарисованные игры
export const GAMES = { seated: PICTURES ? FishingGame : FlightGame, raise: PICTURES ? CraneGame : BridgeGame, squat: PICTURES ? MuseumGame : FrogGame, arm_side: PICTURES ? HelicopterGame : SailGame, arm_back: PICTURES ? SlingshotGame : BowGame, fist: PICTURES ? ClawGame : LemonGame, pinch: PICTURES ? OrchestraGame : ChoirGame };

// Распакованные кадры занимают сотни мегабайт, поэтому в памяти только игра этого упражнения. null: никакой
export function keepOnly(exercise) { for (const [id, Game] of Object.entries(GAMES)) if (id !== exercise) Game.free?.(); }
