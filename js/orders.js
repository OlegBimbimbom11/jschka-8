//Заказы: создание со снимком позиций и чтение истории

import { ORDER_STATUS, PAYMENT_METHODS, STORAGE_KEYS } from "./constants.js";
import { saveToStorage } from "./storage.js";
import { getState } from "./store.js";
import { isValidCartPosition } from "./validators.js";
import { findGood } from "./catalog.js";
import { calculateCartTotal, getArchivedCartNames } from "./cart.js";

//Заказы текущего профиля, новые сверху
export function getUserOrders() {
  const s = getState();
  if (!s.profile) return [];
  return s.orders
    .filter((o) => o.userEmail === s.profile.email)
    .sort((a, b) => b.id - a.id);
}

//Оформление заказа: все проверки идут до изменения данных. Создаётся заказ DEMO_CREATED, деньги не списываются
//Возвращает "" при успехе или текст ошибки
export function handleCheckoutSubmit({ recipient, address, paymentMethod }, out = {}) {
  const s = getState();
  out.showLogin = false;
  if (!s.session.isLoggedIn || !s.profile) {
    out.showLogin = true;
    return "Для оформления заказа выполните учебный вход.";
  }
  if (s.ordersBroken) return "История заказов повреждена: оформление отключено, чтобы не потерять данные.";
  if (s.cart.length === 0) return "Добавьте товары в корзину";
  for (const pos of s.cart) {
    if (!isValidCartPosition(pos, s.goods)) {
      return "В корзине есть неверная позиция (ID не найден или количество не целое положительное).";
    }
  }
  const archivedNames = getArchivedCartNames();
  if (archivedNames.length > 0) {
    return `Заказ не создан: в корзине есть недоступные (архивные) товары: ${archivedNames.join(", ")}.`;
  }
  const cleanRecipient = String(recipient || "").trim();
  const cleanAddress = String(address || "").trim();
  if (cleanRecipient.length < 2) return "Имя получателя: не менее 2 символов.";
  if (cleanAddress.length < 5) return "Адрес доставки: не менее 5 символов.";
  if (!paymentMethod || !PAYMENT_METHODS.includes(paymentMethod)) {
    return "Выберите способ оплаты: Debit или Credit.";
  }
  let maxId = 0;
  for (const o of s.orders) if (o.id > maxId) maxId = o.id;
  //Фиксируем позиции заказа по ценам каталога на момент оформления
  const items = s.cart.map((pos) => {
    const good = findGood(pos.productId);
    return { productId: good.id, name: good.name, price: good.price, quantity: pos.quantity };
  });
  const total = calculateCartTotal();
  const order = {
    id: maxId + 1,
    createdAt: new Date().toISOString(),
    userEmail: s.profile.email,
    items,
    total,
    paymentMethod,
    status: ORDER_STATUS,
  };
  //Сначала сохраняем историю, и только после успеха очищаем корзину
  const nextOrders = s.orders.concat([order]);
  if (!saveToStorage(STORAGE_KEYS.ORDERS, nextOrders)) {
    return "Не удалось сохранить заказ. Корзина не очищена.";
  }
  s.orders = nextOrders;
  s.cart = [];
  out.order = order;
  out.cartSaveError = saveToStorage(STORAGE_KEYS.CART, [])
    ? ""
    : "Не удалось сохранить пустую корзину в браузере.";
  return "";
}
