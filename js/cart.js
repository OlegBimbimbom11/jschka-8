//Корзина: позиции { productId, quantity }. Название и цену берём из каталога, поэтому цены всегда актуальны

import { STORAGE_KEYS } from "./constants.js";
import { saveToStorage } from "./storage.js";
import { getState } from "./store.js";
import { findGood } from "./catalog.js";

//Сохраняет корзину; память обновляется только после успешной записи. Возвращает "" или текст ошибки
export function persistCart(nextCart) {
  const s = getState();
  if (!s.catalogLoaded) return ""; //без каталога корзину не сохраняем
  if (!saveToStorage(STORAGE_KEYS.CART, nextCart)) return "Не удалось сохранить корзину в браузере.";
  s.cart = nextCart;
  return "";
}

//Заново считает итог корзины по текущим ценам каталога
export function calculateCartTotal() {
  return getState().cart.reduce((sum, pos) => {
    const good = findGood(pos.productId);
    return sum + (good ? good.price * pos.quantity : 0);
  }, 0);
}

//Названия архивных товаров, лежащих в корзине (по ним блокируется оформление заказа)
export function getArchivedCartNames() {
  const names = [];
  for (const pos of getState().cart) {
    const good = findGood(pos.productId);
    if (good && good.isArchived) names.push(good.name);
  }
  return names;
}

//Добавляет выбранный товар (кнопка «Подробнее»). Возвращает "" при успехе или текст ошибки
export function addToCart(out = {}) {
  const s = getState();
  const good = s.session.selectedId === null ? null : findGood(s.session.selectedId);
  if (!good) return "Сначала выберите товар кнопкой «Подробнее».";
  if (good.isArchived) return "Товар в архиве и недоступен для покупки.";
  const nextCart = s.cart.map((pos) => ({ ...pos }));
  const idx = nextCart.findIndex((pos) => pos.productId === good.id);
  if (idx === -1) nextCart.push({ productId: good.id, quantity: 1 }); //новая позиция
  else nextCart[idx].quantity += 1; //повторный товар только +1, строка не дублируется
  out.productId = good.id;
  out.name = good.name;
  return persistCart(nextCart);
}

//Увеличивает количество позиции на 1
export function increaseQuantity(productId) {
  const s = getState();
  const idx = s.cart.findIndex((pos) => pos.productId === productId);
  if (idx === -1) return `В корзине нет товара с ID ${productId}.`;
  const nextCart = s.cart.map((pos, i) => (i === idx ? { ...pos, quantity: pos.quantity + 1 } : pos));
  return persistCart(nextCart);
}

//Уменьшает количество на 1. При количестве 1 позиция удаляется
export function decreaseQuantity(productId) {
  const s = getState();
  const idx = s.cart.findIndex((pos) => pos.productId === productId);
  if (idx === -1) return `В корзине нет товара с ID ${productId}.`;
  const nextCart = [];
  for (let i = 0; i < s.cart.length; i++) {
    if (i !== idx) nextCart.push(s.cart[i]);
    else if (s.cart[i].quantity > 1) nextCart.push({ ...s.cart[i], quantity: s.cart[i].quantity - 1 });
  }
  return persistCart(nextCart);
}

//Удаляет позицию целиком
export function removePosition(productId) {
  const s = getState();
  const idx = s.cart.findIndex((pos) => pos.productId === productId);
  if (idx === -1) return `В корзине нет товара с ID ${productId}.`;
  return persistCart(s.cart.filter((pos) => pos.productId !== productId));
}

//Очищает корзину. Каталог и фильтры не затрагиваются
export function clearCart() {
  return persistCart([]);
}
