import {useQuery} from '@tanstack/react-query';
import {request} from '@/api/client';
import {financeKey} from '@/api/queries';
import {useMonthlyBudget} from '@/api/monthly-budget';
import {formatMoney,cents,decimal} from '@/lib/money';
import {t} from '@/i18n';
import {ErrorNotice,Loading} from './feedback';

export function BudgetMonthActivity({month,currency,incomeId,expenseId}:{month:string;currency:string;incomeId:string;expenseId:string}){
 const budget=useMonthlyBudget(month,currency);
 const personal=useQuery({queryKey:[...financeKey,'personal-allowance',month],queryFn:({signal})=>request<{spent:string}>('/money/personal-allowance?month='+month,{signal}),enabled:currency==='EUR'});
 const error=budget.error??personal.error;
 if(error)return <ErrorNotice error={error} retry={()=>{void budget.refetch();if(currency==='EUR')void personal.refetch();}}/>;
 if(!budget.data||currency==='EUR'&&!personal.data)return <Loading/>;
 return <div className="budget-month-activity">
  <div className="month-activity-total"><span>{t('Доходы за выбранный месяц')}</span><strong data-testid={incomeId}>{formatMoney(budget.data.income,currency)}</strong></div>
  <div className="month-activity-total"><span>{t('Потрачено за выбранный месяц')}</span><strong data-testid={expenseId}>{formatMoney(budget.data.expense,currency)}</strong>
   {currency==='EUR'&&personal.data&&<dl className="month-spending-parts"><div><dt>{t('На себя')}</dt><dd data-testid="month-spent-personal">{formatMoney(personal.data.spent,currency)}</dd></div><div><dt>{t('Другие расходы')}</dt><dd data-testid="month-spent-other">{formatMoney(decimal(cents(budget.data.expense)-cents(personal.data.spent)),currency)}</dd></div></dl>}
  </div>
 </div>;
}
