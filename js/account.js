//Учебная регистрация, вход и выход. Состояние входа временное, в localStorage оно не сохраняется

import { STORAGE_KEYS } from "./constants.js";
import { saveToStorage } from "./storage.js";
import { getState } from "./store.js";

//Регистрация: профиль создаётся один раз и не перезаписывается. Возвращает "" или текст ошибки
export function registerUser({ name, email, emailValid }, out = {}) {
  const s = getState();
  if (s.profile !== null) return "Профиль уже создан. Профиль не перезаписан: выполните вход.";
  const cleanName = String(name || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (cleanName.length < 2) return "Имя должно содержать не менее 2 символов.";
  if (!cleanEmail || !emailValid) return "Введите email в правильном формате, например student@example.com.";
  const nextProfile = { name: cleanName, email: cleanEmail };
  if (!saveToStorage(STORAGE_KEYS.PROFILE, nextProfile)) return "Не удалось сохранить профиль в браузере.";
  s.profile = nextProfile;
  s.session.isLoggedIn = true;
  out.profile = nextProfile;
  return "";
}

//Вход по email существующего профиля
export function loginUser(email) {
  const s = getState();
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!s.profile || !cleanEmail || cleanEmail !== s.profile.email) return "Профиль не найден";
  s.session.isLoggedIn = true;
  return "";
}

//Вход через Google: email и имя берём из данных токена. Чужой профиль не перезаписываем
export function loginWithGooglePayload(payload) {
  const s = getState();
  const email = String(payload.email || "").trim().toLowerCase();
  const name = String(payload.name || email.split("@")[0] || "Пользователь").trim();
  if (!email) return "Google не передал email.";
  if (s.profile !== null && s.profile.email !== email) {
    return `Профиль уже создан (${s.profile.email}). Профиль не перезаписан.`;
  }
  if (s.profile === null) {
    const nextProfile = { name, email };
    if (!saveToStorage(STORAGE_KEYS.PROFILE, nextProfile)) return "Не удалось сохранить профиль в браузере.";
    s.profile = nextProfile;
  }
  s.session.isLoggedIn = true;
  return "";
}

//Выход сбрасывает вход и режим администратора. Корзина и заказы сохраняются
export function logoutUser() {
  const s = getState();
  s.session.isLoggedIn = false;
  s.session.isAdmin = false;
  return "";
}
