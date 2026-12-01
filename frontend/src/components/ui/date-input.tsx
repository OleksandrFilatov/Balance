import {useEffect,useId,useRef,useState,type ComponentProps,type KeyboardEvent} from 'react';
import {CalendarDays,ChevronLeft,ChevronRight} from 'lucide-react';
import {getLocale,t as tr} from '@/i18n';
import {berlinToday,calendarDate,calendarLabel,calendarRange,moveCalendar,plusDays} from '@/lib/calendar-dates';
import {monthName} from '@/lib/dates';
import {Button} from './button';
import {Input} from './input';

type Props=Omit<ComponentProps<'input'>,'type'|'value'|'onChange'|'min'|'max'> & {
  value:string;
  onChange:(value:string)=>void;
  min?:string;
  max?:string;
};

/** Month navigation is local state: it never changes the date or remounts the picker. */
export function DateInput({value,onChange,min='0001-01-01',max='9999-12-31',disabled,...props}:Props){
  const [open,setOpen]=useState(false),[month,setMonth]=useState('');
  const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),heading=useId(),popup=useId();
  const today=berlinToday();
  const clamp=(day:string)=>calendarDate(day).getUTCFullYear()>9999?max:day<min?min:day>max?max:day;
  function show(){
    if(disabled)return;
    setMonth(clamp(value||today).slice(0,7));
    setOpen(true);
  }
  function close(){setOpen(false);trigger.current?.focus();}
  function choose(day:string){onChange(day);close();}
  useEffect(()=>{
    if(!open)return;
    const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false);};
    // Handle the inner calendar before the enclosing modal's document-level Escape listener.
    const escape=(event:globalThis.KeyboardEvent)=>{
      if(event.key==='Escape'&&root.current?.contains(event.target as Node)){
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    };
    document.addEventListener('pointerdown',outside);
    window.addEventListener('keydown',escape,true);
    return()=>{
      document.removeEventListener('pointerdown',outside);
      window.removeEventListener('keydown',escape,true);
    };
  },[open]);
  function keyboard(event:KeyboardEvent<HTMLButtonElement>,day:string){
    let next:string;
    if(event.key==='ArrowLeft')next=plusDays(day,-1);
    else if(event.key==='ArrowRight')next=plusDays(day,1);
    else if(event.key==='ArrowUp')next=plusDays(day,-7);
    else if(event.key==='ArrowDown')next=plusDays(day,7);
    else if(event.key==='Home')next=plusDays(day,-((calendarDate(day).getUTCDay()+6)%7));
    else if(event.key==='End')next=plusDays(day,6-((calendarDate(day).getUTCDay()+6)%7));
    else return;
    event.preventDefault();
    next=clamp(next);
    setMonth(next.slice(0,7));
    requestAnimationFrame(()=>root.current?.querySelector<HTMLButtonElement>('[data-date="'+next+'"]')?.focus());
  }
  const first=month+'-01',offset=open?(calendarDate(first).getUTCDay()+6)%7:0;
  const count=open?Number(calendarRange(first,'month').to.slice(-2)):0;
  const weekday=new Intl.DateTimeFormat(getLocale(),{weekday:'short',timeZone:'UTC'});
  return <div ref={root} className="date-input-control" onBlur={event=>{
    if(!event.currentTarget.contains(event.relatedTarget))setOpen(false);
  }}>
    <Input {...props} type="date" value={value} min={min} max={max} disabled={disabled}
      className={['date-input-field',props.className].filter(Boolean).join(' ')}
      onChange={event=>onChange(event.target.value)}
      onClick={event=>{event.preventDefault();show();}}
      onKeyDown={event=>{
        props.onKeyDown?.(event);
        if(event.key==='ArrowDown'&&event.altKey){event.preventDefault();show();requestAnimationFrame(()=>root.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus());}
      }}/>
    <Button ref={trigger} variant="ghost" size="icon" className="date-input-trigger" disabled={disabled}
      aria-label={tr('Открыть календарь')} aria-expanded={open} aria-controls={open?popup:undefined} aria-haspopup="dialog"
      onClick={()=>open?close():show()}><CalendarDays size={17}/></Button>
    {open&&<div id={popup} role="dialog" aria-labelledby={heading} className="date-input-calendar">
      <div className="date-input-heading">
        <Button variant="ghost" size="icon" aria-label={tr('Предыдущий месяц')} disabled={month<=min.slice(0,7)} onClick={()=>setMonth(moveCalendar(first,'month',-1).slice(0,7))}><ChevronLeft size={16}/></Button>
        <strong id={heading} aria-live="polite">{monthName(month)}</strong>
        <Button variant="ghost" size="icon" aria-label={tr('Следующий месяц')} disabled={month>=max.slice(0,7)} onClick={()=>setMonth(moveCalendar(first,'month',1).slice(0,7))}><ChevronRight size={16}/></Button>
      </div>
      <div className="date-input-weekdays" aria-hidden="true">{Array.from({length:7},(_,index)=><span key={index}>{weekday.format(calendarDate(plusDays('2026-11-23',index)))}</span>)}</div>
      <div className="date-input-days">
        {Array.from({length:42},(_,index)=>{
          const day=index-offset+1;
          if(day<1||day>count)return <span key={index}/>;
          const date=month+'-'+String(day).padStart(2,'0');
          return <Button key={index} variant="ghost" aria-label={calendarLabel(date)} aria-pressed={date===value} aria-current={date===today?'date':undefined}
            data-date={date} disabled={date<min||date>max} onKeyDown={event=>keyboard(event,date)} onClick={()=>choose(date)}>{day}</Button>;
        })}
      </div>
      <div className="date-input-footer">
        <Button variant="ghost" size="small" disabled={today<min||today>max} onClick={()=>choose(today)}>{tr('Сегодня')}</Button>
        <Button variant="ghost" size="small" onClick={close}>{tr('Закрыть календарь')}</Button>
      </div>
    </div>}
  </div>;
}
