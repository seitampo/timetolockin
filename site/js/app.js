// Вход. На телевизоре меню нет, поэтому туда загружаем только экран с кодом (tv.js), остальным всё приложение (main.js).
import { TV } from "./device.js";
(TV ? import("./tv.js") : import("./main.js")).catch((error) => { window.onerror?.(error); throw error; });       // start.js скачает всё заново или скажет, что случилось
