import {useState} from 'react';
import {useMutation} from '@tanstack/react-query';
import {useHouseholdPause,changeHouseholdPause} from '@/api/household-plan';
import {useRefreshFinance} from '@/api/queries';
import {berlinToday} from '@/lib/calendar-dates';
import {monthName} from '@/lib/dates';
import {t as tr} from '@/i18n';
import {Card} from './ui/card';
import {Button} from './ui/button';
import {Dialog} from './ui/dialog';
import {ErrorNotice,Loading} from './feedback';
export function HouseholdPauseControl({month}:{month:string}){
 const q=useHouseholdPause(month),refresh=useRefreshFinance(),[open,setOpen]=useState(false);
 const save=useMutation({mutationFn:()=>changeHouseholdPause(q.data!),onSuccess:async()=>{await refresh();setOpen(false);},onError:()=>q.refetch(),retry:false});
 if(q.error)return <ErrorNotice error={q.error}/>;
 if(!q.data)return <Loading/>;
 const paused=q.data.paused;
 return <Card className="household-pause-control" data-testid="household-pause">
  <div><h2>{tr(paused?'Моя доля на паузе':'Моя доля коммуналки')}</h2><p>{tr(paused?'За этот месяц новая доля не начисляется. Старые долги сохраняются.':'Можно приостановить свою долю с выбранного месяца без нового долга.')}</p></div>
  <Button variant="secondary" disabled={month<berlinToday().slice(0,7)} onClick={()=>setOpen(true)}>{tr(paused?'Продолжить с этого месяца':'Приостановить с этого месяца')}</Button>
  {open&&<Dialog open title={tr(paused?'Возобновить мою долю?':'Приостановить мою долю?')} description={tr('Начиная с {0}',monthName(month))} onClose={()=>setOpen(false)} busy={save.isPending}>
   <p>{tr(paused?'С этого месяца доля снова рассчитывается по вашим правилам. Пауза за прошлые месяцы сохраняется.':'Ваша новая доля будет 0 € до возобновления. В плане второй участник покрывает полную сумму счетов. Это не оплата и не списание старых долгов.')}</p>
   <ErrorNotice error={save.error}/><div className="dialog-footer"><Button variant="secondary" onClick={()=>setOpen(false)} disabled={save.isPending}>{tr('Отмена')}</Button><Button disabled={save.isPending} onClick={()=>save.mutate()}>{tr(paused?'Возобновить':'На паузу')}</Button></div>
  </Dialog>}
 </Card>;
}
