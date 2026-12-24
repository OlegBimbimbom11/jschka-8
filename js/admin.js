//Администрирование: допуск к изменениям и стадии обработки заказа. Оплату вручную менять нельзя

import { FULFILLMENT_STAGES } from "./constants.js";
import { getState, commitOrderAdmin } from "./store.js";
import { isOrderPaid } from "./bank.js";

//Подписи стадий для вывода
export const STAGE_LABELS = {
  NEW: "новый",
  PROCESSING: "в обработке",
  SHIPPED: "отправлен",
  COMPLETED: "завершён",
};

//Стадия обработки заказа
export function getFulfillment(orderId) {
  const rec = getState().orderAdmin.find((r) => r.orderId === orderId);
  return rec ? rec.fulfillmentStatus : "NEW"; //записи нет - стадия NEW
}

//Допуск к административным изменениям: вход, режим администратора, целостность каталога
//Возвращает "" при допуске или текст отказа
export function canAdminAction({ isLoggedIn, profile, isAdmin, catalogBroken, catalogLoaded, needCatalog }) {
  if (!isLoggedIn || profile === null) return "Для административных действий выполните учебный вход.";
  if (!isAdmin) return "Включите режим администратора.";
  if (needCatalog && (catalogBroken || !catalogLoaded)) {
    return "Каталог недоступен или повреждён: изменения отключены, чтобы не потерять данные.";
  }
  return "";
}

//Смена стадии только вперёд на соседнюю. В обработку берётся только оплаченный заказ
//Возвращает "" при успехе или текст ошибки
export function changeStage(orderId, target) {
  const s = getState();
  if (s.ordersBroken || s.bankBroken || s.orderAdminBroken) {
    return "Данные повреждены: смена стадии отключена.";
  }
  if (!s.orders.some((o) => o.id === orderId)) return "Заказ не найден. Данные не изменены.";

  const currentIndex = FULFILLMENT_STAGES.indexOf(getFulfillment(orderId));
  const targetIndex = FULFILLMENT_STAGES.indexOf(target);
  if (targetIndex === -1) return "Неизвестная стадия.";
  if (targetIndex === currentIndex) return "Заказ уже находится в этой стадии.";
  if (targetIndex < currentIndex) return "Обратные переходы запрещены.";
  if (targetIndex > currentIndex + 1) {
    return `Стадии нельзя пропускать. Следующая: ${FULFILLMENT_STAGES[currentIndex + 1]}.`;
  }
  if (target === "PROCESSING" && !isOrderPaid(orderId)) {
    return `Заказ №${orderId} не оплачен: в обработку можно взять только оплаченный заказ.`;
  }

  const nextList = [];
  let replaced = false;
  for (const rec of s.orderAdmin) {
    if (rec.orderId === orderId) {
      nextList.push({ orderId, fulfillmentStatus: target });
      replaced = true;
    } else {
      nextList.push(rec);
    }
  }
  if (!replaced) nextList.push({ orderId, fulfillmentStatus: target });
  return commitOrderAdmin(nextList);
}
