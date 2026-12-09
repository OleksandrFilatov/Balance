import { getLanguage, getLocale } from "@/i18n";
import { t as tr } from "@/i18n";
import type {CSSProperties} from "react";
import {useDebtPlan,type Debt} from "@/api/debts";
import {formatMoney} from "@/lib/money";
import {Button} from "./ui/button";
import {ListChecks} from 'lucide-react';
import {remainingDebtPayments} from '@/lib/debt-payments-left';

const monthLabel=(date:string)=>new Intl.DateTimeFormat(getLocale(),{day:"numeric",month:"short",timeZone:"UTC"}).format(new Date(date+"T12:00:00Z"));
export function DebtCompactSchedule({debt,onPay}:{debt:Debt;onPay:()=>void}){
 const q=useDebtPlan(debt.id),p=q.data;
 const next=p?.segments.findIndex(s=>s.date===debt.terms.nextPayment)??-1,start=Math.max(0,next-1);
 const segments=p?.segments.slice(start,start+4)??[];
 const count=remainingDebtPayments(debt,p),last=count===null?0:Number(getLanguage()==="ru"?count%100n:count===1n?1n:0n),digit=last%10;
 const countLabel=count===null?tr('Количество требует расчёта'):count===0n?tr('Все платежи внесены'):tr(last<11||last>14?digit===1?'Остался {0} платёж':digit>=2&&digit<=4?'Осталось {0} платежа':'Осталось {0} платежей':'Осталось {0} платежей',new Intl.NumberFormat(getLocale()).format(count));
 const badge=<span className="debt-payments-left" data-testid="debt-payments-left"><ListChecks size={14} aria-hidden="true"/>{countLabel}</span>;
 if(!p)return <div className="debt-mini-schedule-placeholder">{q.error?tr("График недоступен"):tr("Загружаем график…")}</div>;
 if(!segments.length)return <div className="debt-mini-plan">{badge}{debt.terms.nextPayment?<div className="debt-mini-single"><span>{tr("К")}{" "}{monthLabel(debt.terms.nextPayment)}</span><strong>{p.nextAmount===null?tr("Уточнить сумму"):formatMoney(p.nextAmount)}</strong></div>:<div className="debt-mini-single"><span>{tr("Без фиксированного срока")}</span></div>}</div>;
 return <div className="debt-mini-plan">{badge}<div className="debt-mini-schedule" aria-label={tr("Краткий график: ")+debt.terms.name}>{segments.map(s=>{
  const actionable=debt.status==="ACTIVE"&&s.date===debt.terms.nextPayment;
  return <Button key={s.number} variant="ghost" className={"debt-mini-segment "+s.status.toLowerCase()} disabled={!actionable} aria-label={actionable?tr("Оплатить взнос ")+s.date+": "+debt.terms.name:monthLabel(s.date)+" · "+(s.status==="PAID"?tr("Оплачено"):formatMoney(s.remaining))} title={actionable?tr("Можно оплатить заранее. Фактическая дата — сегодня."):s.status==="PAID"?tr("Взнос оплачен"):tr("Сначала оплатите предыдущий взнос")} onClick={onPay} style={{"--installment-progress":Number(s.percent)+"%"} as CSSProperties}><span>{monthLabel(s.date)}</span><b>{s.status==="PAID"?tr("Оплачено"):formatMoney(s.remaining)}</b></Button>;
 })}</div></div>;
}
