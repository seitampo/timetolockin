// Что сейчас идёт на этом устройстве. Лежит отдельно от занятия (workout.js), чтобы телевизор мог ждать телефон, не загружая игры и тренера.
import { PhoneCamera } from "./phone-camera.js";

export const Workout = { active: null };
export const Phone = new PhoneCamera();

// Почему игра сломалась в этом браузере. На телевизоре консоли нет, поэтому последнюю причину он говорит телефону, и она видна там на странице экрана
export const Oops = { get last() { try { return localStorage.getItem("movemo-oops"); } catch { return null; } }, save(error) { try { localStorage.setItem("movemo-oops", String(error).slice(0, 200)); } catch { /* память браузера закрыта */ } } };
