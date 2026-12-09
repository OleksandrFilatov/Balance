import {useState} from 'react';
import {Copy,Check,ArrowUpRight,Wallet} from 'lucide-react';
import {type HouseholdPlan,useHouseholdBills} from '@/api/household-plan';
import {useDirectPayments} from './household-direct-payment';
import {useHouseholdNames} from '@/api/household-profile';
import {householdTransfer} from '@/lib/household-transfer';
import {cents,formatMoney,decimal} from '@/lib/money';
import {monthName} from '@/lib/dates';
import {t} from '@/i18n';
import {Card} from './ui/card';
import {Button} from './ui/button';

export function HouseholdTransfer({plan}:{plan:HouseholdPlan}){
 const names=useHouseholdNames(),bills=useHouseholdBills(plan.month),direct=useDirectPayments(plan.month),allocation=householdTransfer(plan);
 if(direct.data&&bills.data){
  const paid=new Set(direct.data.map(p=>p.templateId));allocation.bills=allocation.bills.filter(b=>!paid.has(b.templateId)&&!plan.paused);allocation.reserve=decimal(allocation.bills.reduce((sum,b)=>sum+cents(b.total),0n));
  if(bills.data.current.remaining.mine!==null){const net=cents(bills.data.current.remaining.mine)-cents(allocation.reserve);allocation.transfer=decimal(net>0n?net:0n);allocation.refund=decimal((net<0n?-net:0n)+direct.data.reduce((sum,p)=>sum+cents(p.excessAmount),0n));}
 }
 const [copied,setCopied]=useState(false),[copyFailed,setCopyFailed]=useState(false);
 async function copy(){
  try{await navigator.clipboard.writeText(allocation.transfer!.replace('.',','));setCopied(true);setCopyFailed(false);}
  catch{setCopyFailed(true);}
 }
 if(plan.paused&&!direct.data?.length)return <Card className="household-transfer" data-testid="household-transfer"><h2>{t('Моя доля на паузе')}</h2><p>{t('Новые платежи и переводы за этот месяц не планируются. Старые долги показаны отдельно.')}</p></Card>;
 return <Card className="household-transfer" data-testid="household-transfer">
  <div className="household-transfer-heading"><div><span className="eyebrow-label">{monthName(plan.month)}</span><h2>{t('Как распределить мою долю')}</h2></div><span className="soft-badge">{t('План на месяц')}</span></div>
  <div className="household-transfer-grid">
   <div className="household-transfer-primary"><span><ArrowUpRight size={16}/>{t('Перевести: {0}',names.partner)}</span><strong data-testid="household-transfer-amount">{allocation.transfer===null?'—':formatMoney(allocation.transfer)}</strong><Button variant="secondary" size="small" disabled={allocation.transfer===null||cents(allocation.transfer)===0n} onClick={()=>void copy()}>{copied?<Check size={14}/>:<Copy size={14}/>}{copied?t('Скопировано'):t('Скопировать сумму')}</Button>{copyFailed&&<small role="status">{t('Не удалось скопировать. Выделите сумму вручную.')}</small>}</div>
   <div className="household-transfer-reserve"><span><Wallet size={16}/>{t('Оставить на воду и электричество')}</span><strong data-testid="household-direct-reserve">{formatMoney(allocation.reserve)}</strong><ul>{allocation.bills.map(b=><li key={b.templateId}><span>{b.name}</span><b>{formatMoney(b.total)}</b></li>)}</ul><small>{t('Полная сумма счетов, которые списываются с вашей карты.')}</small></div>
  </div>
  {plan.mine===null?<p className="warning-text">{t('Укажите зарплаты, чтобы рассчитать перевод.')}</p>:<p className="household-transfer-equation">{t('Остаток моей доли')}: <b>{formatMoney(bills.data?.current.remaining.mine??plan.mine)}</b> − {t('Счета с моей карты')}: <b>{formatMoney(allocation.reserve)}</b></p>}
  {allocation.refund!==null&&cents(allocation.refund)>0n&&<p className="warning-text" data-testid="household-transfer-refund">{t('Получить от {0}: {1}. Прямые счета больше вашей доли.',names.partner,formatMoney(allocation.refund))}</p>}
  <p className="form-note">{t('Оплаченные счета и взносы уже вычтены. Показан остаток для перевода и ещё не оплаченных прямых счетов.')}</p>
 </Card>;
}
