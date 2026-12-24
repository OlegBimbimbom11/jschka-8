//Хранение: localStorage + JSON. Только этот модуль обращается к localStorage напрямую

//Записывает данные в localStorage как JSON-строку. true - успех, false - ошибка
export function saveToStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    return false;
  }
}

//Читает данные. Возвращает { status: "empty" | "ok" | "broken", value }
export function readFromStorage(key) {
  let text;
  try {
    text = localStorage.getItem(key);
  } catch (error) {
    return { status: "broken", value: null }; //хранилище недоступно
  }
  if (text === null) {
    return { status: "empty", value: null }; //записи ещё нет
  }
  try {
    return { status: "ok", value: JSON.parse(text) };
  } catch (error) {
    return { status: "broken", value: null }; //испорченный JSON
  }
}
