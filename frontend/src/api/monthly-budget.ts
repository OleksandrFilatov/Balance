import {useQuery} from '@tanstack/react-query';
import {request} from './client';
import {financeKey} from './queries';
export interface MonthlyBudgetData {actualBalance:string;forecastClosing:string|null;income:string;expense:string;operations:{id:string;type:string;amount:string;date:string;description:string;href:string;editable:boolean}[]}
export function useMonthlyBudget(month:string,currency:string){
 return useQuery({queryKey:[...financeKey,'budget',month,currency],queryFn:({signal})=>request<MonthlyBudgetData>('/money/budget?'+new URLSearchParams({month,currency}),{signal})});
}
