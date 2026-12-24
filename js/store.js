//Единое состояние приложения. Модули читают его через getState(), а меняют только функциями с проверкой и записью в localStorage

import { STORAGE_KEYS } from "./constants.js";
import { saveToStorage } from "./storage.js";
import { isValidOrderAdmin } from "./validators.js";

//Данные магазина (копия того, что лежит в localStorage) и временная сессия
export const state = {
  //Каталог: источник правды os_catalog
  goods: [],
  categories: [],
  nextProductId: 10, //следующий свободный ID товара
  catalogBroken: false, //true - сохранённый os_catalog повреждён, не перезаписываем
  catalogLoaded: false, //true, если каталог загружен
  //Корзина: позиции { productId, quantity }
  cart: [],
  profile: null, //{ name, email } или null, если профиля нет
  orders: [], //массив заказов
  ordersBroken: false, //true, если сохранённые заказы повреждены: их нельзя перезаписывать
  bank: null, //null - счетов ещё нет (создаются при первом входе)
  bankBroken: false, //true - сохранённое состояние повреждено или чужое, счета не трогаем
  orderAdmin: [], //записи { orderId, fulfillmentStatus }
  orderAdminBroken: false, //true - os_order_admin повреждён, стадии не перезаписываем
  //Временное состояние: в localStorage НЕ сохраняется
  session: {
    isLoggedIn: false,
    isAdmin: false,
    selectedId: null, //id выбранного товара (null - товар не выбран)
    editingCategory: null, //null - форма добавляет категорию, иначе переименовывает эту
    currentCategory: "Все товары",
    priceOrder: "", //"" - без сортировки, "asc" или "desc"
    searchText: "", //применённый поисковый запрос
    minPrice: null, //null - нижней границы нет
    maxPrice: null, //null - верхней границы нет
  },
};

//Возвращает единственный объект состояния
export function getState() {
  return state;
}

//Проверяет и записывает новые стадии заказов одной записью. Возвращает "" при успехе или текст ошибки
//Память обновляется только после успешной записи
export function commitOrderAdmin(nextOrderAdmin) {
  if (!isValidOrderAdmin(nextOrderAdmin)) {
    return "Некорректные данные стадий заказов. Данные не изменены.";
  }
  if (!saveToStorage(STORAGE_KEYS.ORDER_ADMIN, nextOrderAdmin)) {
    return "Не удалось сохранить стадию. Данные не изменены.";
  }
  state.orderAdmin = nextOrderAdmin;
  return "";
}
