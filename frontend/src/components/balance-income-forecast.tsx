import {useQuery} from '@tanstack/react-query';
import {request} from '@/api/client';
import {financeKey} from '@/api/queries';
import type {MoneyOverview} from '@/api/money';
import {t as tr} from '@/i18n';
import {cents,decimal,formatMoney} from '@/lib/money';
import {Button} from './ui/button';

export function BalanceIncomeForecast({money}:{money:MoneyOverview}){
 const month=money.until.slice(0,7),currency=money.currency;
 // Match statistics and salary forecasts, including advances already received.
 const q=useQuery({queryKey:[...financeKey,'cash-outlook',month,currency],queryFn:({signal})=>request<{expectedIncome:string}>('/summary/outlook?'+new URLSearchParams({month,currency}),{signal})});
 const projected=q.data&&money.afterMandatory!==null?decimal(cents(money.afterMandatory)+cents(q.data.expectedIncome)):null;
 return <section className="balance-income-forecast" aria-label={tr('После ожидаемых доходов и платежей')}>
  <span>{tr('После ожидаемых доходов и платежей')}</span>
  {q.error?<p>{tr('Не удалось рассчитать прогноз.')} <Button variant="ghost" size="small" onClick={()=>void q.refetch()}>{tr('Повторить')}</Button></p>:<>
   <strong data-testid="balance-after-income">{!q.data?tr('Считаем…'):projected===null?tr('Нужно уточнить платежи'):formatMoney(projected,currency)}</strong>
   {q.data&&<small>{tr('Ещё ожидается доходов: {0}',formatMoney(q.data.expectedIncome,currency))}</small>}
  </>}
 </section>;
}
