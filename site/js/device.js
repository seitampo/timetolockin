// Телевизор. Управлять с пульта неудобно, поэтому он сразу показывает код для телефона, а памяти у него мало, поэтому картинки игр берёт маленькие
export const TV = /SMART-?TV|Tizen(?!.*Mobile)|Web0S|WebOS|NetCast|BRAVIA|AFT[A-Z]|Google ?TV|Android ?TV|HbbTV|VIDAA|CrKey/i.test(navigator.userAgent);
