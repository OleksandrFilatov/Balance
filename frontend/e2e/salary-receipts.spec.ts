import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
import {berlinToday,moveCalendar} from '../src/lib/calendar-dates';
import {formatMoney} from '../src/lib/money';
import {selectMonth} from './helpers';

test('advance and final pay total by work month and reuse an expected income once',async({page},info)=>{
 expect((await page.request.get('/api/health')).headers()['x-balance-test-database']).toBe('isolated');
 const headers={Authorization:'Basic '+Buffer.from('ui-test:isolated-browser-tests-only-12345').toString('base64')};
 const read=async(path:string)=>{const r=await page.request.get('/api'+path,{headers});expect(r.ok(),await r.text()).toBe(true);return r.json();};
 const post=async(path:string,data:unknown)=>{const csrf=await read('/csrf');const r=await page.request.post('/api'+path,{headers:{...headers,[csrf.headerName]:csrf.token,'Idempotency-Key':randomUUID()},data});expect(r.ok(),await r.text()).toBe(true);return r.json();};
 const today=berlinToday(),month=moveCalendar(today.slice(0,7)+'-01','month',info.project.name==='desktop'?-1:-2).slice(0,7);
 for(const receipt of (await read('/work-calendar/'+month+'/salary-receipts')).receipts){const tx=await read('/transactions/'+receipt.id),csrf=await read('/csrf');const r=await page.request.delete('/api/transactions/'+tx.id+'?version='+tx.version,{headers:{...headers,[csrf.headerName]:csrf.token}});expect(r.ok()).toBe(true);}
 const plan=await read('/money/household-plan?month='+month),csrf=await read('/csrf');
 const savedPlan=await page.request.put('/api/money/household-plan?month='+month,{headers:{...headers,[csrf.headerName]:csrf.token},data:{mine:'1600',ira:'1600',version:plan.version,mineSource:'MANUAL',myReceiptDate:today}});expect(savedPlan.ok(),await savedPlan.text()).toBe(true);
 const bank=await post('/accounts',{name:'Payroll fixture '+info.project.name,type:'BANK',currency:'EUR',initialBalance:'0'});
 const planned=await post('/transactions',{type:'INCOME',amount:'1600',currency:'EUR',debitAccountId:null,creditAccountId:bank.id,categoryId:'00000000-0000-0000-0002-000000000001',scope:'PERSONAL',operationDate:today,description:'Expected payroll fixture',status:'PENDING'});
 await page.goto('/money');await page.getByLabel('Имя пользователя',{exact:true}).fill('ui-test');await page.getByLabel('Пароль',{exact:true}).fill('isolated-browser-tests-only-12345');await page.getByRole('button',{name:'Войти в Balance',exact:true}).click();
 await page.getByRole('button',{name:'Зарплата / аванс',exact:true}).click();let dialog=page.getByRole('dialog',{name:'Записать выплату зарплаты',exact:true});await dialog.getByLabel('Месяц работы',{exact:true}).fill(month);await expect(dialog.getByLabel('Месяц работы',{exact:true})).toHaveValue(month);await dialog.getByLabel('Что получили',{exact:true}).selectOption('ADVANCE');await dialog.getByLabel('Получено, EUR',{exact:true}).fill('400');await dialog.getByLabel('Куда пришли деньги',{exact:true}).selectOption(bank.id);await dialog.screenshot({path:info.outputPath('advance-from-money.png')});await dialog.getByRole('button',{name:'Сохранить',exact:true}).click();await expect(dialog).toHaveCount(0);
 await expect(page.getByTestId('money-entry').filter({hasText:'Expected payroll fixture'}).filter({hasText:'Payroll fixture '+info.project.name}).locator('.entry-value')).toHaveText('+'+formatMoney('1200'));
 await page.goto('/work-calendar');await page.getByLabel('Имя пользователя',{exact:true}).fill('ui-test');await page.getByLabel('Пароль',{exact:true}).fill('isolated-browser-tests-only-12345');await page.getByRole('button',{name:'Войти в Balance',exact:true}).click();if(month!==today.slice(0,7))await selectMonth(page,month,'Месяц смен');
 await expect(page.getByTestId('salary-received-total')).toHaveText(formatMoney('400'));await expect(page.getByTestId('salary-advance')).toHaveText(formatMoney('400'));
 await expect(page.getByTestId('salary-planned')).toHaveText(formatMoney('1600'));await expect(page.getByTestId('salary-remaining')).toHaveText(formatMoney('1200'));
 const expectedSalary=async()=>((await read('/summary/outlook?month='+today.slice(0,7)+'&currency=EUR')).expected as any[]).filter(r=>r.categoryId==='00000000-0000-0000-0002-000000000001').reduce((sum,r)=>sum+Number(r.amount),0);
 expect(await expectedSalary()).toBe(1200);
 await page.getByRole('button',{name:'Записать выплату',exact:true}).click();dialog=page.getByRole('dialog',{name:'Записать выплату зарплаты',exact:true});await dialog.getByLabel('Что получили',{exact:true}).selectOption('FINAL');await dialog.getByLabel('Запись дохода',{exact:true}).selectOption(planned.id);await dialog.getByLabel('Получено, EUR',{exact:true}).fill('800');await dialog.getByRole('button',{name:'Сохранить',exact:true}).click();await expect(dialog).toHaveCount(0);
 await expect(page.getByTestId('salary-final')).toHaveText(formatMoney('800'));await expect(page.getByTestId('salary-received-total')).toHaveText(formatMoney('1200'));
 await expect(page.getByTestId('salary-planned')).toHaveText(formatMoney('1600'));await expect(page.getByTestId('salary-remaining')).toHaveText(formatMoney('0'));await expect(page.getByTestId('salary-receipts')).toContainText('Выплаты завершены');
 expect(await expectedSalary()).toBe(0);
 expect((await read('/balances')).accounts.find((a:any)=>a.accountId===bank.id).balance).toBe(1200);
 expect((await read('/transactions/'+planned.id)).status).toBe('CONFIRMED');expect((await read('/work-calendar/'+month+'/salary-receipts')).receipts).toHaveLength(2);
 await page.getByTestId('salary-receipts').screenshot({path:info.outputPath('salary-receipts.png')});
 await page.reload();await page.getByLabel('Имя пользователя',{exact:true}).fill('ui-test');await page.getByLabel('Пароль',{exact:true}).fill('isolated-browser-tests-only-12345');await page.getByRole('button',{name:'Войти в Balance',exact:true}).click();if(month!==today.slice(0,7))await selectMonth(page,month,'Месяц смен');await expect(page.getByTestId('salary-received-total')).toHaveText(formatMoney('1200'));
 await page.locator('.language-select select').selectOption('en');await expect(page.getByTestId('salary-receipts')).toContainText('Salary received');await page.locator('.language-select select').selectOption('de');await expect(page.getByTestId('salary-receipts')).toContainText('Erhaltenes Gehalt');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});
