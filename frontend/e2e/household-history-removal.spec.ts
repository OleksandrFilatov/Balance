import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
import {berlinToday} from '../src/lib/calendar-dates';
import {formatMoney} from '../src/lib/money';
test('active and cancelled history entries can be removed while paid total and cash remain intact',async({page},info)=>{
 expect((await page.request.get('/api/health')).headers()['x-balance-test-database']).toBe('isolated');const headers={Authorization:'Basic '+Buffer.from('ui-test:isolated-browser-tests-only-12345').toString('base64')};
 const read=async(path:string)=>{const r=await page.request.get('/api'+path,{headers});expect(r.ok(),await r.text()).toBe(true);return r.json();};
 const post=async(path:string,data:unknown)=>{const c=await read('/csrf');const r=await page.request.post('/api'+path,{headers:{...headers,[c.headerName]:c.token,'Idempotency-Key':randomUUID()},data});expect(r.ok(),await r.text()).toBe(true);return r.json();};
 const date=berlinToday(),month=date.slice(0,7),bank=await post('/accounts',{name:'History bank '+info.project.name,type:'BANK',currency:'EUR',initialBalance:'2000'});
 await post('/recurring',{name:'History bill '+info.project.name,type:'EXPENSE',amount:'200',accountId:bank.id,categoryId:'00000000-0000-0000-0001-000000000009',scope:'HOUSEHOLD',householdSplit:'EQUAL',frequency:'ONCE',firstDate:month+'-01',automatic:false});await post('/money/household-bills/prepare?month='+month,{});
 let state=await read('/money/household-bills?month='+month);const active=await post('/money/household-bills/pay?month='+month,{person:'MINE',accountId:bank.id,operationDate:date,expected:state.current.remaining.mine,amount:'36'});
 state=await read('/money/household-bills?month='+month);const cancelled=await post('/money/household-bills/pay?month='+month,{person:'MINE',accountId:bank.id,operationDate:date,expected:state.current.remaining.mine,amount:'7'});await post('/money/household-bills/payments/'+cancelled.id+'/cancel',{reason:'Test cancellation'});
 const before=await read('/money/household-bills?month='+month),cash=await read('/balances');
 await page.goto('/household');await page.getByLabel('Имя пользователя',{exact:true}).fill('ui-test');await page.getByLabel('Пароль',{exact:true}).fill('isolated-browser-tests-only-12345');await page.getByRole('button',{name:'Войти в Balance',exact:true}).click();
 await expect(page.getByTestId('household-paid-mine')).toHaveText(formatMoney(String(before.paid.mine)));await page.getByText('История оплат по месяцам',{exact:true}).click();
 for(const payment of [cancelled,active]){const row=page.locator('[data-payment-history="'+payment.id+'"]');await row.getByRole('button',{name:'Удалить из истории',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Удалить запись из истории?',exact:true});await dialog.getByRole('button',{name:'Удалить из истории',exact:true}).click();await expect(dialog).toHaveCount(0);await expect(row).toHaveCount(0);}
 await expect(page.getByTestId('household-paid-mine')).toHaveText(formatMoney(String(before.paid.mine)));await expect(page.getByTestId('household-current-mine')).toHaveText(formatMoney(String(before.current.remaining.mine)));expect(await read('/balances')).toEqual(cash);
 await page.locator('.household-person-totals').screenshot({path:info.outputPath('paid-total.png')});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});
