import {Link} from 'react-router';
import {useHouseholdBills} from '@/api/household-plan';
import type {MoneyOverview} from '@/api/money';
import {t as tr} from '@/i18n';
import {monthName} from '@/lib/dates';
import {cents,decimal,formatMoney} from '@/lib/money';
import {Card} from './ui/card';
import {ErrorNotice,Loading} from './feedback';

export function HouseholdMonthDebt({month}:{month:string}){
 const q=useHouseholdBills(month);
 if(q.error)return <ErrorNotice error={q.error}/>;
 if(!q.data)return <Loading/>;
 const {current,schedules}=q.data,schedule=schedules.find(s=>s.month===month);
 const show=(amount:string|null)=>amount===null?tr('Уточните сумму'):formatMoney(amount);
 return <Card className="household-debt-summary" data-testid="household-month-debt">
  <h2>{tr('Коммуналка за {0}',monthName(month))}</h2>
  <dl>
   <div><dt>{tr('Моя полная доля за месяц')}</dt><dd data-testid="household-month-full">{show(current.planned.mine)}</dd></div>
   <div><dt>{tr('Осталось оплатить на сегодня')}</dt><dd data-testid="household-month-unpaid">{show(current.remaining.mine)}</dd></div>
  </dl>
  {schedule?.targetMonth&&cents(schedule.deferred)>0n&&<p>{tr('Перенесено на {0}: {1}',monthName(schedule.targetMonth),formatMoney(schedule.deferred))}</p>}
  <Link className="text-link" to={'/household?month='+month}>{tr('Открыть коммуналку →')}</Link>
 </Card>;
}

export function HouseholdDueDetails({month,money}:{month:string;money:MoneyOverview}){
 const q=useHouseholdBills(month);
 const byMonth=new Map<string,bigint>();
 for(const d of money.deductions){
  if(d.type!=='HOUSEHOLD'||d.amount===null)continue;
  const m=/[?&]month=(\d{4}-\d{2})/.exec(d.href)?.[1];
  if(m)byMonth.set(m,(byMonth.get(m)??0n)+cents(d.amount));
 }
 const deferred=q.data?.schedules.filter(s=>s.targetMonth&&s.targetMonth>month&&cents(s.deferred)>0n)??[];
 if(!byMonth.size&&!deferred.length)return null;
 return <div className="household-due-details" data-testid="household-due-details">
  {[...byMonth].sort(([a],[b])=>a.localeCompare(b)).map(([m,amount])=>amount>0n&&<Link key={m} to={'/household?month='+m}>{tr('К оплате за {0}',monthName(m))}<b>{formatMoney(decimal(amount))}</b></Link>)}
  {deferred.map(s=><p key={s.month}>{tr('За {0}: {1} перенесено на {2}',monthName(s.month),formatMoney(s.deferred),monthName(s.targetMonth!))}{' '}{tr('В оплату этого месяца не входит.')}</p>)}
 </div>;
}
