import {test,expect} from '@playwright/test';
import {berlinToday} from '../src/lib/calendar-dates';
import {cents,decimal,formatMoney} from '../src/lib/money';

test('future income stays pending and 80 expense followed by 105 received adds exactly 25',async({page},info)=>{
 const headers={Authorization:'Basic '+Buffer.from('ui-test:isolated-browser-tests-only-12345').toString('base64')};
 expect((await page.request.get('/api/health')).headers()['x-balance-test-database']).toBe('isolated');
 async function read(path:string){const r=await page.request.get('/api'+path,{headers});expect(r.ok(),await r.text()).toBe(true);return r.json();}
 async function post(path:string,data:unknown){const csrf=await read('/csrf');const r=await page.request.post('/api'+path,{headers:{...headers,[csrf.headerName]:csrf.token},data});expect(r.ok(),await r.text()).toBe(true);return r.status()===204?null:r.json();}
 const account=await post('/accounts',{name:'Cash regression '+info.project.name,type:'BANK',currency:'EUR',initialBalance:'0'});await post('/money/default-account',{accountId:account.id});const base=await read('/balances');const initial=cents(String(base.totalsByCurrency.EUR));
 await page.goto('/');await page.getByLabel('Имя пользователя',{exact:true}).fill('ui-test');await page.getByLabel('Пароль',{exact:true}).fill('isolated-browser-tests-only-12345');await page.getByRole('button',{name:'Войти в Balance',exact:true}).click();
 async function enter(type:'EXPENSE'|'INCOME',date:string,note:string){
  await page.getByRole('button',{name:type==='INCOME'?'Добавить доход':'Добавить расход',exact:true}).click();const dialog=page.getByRole('dialog');await dialog.getByLabel('Сумма, EUR',{exact:true}).fill(type==='INCOME'?'105':'80');
  await dialog.getByLabel('Категория',{exact:true}).selectOption(type==='INCOME'?'00000000-0000-0000-0002-000000000001':'00000000-0000-0000-0001-000000000001');
  const accountSelect=dialog.getByLabel(type==='INCOME'?'На счёт':'Со счёта',{exact:true});if(await accountSelect.count())await accountSelect.selectOption(account.id);
  await dialog.getByLabel(type==='INCOME'?'Дата получения денег':'Дата оплаты',{exact:true}).fill(date);await dialog.getByLabel('Описание (необязательно)',{exact:true}).fill(note);return dialog;
 }
 let dialog=await enter('EXPENSE',berlinToday(),'Actual expense');await dialog.getByRole('button',{name:'Добавить расход',exact:true}).click();await expect(dialog).toHaveCount(0);await expect(page.getByTestId('total-balance')).toHaveText(formatMoney(decimal(initial-8000n)));
 const future=new Date(berlinToday()+'T12:00:00Z');future.setUTCDate(future.getUTCDate()+14);
 dialog=await enter('INCOME',future.toISOString().slice(0,10),'Future income');await expect(dialog.getByLabel('Статус',{exact:true})).toHaveValue('PENDING');await expect(dialog.getByLabel('Статус',{exact:true})).toBeDisabled();await expect(dialog.getByRole('status')).toContainText('не изменит текущий баланс');await dialog.getByRole('button',{name:'Добавить доход',exact:true}).click();await expect(dialog).toHaveCount(0);await expect(page.getByTestId('total-balance')).toHaveText(formatMoney(decimal(initial-8000n)));
 dialog=await enter('INCOME',berlinToday(),'Actual received income');await dialog.getByRole('button',{name:'Добавить доход',exact:true}).click();await expect(dialog).toHaveCount(0);await expect(page.getByTestId('total-balance')).toHaveText(formatMoney(decimal(initial+2500n)));
 const balances=await read('/balances');expect(balances.accounts.find((a:any)=>a.accountId===account.id).balance).toBe(25);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});
