import {useRef,useState,type FormEvent} from 'react';
import {useMutation,useQuery} from '@tanstack/react-query';
import {Plus,ArrowDownLeft} from 'lucide-react';
import {request,write} from '@/api/client';
import {financeKey,useAccounts,useRefreshFinance,useTransactions} from '@/api/queries';
import type {Transaction} from '@/api/types';
import {useMoney} from '@/api/money';
import {useFinanceUi} from '@/providers/finance-ui';
import {formatMoney,normalizeMoney} from '@/lib/money';
import {berlinToday,calendarLabel} from '@/lib/calendar-dates';
import {monthName} from '@/lib/dates';
import {t} from '@/i18n';
import {Card} from './ui/card';
import {Button} from './ui/button';
import {Dialog} from './ui/dialog';
import {Field,Input,Select} from './ui/input';
import {ErrorNotice,Loading} from './feedback';
const SALARY='00000000-0000-0000-0002-000000000001';
interface Receipt {id:string;part:'ADVANCE'|'FINAL';amount:string;date:string}
interface Summary {month:string;advance:string;finalPay:string;total:string;receipts:Receipt[];plannedTotal:string|null;remainingExpected:string|null;complete:boolean;planSource:string}
export function SalaryReceipts({month}:{month:string}){
 const q=useQuery({queryKey:[...financeKey,'salary-receipts',month],queryFn:({signal})=>request<Summary>('/work-calendar/'+month+'/salary-receipts',{signal})});
 const [open,setOpen]=useState(false),[error,setError]=useState<Error|null>(null),ui=useFinanceUi();
 async function edit(id:string){try{setError(null);ui.openTransaction(await request<Transaction>('/transactions/'+id));}catch(e){setError(e as Error);}}
 return <Card className="salary-receipts" data-testid="salary-receipts"><div className="salary-receipts-heading"><div><span className="eyebrow-label">{monthName(month)}</span><h2>{t('Полученная зарплата')}</h2></div><Button size="small" variant="secondary" disabled={month>berlinToday().slice(0,7)||!q.data} onClick={()=>setOpen(true)}><Plus size={15}/>{t('Записать выплату')}</Button></div>
 <ErrorNotice error={q.error??error}/>{!q.data&&!q.error?<Loading/>:q.data&&<><div className="salary-receipts-totals"><div><span>{t('План зарплаты за месяц')}</span><strong data-testid="salary-planned">{q.data.plannedTotal===null?t('Не рассчитано'):formatMoney(q.data.plannedTotal)}</strong><small>{q.data.planSource==='MANUAL'?t('Указано в плане коммуналки'):t('По расчёту смен')}</small></div><div><span>{t('Ещё ожидается')}</span><strong data-testid="salary-remaining">{q.data.remainingExpected===null?t('Не рассчитано'):formatMoney(q.data.remainingExpected)}</strong><small>{q.data.complete?t('Выплаты завершены'):t('С учётом полученного аванса')}</small></div><div><span>{t('Фактически выплачено')}</span><strong data-testid="salary-received-total">{formatMoney(q.data.total)}</strong><small>{t('Аванс плюс окончательная выплата')}</small></div></div>
 <div className="salary-receipts-parts"><span>{t('Аванс')} <b data-testid="salary-advance">{formatMoney(q.data.advance)}</b></span><span>{t('Окончательная выплата')} <b data-testid="salary-final">{formatMoney(q.data.finalPay)}</b></span></div>
 {!!q.data.receipts.length&&<div className="salary-receipt-list">{q.data.receipts.map(r=><button type="button" key={r.id} onClick={()=>void edit(r.id)}><ArrowDownLeft size={15}/><span><b>{r.part==='ADVANCE'?t('Аванс'):t('Окончательная выплата')}</b><small>{calendarLabel(r.date)}</small></span><strong>{formatMoney(r.amount)}</strong></button>)}</div>}
 <p className="form-note">{t('Фактически получено: аванс плюс окончательная выплата за выбранный месяц работы. Каждая выплата учитывается в балансе один раз. Нажмите запись, чтобы исправить её.')}</p>
 {open&&<ReceiptForm month={month} summary={q.data} close={()=>setOpen(false)}/>}</>}</Card>;
}
export function SalaryReceiptDialog({close}:{close:()=>void}){
 const [month,setMonth]=useState(berlinToday().slice(0,7));
 const q=useQuery({queryKey:[...financeKey,'salary-receipts',month],queryFn:({signal})=>request<Summary>('/work-calendar/'+month+'/salary-receipts',{signal})});
 if(!q.data)return <Dialog open title={t('Записать выплату зарплаты')} description={t('За месяц работы: {0}',monthName(month))} onClose={close}><ErrorNotice error={q.error} retry={()=>void q.refetch()}/>{!q.error&&<Loading/>}</Dialog>;
 return <ReceiptForm key={month} month={month} summary={q.data} close={close} onMonthChange={setMonth}/>;
}
function ReceiptForm({month,summary,close,onMonthChange}:{month:string;summary:Summary;close:()=>void;onMonthChange?:(month:string)=>void}){
 const accounts=useAccounts(),money=useMoney(),refresh=useRefreshFinance(),today=berlinToday();
 const income=useTransactions({type:'INCOME',categoryId:SALARY,from:month+'-01',to:'9999-12-31',size:200});
 const [existing,setExisting]=useState(''),[part,setPart]=useState(summary.receipts.some(r=>r.part==='ADVANCE')?'FINAL':'ADVANCE'),[amount,setAmount]=useState(''),[date,setDate]=useState(today),[account,setAccount]=useState(money.data?.defaultAccountId??'');
 const [budgetMonth,setBudgetMonth]=useState('');
 const guard=useRef(false),key=useRef(crypto.randomUUID());
 const choices=(income.data?.content??[]).filter(r=>r.currency==='EUR'&&r.scope==='PERSONAL'&&!r.recurringId&&!r.debtId&&!r.householdPaymentId&&!summary.receipts.some(p=>p.id===r.id));
 const selected=choices.find(r=>r.id===existing),locked=selected?.status==='CONFIRMED';
 const available=accounts.data?.filter(a=>a.active&&a.currency==='EUR')??[],chosen=account||available.find(a=>a.id===money.data?.defaultAccountId)?.id||(available.length===1?available[0].id:'');
 const save=useMutation({mutationFn:()=>write<Summary>('/work-calendar/'+month+'/salary-receipts','POST',{part,amount:normalizeMoney(amount),date,accountId:chosen,existingTransactionId:existing||null,budgetMonth:budgetMonth||null},key.current),onSuccess:async()=>{await refresh();close();},retry:false});
 async function submit(e:FormEvent){e.preventDefault();if(guard.current)return;guard.current=true;try{await save.mutateAsync();}catch{}finally{guard.current=false;}}
 return <Dialog open title={t('Записать выплату зарплаты')} description={t('За месяц работы: {0}',monthName(month))} onClose={close} busy={save.isPending}><form className="form-stack" onSubmit={submit}><fieldset className="form-stack" disabled={save.isPending}>
 {onMonthChange&&<Field label={t('Месяц работы')}><Input type="month" value={month} min="0001-01" max={today.slice(0,7)} required onChange={e=>{if(/^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value)&&e.target.value>='0001-01'&&e.target.value<=today.slice(0,7))onMonthChange(e.target.value);}}/></Field>}
 <Field label={t('Что получили')}><Select value={part} onChange={e=>setPart(e.target.value)}><option value="ADVANCE">{t('Аванс')}</option><option value="FINAL">{t('Окончательная выплата')}</option></Select></Field>
 <Field label={t('Запись дохода')}><Select value={existing} onChange={e=>{const id=e.target.value,r=choices.find(r=>r.id===id);setExisting(id);if(r){setAmount(r.amount);setAccount(r.creditAccountId??'');setDate(r.status==='CONFIRMED'?r.operationDate:today);}else{setAmount('');setDate(today);}}}><option value="">{t('Новое поступление')}</option>{choices.map(r=><option key={r.id} value={r.id}>{r.status==='PENDING'?t('Ожидается'):t('Получено')} · {calendarLabel(r.operationDate)} · {formatMoney(r.amount)}{r.description?' · '+r.description:''}</option>)}</Select></Field>
 <p className="form-note">{t('Если доход уже записан в «Моих деньгах», выберите его выше: второй доход создан не будет. Ожидаемая запись станет полученной.')}</p>
 <Field label={t('Месяц бюджета')}><Input type="month" value={budgetMonth} onChange={e=>setBudgetMonth(e.target.value)} min="0001-01" max="9999-12"/></Field>
 <Field label={t('Получено, EUR')}><Input inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} readOnly={locked} required/></Field>
 <Field label={t('Дата получения')}><Input type="date" value={date} min={month+'-01'} max={today} onChange={e=>setDate(e.target.value)} readOnly={locked} required/></Field>
 <Field label={t('Куда пришли деньги')}><Select value={chosen} onChange={e=>setAccount(e.target.value)} disabled={locked} required><option value="">{t('Выберите счёт EUR')}</option>{accounts.data?.filter(a=>a.currency==='EUR'&&(a.active||a.id===selected?.creditAccountId)).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
 </fieldset><ErrorNotice error={save.error??accounts.error??income.error}/><div className="dialog-footer"><Button variant="secondary" disabled={save.isPending} onClick={close}>{t('Отмена')}</Button><Button type="submit" disabled={save.isPending||!chosen}>{t('Сохранить')}</Button></div></form></Dialog>;
}
