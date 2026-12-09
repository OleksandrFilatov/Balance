import type {Debt,DebtPlan} from '@/api/debts';
import {cents} from './money';
/** Include a partly paid installment and a smaller final installment. Never count only the visible page. */
export function remainingDebtPayments(debt:Debt,plan?:DebtPlan):bigint|null{
 const remaining=cents(debt.remaining);
 if(remaining<=0n)return 0n;
 const monthly=debt.terms.monthlyPayment??plan?.monthlyAmount;
 if(!monthly||cents(monthly)<=0n)return 1n;
 if(debt.terms.annualRate&&Number(debt.terms.annualRate)>0)return null;
 const amount=cents(monthly);
 return (remaining+amount-1n)/amount;
}
