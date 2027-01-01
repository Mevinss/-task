export type CategoryKind = 'expense' | 'income';

export interface Category {
  id: string;
  name: string;
  kind: CategoryKind;
  icon: string;
  /** Месячный лимит в тиынах. */
  limit?: number;
}

export interface Account {
  id: string;
  name: string;
  icon: string;
  /** Накопления показываются на отдельном экране. */
  savings: boolean;
  goal?: number;
  goalName?: string;
}

/** transfer не расход и не доход; adjust меняет только остаток счёта. */
export type OperationKind = 'expense' | 'refund' | 'income' | 'transfer' | 'adjust';

export interface Operation {
  id: string;
  kind: OperationKind;
  /** В тиынах, больше нуля. У adjust может быть меньше нуля. */
  amount: number;
  /** Местная дата, yyyy-MM-dd. */
  date: string;
  accountId: string;
  toAccountId?: string;
  categoryId?: string;
  note: string;
  via: 'manual' | 'apple_pay' | 'statement' | 'telegram';
  createdAt: string;
  /** Общий номер операций одной выписки, чтобы её можно было отменить целиком. */
  batch?: string;
  /** Название карты из Wallet: по нему следующая оплата попадает на тот же счёт. */
  card?: string;
  demo?: boolean;
}

export type Period = 'week' | 'month' | 'year';

export interface Subscription {
  id: string;
  name: string;
  amount: number;
  period: Period;
  nextDate: string;
  /** День месяца первой оплаты: без него 31-е число после февраля стало бы 28-м. */
  anchorDay: number;
  categoryId: string;
  accountId: string;
  demo?: boolean;
}

export interface FinanceState {
  version: 1;
  categories: Category[];
  accounts: Account[];
  operations: Operation[];
  subscriptions: Subscription[];
  monthLimit?: number;
  /** Повторы, которые решено не считать подпиской. */
  ignoredRepeats: string[];
  /** Лимиты, которые поставил пример: их нужно убрать вместе с ним. */
  demo?: { monthLimit: number; limits: Record<string, number>; goal: { accountId: string; goal: number; goalName: string } };
}
