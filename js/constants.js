//Константы приложения: ключи localStorage, статусы и учебные параметры банка. Менять их нужно только здесь

//Ключи localStorage (шесть ключей проекта)
export const STORAGE_KEYS = {
  PROFILE: "os_profile",
  CART: "os_cart",
  ORDERS: "os_orders",
  BANK: "os_bank",
  CATALOG: "os_catalog",
  ORDER_ADMIN: "os_order_admin",
};

//Допустимые способы оплаты заказа
export const PAYMENT_METHODS = ["Debit", "Credit"];
//Статус только что созданного заказа. Факт оплаты хранится в банковской истории, а не в заказе
export const ORDER_STATUS = "DEMO_CREATED";
//Стадии обработки заказа по порядку: переход возможен только к следующей
export const FULFILLMENT_STAGES = ["NEW", "PROCESSING", "SHIPPED", "COMPLETED"];
//Типы банковских операций
export const TRANSACTION_TYPES = [
  "TOP_UP",
  "CREDIT_TO_DEBIT",
  "DEBIT_TO_CREDIT",
  "PAYMENT_DEBIT",
  "PAYMENT_CREDIT",
];

//Начальные категории и следующий свободный ID товара (используются при первом запуске)
export const START_CATEGORIES = ["Электроника", "Одежда", "Дом"];
export const START_NEXT_ID = 10;
//Сколько товаров показывать в рейтинге популярных
export const TOP_LIMIT = 5;

//Учебные параметры банка: стартовый Debit, кредитный лимит и разовые проценты (%)
export const BANK_CONFIG = {
  START_DEBIT: 10000,
  CREDIT_LIMIT: 30000,
  INTEREST_PERCENT: 10,
};

//Идентификатор приложения Google (не секрет). Адрес страницы должен быть разрешён в консоли Google Cloud
export const GOOGLE_CLIENT_ID =
  "938559387227-v6n2htkm2ct3fppcl591gtjv3ssmjird.apps.googleusercontent.com";
