import type {HouseholdPlan} from '@/api/household-plan';
import {cents,decimal} from './money';

const directCategories=new Set(['00000000-0000-0000-0001-000000000003','00000000-0000-0000-0004-000000000001']);
const directNames=new Set(['вода','электричество','water','electricity','wasser','strom']);
/** Allocate the monthly share between full direct bills and the partner transfer. No money is posted. */
export function householdTransfer(plan:HouseholdPlan){
 // Older household entries can retain another category; use the same named water/power grouping as the household page.
 const bills=plan.items.filter(i=>(directNames.has((i.name??'').trim().toLowerCase())||directCategories.has(i.categoryId))&&cents(i.total)>0n);
 const reserve=bills.reduce((sum,i)=>sum+cents(i.total),0n);
 const net=plan.mine===null?null:cents(plan.mine)-reserve;
 return {bills,reserve:decimal(reserve),transfer:net===null?null:decimal(net>0n?net:0n),refund:net===null?null:decimal(net<0n?-net:0n)};
}
