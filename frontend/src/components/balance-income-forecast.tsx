import {useQuery} from '@tanstack/react-query';
import {useState} from 'react';
import {request} from '@/api/client';
import {financeKey} from '@/api/queries';
import type {MoneyOverview} from '@/api/money';
import {t as tr} from '@/i18n';
import {formatMoney} from '@/lib/money';
import {Button} from './ui/button';
import {ExpectedIncomeSources} from './expected-income-sources';
import {Dialog} from './ui/dialog';
import {monthName} from '@/lib/dates';

export function BalanceIncomeForecast({money,testId,onDetails}:{money:MoneyOverview;testId:string;onDetails:()=>void}){
 const [open,setOpen]=useState(false);
 const month=money.until.slice(0,7),currency=money.currency;
 // Match statistics and salary forecasts, including advances already received.
 const q=useQuery({queryKey:[...financeKey,'cash-outlook',month,currency],queryFn:({signal})=>request<{expectedIncome:string;afterExpectedIncome:string|null}>('/summary/outlook?'+new URLSearchParams({month,currency}),{signal})});
 const projected=q.data?.afterExpectedIncome??null;
 return <section className="balance-income-forecast" aria-label={tr('После моих обязательных платежей')}>
  <span>{tr('После моих обязательных платежей')}</span>
  {q.error?<p>{tr('Не удалось рассчитать прогноз.')} <Button variant="ghost" size="small" onClick={()=>void q.refetch()}>{tr('Повторить')}</Button></p>:<>
   <strong data-testid={testId}><span data-testid="balance-after-income">{!q.data?tr('Считаем…'):projected===null?tr('Нужно уточнить платежи'):formatMoney(projected,currency)}</span></strong>
   {q.data&&<small>{tr('С учётом ожидаемых доходов: {0}',formatMoney(q.data.expectedIncome,currency))}</small>}
   <small>{money.afterMandatory===null?tr('Известно к оплате'):tr('К оплате до конца месяца')}: {formatMoney(money.mandatory,currency)}</small>
   <button type="button" className="deductions-open" onClick={onDetails}>{tr('Из чего складывается →')}</button>
   {q.data&&<Button variant="ghost" size="small" className="balance-income-open" onClick={()=>setOpen(true)}>{tr('Ожидаемые доходы в этом месяце')} →</Button>}
   {open&&<Dialog open title={tr('Ожидаемые доходы в этом месяце')} description={monthName(month)} onClose={()=>setOpen(false)}><ExpectedIncomeSources month={month} currency={currency} appearance="full"/></Dialog>}
  </>}
 </section>;
}
