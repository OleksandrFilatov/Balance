import {useMonthlyBudget} from '@/api/monthly-budget';
import {Link} from 'react-router';
import {Wallet,ChartNoAxesCombined,ArrowDownLeft,ArrowUpRight,CalendarDays,Info,ChevronDown,ListOrdered} from 'lucide-react';
import {request} from '@/api/client';
import type {Transaction} from '@/api/types';
import {useFinanceUi} from '@/providers/finance-ui';
import {formatMoney,cents,decimal} from '@/lib/money';
import {calendarLabel} from '@/lib/calendar-dates';
import {monthName} from '@/lib/dates';
import {t} from '@/i18n';
import {Card} from './ui/card';
import {ErrorNotice,Loading} from './feedback';
import '@/styles/monthly-budget.css';
export function MonthlyBudget({month,currency}:{month:string;currency:string}){
 const ui=useFinanceUi(),q=useMonthlyBudget(month,currency);
 if(q.error)return <ErrorNotice error={q.error} retry={()=>void q.refetch()}/>;
 if(!q.data)return <Loading/>;
 const b=q.data,help=t('Месяц бюджета группирует операции. Перенос между месяцами не зачисляет и не списывает деньги повторно.');
 const metrics=[
  {label:t('На счетах сейчас'),amount:b.actualBalance,id:'budget-actual',Icon:Wallet,tone:'cash'},
  {label:t('Прогноз на конец месяца'),amount:b.forecastClosing,id:'budget-forecast',Icon:ChartNoAxesCombined,tone:'forecast'},
  {label:t('Доходы бюджета'),amount:b.income,id:'budget-income',Icon:ArrowDownLeft,tone:'income'},
  {label:t('Расходы бюджета'),amount:b.expense,id:'budget-expense',Icon:ArrowUpRight,tone:'expense'},
 ];
 return <Card className="monthly-budget" data-testid="monthly-budget">
  <header className="budget-heading"><div className="budget-title"><span className="budget-calendar"><CalendarDays size={18}/></span><h2>{t('Месяц бюджета')}</h2></div><div className="budget-period"><span>{monthName(month)} · {currency}</span><span className="budget-info" title={help} aria-label={help} tabIndex={0}><Info size={16}/></span></div></header>
  <div className="budget-metrics">{metrics.slice(2).map(({label,amount,id,Icon,tone})=><div className={'budget-metric budget-tone-'+tone} key={id}><span className="budget-metric-icon"><Icon size={17}/></span><div className="budget-metric-copy"><span>{label}</span><strong className={amount?.startsWith('-')?'is-negative':undefined} data-testid={id}>{amount===null?t('Не рассчитано'):formatMoney(amount,currency)}</strong></div></div>)}</div>
  <details className="budget-extra-details"><summary>{t('Остаток и прогноз')}</summary><div className="budget-metrics">{metrics.slice(0,2).map(({label,amount,id,Icon,tone})=><div className={'budget-metric budget-tone-'+tone} key={id}><span className="budget-metric-icon"><Icon size={17}/></span><div className="budget-metric-copy"><span>{label}</span><strong data-testid={id}>{amount===null?t('Не рассчитано'):formatMoney(amount,currency)}</strong></div></div>)}</div></details>
  <div className="budget-footer"><details className="budget-details"><summary><ListOrdered size={16}/><span>{t('Операции бюджета')}</span><span className="budget-count">{b.operations.length}</span><ChevronDown size={14} className="budget-chevron"/></summary><div className="budget-operations">{b.operations.map(op=>{
   const value=cents(op.amount),incoming=op.type==='INCOME'?value>=0n:value<0n;
   return <div className="budget-operation" key={op.id}>{op.editable?<button type="button" onClick={async()=>{try{ui.openTransaction(await request<Transaction>('/transactions/'+op.id));}catch{ui.notify(t('Не удалось загрузить'));}}}>{op.description||t(op.type==='INCOME'?'Доход':'Расход')}<small>{calendarLabel(op.date)}</small></button>:<Link to={op.href}>{op.description||t('Платёж')}<small>{calendarLabel(op.date)}</small></Link>}<b>{incoming?'+':'−'}{formatMoney(decimal(value<0n?-value:value),currency)}</b></div>;
  })}</div></details><Link className="budget-payment-link" to={'/household?month='+month}>{t('Коммуналка: внести часть платежа →')}</Link></div>
 </Card>;
}
