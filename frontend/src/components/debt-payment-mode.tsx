import {useId} from 'react';
import {Banknote,Repeat2} from 'lucide-react';
import {t} from '@/i18n';

export function DebtPaymentMode({monthly,onChange,locked=false}:{monthly:boolean;onChange:(monthly:boolean)=>void;locked?:boolean}){
 const name=useId();
 return <div className="debt-payment-mode" role="radiogroup" aria-label={t('Тип платежа')}>
  {[{value:false,label:t('Единоразовый'),Icon:Banknote},{value:true,label:t('Ежемесячный'),Icon:Repeat2}].map(({value,label,Icon})=><label key={String(value)} className={locked&&!value?'is-disabled':''}>
   <input type="radio" name={name} checked={monthly===value} disabled={locked&&!value} onChange={()=>onChange(value)}/>
   <Icon size={16} aria-hidden="true"/><span>{label}</span>
  </label>)}
 </div>;
}
