import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
import type {Debt} from '../src/api/debts';
import {remainingDebtPayments} from '../src/lib/debt-payments-left';
import {berlinToday,moveCalendar} from '../src/lib/calendar-dates';
const debt=(remaining:string,monthlyPayment:string|null,annualRate:string|null=null)=>({remaining,terms:{monthlyPayment,annualRate}} as Debt);
test('payment count includes partial and smaller final payments and avoids float rounding',()=>{
 expect(remainingDebtPayments(debt('280','40'))).toBe(7n);expect(remainingDebtPayments(debt('130','35'))).toBe(4n);expect(remainingDebtPayments(debt('105','35'))).toBe(3n);
 expect(remainingDebtPayments(debt('100','30'))).toBe(4n);expect(remainingDebtPayments(debt('0.01','40'))).toBe(1n);expect(remainingDebtPayments(debt('0',null))).toBe(0n);expect(remainingDebtPayments(debt('230',null))).toBe(1n);
 expect(remainingDebtPayments(debt('99999999999999999.99','0.01'))).toBe(9999999999999999999n);expect(remainingDebtPayments(debt('100','30','10'))).toBeNull();
});
test('card count updates after partial payment, completed installment and reversal',async({page},info)=>{
 expect((await page.request.get('/api/health')).headers()['x-balance-test-database']).toBe('isolated');const headers={Authorization:'Basic '+Buffer.from('ui-test:isolated-browser-tests-only-12345').toString('base64')};
 const read=async(path:string)=>{const r=await page.request.get('/api'+path,{headers});expect(r.ok(),await r.text()).toBe(true);return r.json();};
 const post=async(path:string,data:unknown)=>{const c=await read('/csrf');const r=await page.request.post('/api'+path,{headers:{...headers,[c.headerName]:c.token,'Idempotency-Key':randomUUID()},data});expect(r.ok(),await r.text()).toBe(true);return r.json();};
 const date=berlinToday(),name='Count '+info.project.name,bank=await post('/accounts',{name,type:'BANK',currency:'EUR',initialBalance:'1000'});
 const monthly=await post('/debts/monthly',{name,payment:'35',firstDate:date,endDate:moveCalendar(date,'month',3).slice(0,8)+date.slice(8)});
 const single=await post('/debts',{terms:{name:'Single '+info.project.name,creditor:'Fixture',description:'',kind:'PERSONAL',annualRate:null,monthlyPayment:null,nextPayment:date},originalAmount:'230',openingRemaining:'230',currency:'EUR',origin:'EXISTING',accountId:null,operationDate:null});
 const pay=(principal:string)=>post('/debts/'+monthly.id+'/payments',{accountId:bank.id,principal,interest:'0',operationDate:date,scope:'PERSONAL',description:'Count test',nextPayment:null});
 await pay('10');await page.goto('/debts');await page.getByLabel('Имя пользователя',{exact:true}).fill('ui-test');await page.getByLabel('Пароль',{exact:true}).fill('isolated-browser-tests-only-12345');await page.getByRole('button',{name:'Войти в Balance',exact:true}).click();
 const card=page.locator('[data-debt-id="'+monthly.id+'"]');await expect(card.getByTestId('debt-payments-left')).toHaveText('Осталось 4 платежа');await expect(page.locator('[data-debt-id="'+single.id+'"]').getByTestId('debt-payments-left')).toHaveText('Остался 1 платёж');
 const payment=await pay('25');await page.getByRole('button',{name:/Обновить данные/}).click();await expect(card.getByTestId('debt-payments-left')).toHaveText('Осталось 3 платежа');await card.screenshot({path:info.outputPath('payments-left.png')});
 await post('/debts/'+monthly.id+'/payments/'+payment.id+'/reverse',{operationDate:date,reason:'Test reversal'});await page.getByRole('button',{name:/Обновить данные/}).click();await expect(card.getByTestId('debt-payments-left')).toHaveText('Осталось 4 платежа');
 expect((await read('/balances')).accounts.find((a:any)=>a.accountId===bank.id).balance).toBe(990);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});
