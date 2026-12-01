import { categoryName } from "@/i18n/category-names";
import { t as tr } from "@/i18n";
import { Link } from "react-router";
import {useQueries} from "@tanstack/react-query";
import {request} from "@/api/client";
import {financeKey} from "@/api/queries";
import {berlinToday} from "@/lib/calendar-dates";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRightLeft,
  ChevronRight,
} from "lucide-react";
import type { Transaction, Category, Account } from "@/api/types";
import { formatMoney } from "@/lib/money";
import { displayDate } from "@/lib/dates";
import { useFinanceUi } from "@/providers/finance-ui";
import {DeleteMoneyOperation} from "./recurring-actions";
export function MoneyList({
  transactions,
  categories,
  accounts,
  allowDelete=false,
}: {
  transactions: Transaction[];
  categories: Category[];
  accounts: Account[];
  allowDelete?:boolean;
}) {
  const { openTransaction } = useFinanceUi();
  const currentMonth=berlinToday().slice(0,7);
  const salaryPending=(t:Transaction)=>t.status==='PENDING'&&t.type==='INCOME'&&t.currency==='EUR'&&t.categoryId==='00000000-0000-0000-0002-000000000001';
  const forecastMonth=(t:Transaction)=>t.operationDate.slice(0,7)<currentMonth?currentMonth:t.operationDate.slice(0,7);
  const months=[...new Set(transactions.filter(salaryPending).map(forecastMonth))];
  const forecasts=useQueries({queries:months.map(month=>({queryKey:[...financeKey,'cash-outlook',month,'EUR'],queryFn:({signal}:{signal:AbortSignal})=>request<{expected:{id:string;amount:string}[]}>('/summary/outlook?'+new URLSearchParams({month,currency:'EUR'}),{signal})}))});
  return (
    <div className="money-list">
      {transactions.map((t) => {
        const salary=salaryPending(t),forecast=salary?forecasts[months.indexOf(forecastMonth(t))]:undefined;
        const amount=salary?(forecast?.data?forecast.data.expected.find(line=>line.id===t.id)?.amount??'0.00':null):t.amount;
        const reconciled=salary&&amount!==null&&amount!==t.amount;
        const adjustment = t.type === "OPENING_ADJUSTMENT",
          incoming =
            t.type === "INCOME" ||
            t.type === "LOAN_RECEIPT" ||
            t.type === "REVERSAL" ||
            (adjustment && !!t.creditAccountId);
        const category =
          categoryName(categories.find((c) => c.id === t.categoryId)) ??
          (adjustment
            ? tr("Корректировка остатка")
            : t.type === "EXPENSE"
              ? tr("Без категории")
              : t.type === "INCOME"
                ? tr("Доход")
            : t.type === "TRANSFER"
              ? tr("Перевод")
              : t.type === "DEBT_PRINCIPAL"
                ? tr("Погашение долга")
                : t.type === "REVERSAL"
                  ? tr("Возврат платежа")
                  : tr("Получение займа"));
        const Icon =
          t.type === "TRANSFER" || adjustment
            ? ArrowRightLeft
            : incoming
              ? ArrowDownLeft
              : ArrowUpRight;
        const content = (
          <>
            <span className={"entry-icon " + (incoming ? "income" : "")}>
              <Icon size={19} />
            </span>
            <span className="entry-description">
              <strong>{t.description || category}</strong>
              <small>
                {category} · {displayDate(t.operationDate)}
                {t.type === "EXPENSE" && t.scope === "HOUSEHOLD"
                  ? tr(" · Дом")
                  : ""}
                {t.type==='EXPENSE'&&t.scope==='PERSONAL'?' · '+tr(t.allowanceExpense?'На себя':'Обычная трата'):''}
                {t.status === "PENDING" ? salary&&amount!==null&&Number(amount)===0?tr(" · Больше не ожидается"):tr(" · Ожидает") : ""}
                {accounts.length > 1
                  ? " · " +
                    (accounts.find(
                      (a) => a.id === (t.debitAccountId ?? t.creditAccountId),
                    )?.name ?? "")
                  : ""}
              </small>
              {reconciled&&<small>{tr("Остаток по плану зарплаты")}</small>}
            </span>
            <span className="entry-value">
              {amount===null?(forecast?.error?tr("Не рассчитано"):tr("Загружаем сумму…")):<>{t.type === "TRANSFER" ? "" : incoming ? "+" : "−"}{formatMoney(amount, t.currency)}</>}
            </span>
            <ChevronRight size={15} />
          </>
        );
        const link = t.householdPaymentId ? "/household?payment="+t.householdPaymentId : t.debtId
          ? "/debts/" + t.debtId
          : t.recurringId
            ? "/recurring?history="+t.recurringId
            : adjustment
              ? "/money"
              : null;
        const row=link ? (
          <Link
            key={t.id}
            to={link}
            className="money-entry"
            data-testid="money-entry"
          >
            {content}
          </Link>
        ) : (
          <button
            type="button"
            key={t.id}
            className="money-entry"
            data-testid="money-entry"
            onClick={() => openTransaction(salary&&amount!==null?{...t,expectedAmount:amount}:t)}
          >
            {content}
          </button>
        );
        const removable=!t.debtId&&!t.recurringId&&!t.householdPaymentId&&!adjustment;
        return allowDelete&&removable?<div className="money-entry-row" key={t.id}>{row}<DeleteMoneyOperation transaction={t} compact/></div>:row;
      })}
    </div>
  );
}
