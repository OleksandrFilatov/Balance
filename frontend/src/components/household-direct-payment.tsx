import {useRef,useState} from 'react';
import {useMutation,useQuery} from '@tanstack/react-query';
import {request,write} from '@/api/client';
import {financeKey,useAccounts,useRefreshFinance} from '@/api/queries';
import {useMoney} from '@/api/money';
import {useHouseholdPlan,useHouseholdBills,cancelHouseholdPayment} from '@/api/household-plan';
import {formatMoney,cents,decimal} from '@/lib/money';
import {berlinToday} from '@/lib/calendar-dates';
import {monthName} from '@/lib/dates';
import {t} from '@/i18n';
import {Button} from './ui/button';
import {Dialog} from './ui/dialog';
import {Field,Input,Select} from './ui/input';
import {ErrorNotice} from './feedback';
import {CircleCheck} from 'lucide-react';
export interface DirectPayment {paymentId:string;templateId:string;cashAmount:string;creditedAmount:string;excessAmount:string;date:string}
export function useDirectPayments(month:string){return useQuery({queryKey:[...financeKey,'household-direct',month],queryFn:({signal})=>request<DirectPayment[]>('/money/household-direct?month='+month,{signal})});}
export function FullBillPayment({month,templateId,name}:{month:string;templateId:string;name:string}){
 const [open,setOpen]=useState(false),plan=useHouseholdPlan(month),bills=useHouseholdBills(month),direct=useDirectPayments(month),refresh=useRefreshFinance();
 const undo=useMutation({mutationFn:(id:string)=>cancelHouseholdPayment(id),onSuccess:()=>refresh(),retry:false});
 const item=plan.data?.items.find(i=>i.templateId===templateId),paid=direct.data?.find(p=>p.templateId===templateId);
 const already=bills.data?.current.items.some(i=>i.templateId===templateId&&(i.iraPaid||i.legacyTransactionId));
 if(!item||cents(item.total)<=0n)return null;
 return <div className="direct-bill-action" data-direct-template={templateId}><ErrorNotice error={direct.error??undo.error}/>{paid?<><span className="direct-bill-status"><CircleCheck size={14} aria-hidden="true"/>{t('Полный счёт оплачен')}: <strong>{formatMoney(paid.cashAmount)}</strong></span><Button variant="ghost" size="small" className="direct-bill-undo" disabled={undo.isPending} onClick={()=>undo.mutate(paid.paymentId)}>{t('Отменить')}</Button>{cents(paid.excessAmount)>0n&&<small>{t('Сверх моей доли: {0}',formatMoney(paid.excessAmount))}</small>}</>:<Button variant="secondary" size="small" disabled={!direct.data||already||!!direct.error} onClick={()=>setOpen(true)}>{t('Оплатил полный счёт')}: {formatMoney(item.total)}</Button>}
 {open&&<FullBillDialog month={month} templateId={templateId} name={name} total={item.total} remaining={bills.data?.current.remaining.mine??null} close={()=>setOpen(false)}/>}
 </div>;
}
function FullBillDialog({month,templateId,name,total,remaining,close}:{month:string;templateId:string;name:string;total:string;remaining:string|null;close:()=>void}){
 const accounts=useAccounts(),money=useMoney(),refresh=useRefreshFinance(),key=useRef(crypto.randomUUID());
 const [chosen,setChosen]=useState(''),[date,setDate]=useState(berlinToday());const available=accounts.data?.filter(a=>a.active&&a.currency==='EUR')??[];const account=chosen||money.data?.defaultAccountId||(available.length===1?available[0].id:'');
 const save=useMutation({mutationFn:()=>write('/money/household-direct?month='+month,'POST',{templateId,accountId:account,date,expected:total},key.current),onSuccess:async()=>{await refresh();close();},retry:false});
 return <Dialog open title={t('Оплата полного счёта')} description={name+' · '+monthName(month)} onClose={close} busy={save.isPending}><form className="form-stack" onSubmit={event=>{event.preventDefault();if(!save.isPending)save.mutate();}}>
 <strong>{formatMoney(total)}</strong><p>{t('Со счёта спишется полный счёт. Эта сумма уменьшит оставшуюся мою долю коммуналки.')}</p>
 {remaining!==null&&cents(total)>cents(remaining)&&<p className="warning-text">{t('Сверх моей доли: {0}',formatMoney(decimal(cents(total)-cents(remaining))))}</p>}
 <Field label={t('Откуда оплатить')}><Select required value={account} onChange={event=>setChosen(event.target.value)}><option value="">{t('Выберите счёт')}</option>{available.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
 <Field label={t('Дата оплаты')}><Input type="date" value={date} max={berlinToday()} required onChange={event=>setDate(event.target.value)}/></Field>
 <ErrorNotice error={save.error??accounts.error}/><div className="dialog-footer"><Button variant="secondary" disabled={save.isPending} onClick={close}>{t('Отмена')}</Button><Button type="submit" disabled={save.isPending||!account}>{t('Подтвердить оплату')}</Button></div>
 </form></Dialog>;
}
