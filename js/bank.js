//Банк: счета Debit и Credit, проценты, переводы, погашение и оплата. Факт оплаты хранится только в банковской истории

import { BANK_CONFIG, ORDER_STATUS, PAYMENT_METHODS, STORAGE_KEYS } from "./constants.js";
import { saveToStorage } from "./storage.js";
import { getState } from "./store.js";
import { isValidBank } from "./validators.js";

//Подписи типов операций для вывода
export const TX_LABELS = {
  TOP_UP: "пополнение Debit",
  CREDIT_TO_DEBIT: "перевод Credit → Debit",
  DEBIT_TO_CREDIT: "погашение Debit → Credit",
  PAYMENT_DEBIT: "оплата заказа с Debit",
  PAYMENT_CREDIT: "оплата заказа в кредит",
};

//Проценты за использование кредита: 10% от суммы, округление до рубля
function calculateInterest(amount) {
  return Math.round((amount * BANK_CONFIG.INTEREST_PERCENT) / 100);
}

//Доступный кредит всегда вычисляется, отдельно не хранится
export function getAvailableCredit(bank) {
  return bank.creditLimit - bank.creditDebt;
}

//Сохраняет новое состояние одной записью. Возвращает "" при успехе или текст ошибки
function commitBank(nextBank) {
  if (!isValidBank(nextBank)) return "Операция нарушает ограничения счетов. Счета не изменены.";
  if (!saveToStorage(STORAGE_KEYS.BANK, nextBank)) return "Не удалось сохранить банковское состояние. Счета не изменены.";
  //Память обновляется только после успешной записи
  getState().bank = nextBank;
  return "";
}

//Общая проверка перед любой банковской операцией: вход, целостность данных, владелец счетов
function checkBankReady(out) {
  const s = getState();
  out.showLogin = false;
  if (!s.session.isLoggedIn || !s.profile) {
    out.showLogin = true;
    return "Для банковских операций выполните учебный вход.";
  }
  if (s.bankBroken) return "Банковские данные повреждены: операции отключены, чтобы не потерять счета.";
  if (!s.bank || s.bank.userEmail !== s.profile.email) return "Банковские счета недоступны для этого профиля.";
  return "";
}

//При учебном входе создаём стартовое состояние один раз, иначе оставляем сохранённое
export function prepareBank(out = {}) {
  const s = getState();
  if (s.bankBroken || !s.profile) return "";
  if (s.bank !== null) {
    if (s.bank.userEmail !== s.profile.email) {
      s.bankBroken = true;
      return "Банковские счета принадлежат другому email. Они не изменены; банковские операции отключены.";
    }
    return "";
  }
  const startBank = {
    userEmail: s.profile.email,
    debitBalance: BANK_CONFIG.START_DEBIT,
    creditLimit: BANK_CONFIG.CREDIT_LIMIT,
    creditDebt: 0,
    transactions: [],
  };
  if (!saveToStorage(STORAGE_KEYS.BANK, startBank)) {
    out.warning = "Не удалось создать банковские счета в браузере.";
  }
  s.bank = startBank;
  return "";
}

//Заказ оплачен, только если в банковской истории есть успешная операция оплаты с его orderId
export function isOrderPaid(orderId) {
  const { bank } = getState();
  if (!bank) return false;
  return bank.transactions.some(
    (tx) => (tx.type === "PAYMENT_DEBIT" || tx.type === "PAYMENT_CREDIT") && tx.orderId === orderId
  );
}

//Пополнение Debit
export function handleTopUp(amount, out = {}) {
  const err = checkBankReady(out);
  if (err) return err;
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return "Введите целое положительное число рублей, например 500 или 2500.";
  }
  const { bank } = getState();
  const nextDebit = bank.debitBalance + amount;
  if (!Number.isSafeInteger(nextDebit)) return "Слишком большая сумма.";
  const tx = {
    id: bank.transactions.length + 1,
    createdAt: new Date().toISOString(),
    type: "TOP_UP",
    amount,
    interest: 0,
    orderId: null,
    debitAfter: nextDebit,
    debtAfter: bank.creditDebt,
  };
  return commitBank({ ...bank, debitBalance: nextDebit, transactions: bank.transactions.concat([tx]) });
}

//Перевод Credit в Debit. Используем кредит, долг растёт на сумму + проценты
export function handleBorrow(amount, out = {}) {
  const err = checkBankReady(out);
  if (err) return err;
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return "Введите целое положительное число рублей, например 500 или 2500.";
  }
  const { bank } = getState();
  const interest = calculateInterest(amount);
  const growth = amount + interest;
  const available = getAvailableCredit(bank);
  if (growth > available) return "Недостаточно доступного кредита.";
  const nextDebit = bank.debitBalance + amount;
  if (!Number.isSafeInteger(nextDebit)) return "Слишком большая сумма.";
  const tx = {
    id: bank.transactions.length + 1,
    createdAt: new Date().toISOString(),
    type: "CREDIT_TO_DEBIT",
    amount,
    interest,
    orderId: null,
    debitAfter: nextDebit,
    debtAfter: bank.creditDebt + growth,
  };
  return commitBank({
    ...bank,
    debitBalance: nextDebit,
    creditDebt: bank.creditDebt + growth,
    transactions: bank.transactions.concat([tx]),
  });
}

//Перевод Debit -> Credit: погашение долга, новые проценты не начисляются
export function handleRepay(amount, out = {}) {
  const err = checkBankReady(out);
  if (err) return err;
  const { bank } = getState();
  if (bank.creditDebt === 0) return "Долга нет: погашение недоступно.";
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return "Введите целое положительное число рублей, например 500 или 2500.";
  }
  if (amount > bank.creditDebt) return "Сумма больше долга.";
  if (amount > bank.debitBalance) return "Недостаточно средств на Debit.";
  const nextDebit = bank.debitBalance - amount;
  const nextDebt = bank.creditDebt - amount;
  const tx = {
    id: bank.transactions.length + 1,
    createdAt: new Date().toISOString(),
    type: "DEBIT_TO_CREDIT",
    amount,
    interest: 0,
    orderId: null,
    debitAfter: nextDebit,
    debtAfter: nextDebt,
  };
  return commitBank({
    ...bank,
    debitBalance: nextDebit,
    creditDebt: nextDebt,
    transactions: bank.transactions.concat([tx]),
  });
}

//Оплата заказа. Сумма берётся из сохранённого заказа, а не из текста на экране. Повторная оплата невозможна
export function payOrder(orderId, out = {}) {
  const err = checkBankReady(out);
  if (err) return err;
  const s = getState();
  const order = s.orders.find((o) => o.id === orderId);
  if (!order || order.userEmail !== s.profile.email) return "Заказ не найден или принадлежит другому профилю.";
  if (isOrderPaid(order.id)) return `Заказ №${order.id} уже оплачен. Повторная оплата невозможна.`;
  if (!PAYMENT_METHODS.includes(order.paymentMethod)) return `У заказа №${order.id} недопустимый способ оплаты.`;

  const { bank } = s;
  let nextBank;
  //Debit: проценты 0, долг не меняется
  if (order.paymentMethod === "Debit") {
    if (order.total > bank.debitBalance) {
      return `Недостаточно средств на Debit: нужно ${order.total} ₽, на счёте ${bank.debitBalance} ₽. Заказ остаётся ${ORDER_STATUS}.`;
    }
    const nextDebit = bank.debitBalance - order.total;
    const tx = {
      id: bank.transactions.length + 1,
      createdAt: new Date().toISOString(),
      type: "PAYMENT_DEBIT",
      amount: order.total,
      interest: 0,
      orderId: order.id,
      debitAfter: nextDebit,
      debtAfter: bank.creditDebt,
    };
    nextBank = { ...bank, debitBalance: nextDebit, transactions: bank.transactions.concat([tx]) };
  } else {
    //Credit: проценты входят в долг и в проверку лимита
    const interest = calculateInterest(order.total);
    const growth = order.total + interest;
    const available = getAvailableCredit(bank);
    if (growth > available) {
      return `Недостаточно доступного кредита: нужно ${growth} ₽, доступно ${available} ₽. Заказ остаётся ${ORDER_STATUS}.`;
    }
    const nextDebt = bank.creditDebt + growth;
    const tx = {
      id: bank.transactions.length + 1,
      createdAt: new Date().toISOString(),
      type: "PAYMENT_CREDIT",
      amount: order.total,
      interest,
      orderId: order.id,
      debitAfter: bank.debitBalance,
      debtAfter: nextDebt,
    };
    nextBank = { ...bank, creditDebt: nextDebt, transactions: bank.transactions.concat([tx]) };
  }
  return commitBank(nextBank);
}
