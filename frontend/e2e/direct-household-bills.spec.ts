import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
import {berlinToday} from '../src/lib/calendar-dates';
import {formatMoney} from '../src/lib/money';
test('full water bill debits once, credits contribution and reverses cleanly',async({page},info)=>{
 expect((await page.request.get('/api/health')).headers()['x-balance-test-database']).toBe('isolated');const headers={Authorization:'Basic '+Buffer.from('ui-test:isolated-browser-tests-only-12345').toString('base64')};
 const read=async(path:string)=>{const r=await page.request.get('/api'+path,{headers});expect(r.ok(),await r.text()).toBe(true);return r.json();};
 const write=async(path:string,data:unknown,method='POST')=>{const c=await read('/csrf');const r=await page.request.fetch('/api'+path,{method,headers:{...headers,[c.headerName]:c.token,'Idempotency-Key':randomUUID()},data});expect(r.ok(),await r.text()).toBe(true);return r.json();};
 const month=berlinToday().slice(0,7),bank=await write('/accounts',{name:'Direct bank '+info.project.name,type:'BANK',currency:'EUR',initialBalance:'2000'});
 const water=await write('/recurring',{name:'Water',type:'EXPENSE',amount:'60',accountId:bank.id,categoryId:'00000000-0000-0000-0004-000000000001',scope:'HOUSEHOLD',householdSplit:'PROPORTIONAL',frequency:'ONCE',firstDate:month+'-01',automatic:false});
 await write('/recurring',{name:'Rent',type:'EXPENSE',amount:'140',accountId:bank.id,categoryId:'00000000-0000-0000-0001-000000000002',scope:'HOUSEHOLD',householdSplit:'PROPORTIONAL',frequency:'ONCE',firstDate:month+'-01',automatic:false});
 for(const [name,categoryId,amount] of [['Electricity','00000000-0000-0000-0001-000000000003','80'],['Food','00000000-0000-0000-0001-000000000001','200'],['Internet','00000000-0000-0000-0001-000000000004','40']]){
  if(!(await read('/recurring')).some((r:any)=>r.template.categoryId===categoryId))await write('/recurring',{name,type:'EXPENSE',amount,accountId:bank.id,categoryId,scope:'HOUSEHOLD',householdSplit:'PROPORTIONAL',frequency:'ONCE',firstDate:month+'-01',automatic:false});
 }
 const plan=await read('/money/household-plan?month='+month);await write('/money/household-plan?month='+month,{mine:'1000',ira:'1000',mineSource:'MANUAL',version:plan.version},'PUT');await write('/money/household-bills/prepare?month='+month,{});
 const before=await read('/money/household-bills?month='+month);
 await page.goto('/household');await page.getByLabel('Имя пользователя',{exact:true}).fill('ui-test');await page.getByLabel('Пароль',{exact:true}).fill('isolated-browser-tests-only-12345');await page.getByRole('button',{name:'Войти в Balance',exact:true}).click();
 const grid=page.locator('.household-fixed-grid'),waterCard=grid.locator('[data-category-key="water"]');await waterCard.getByRole('button',{name:'Вода',exact:true}).click();await expect(page.getByRole('region',{name:'Платежи: Вода',exact:true})).toBeVisible();await waterCard.getByRole('button',{name:'Вода',exact:true}).click();
 const action=grid.locator('[data-direct-template="'+water.id+'"]');await action.getByRole('button',{name:/Оплатил полный счёт/}).click();const dialog=page.getByRole('dialog',{name:'Оплата полного счёта',exact:true});await dialog.getByLabel('Откуда оплатить',{exact:true}).selectOption(bank.id);await dialog.screenshot({path:info.outputPath('full-bill.png'),animations:'disabled'});await dialog.getByRole('button',{name:'Подтвердить оплату',exact:true}).click();await expect(dialog).toHaveCount(0);
 await expect(action).toContainText('Полный счёт оплачен');await expect(page.getByTestId('household-current-mine')).toHaveText(formatMoney(String(Number(before.current.remaining.mine)-60)));
 const balance=async()=>Number((await read('/balances')).accounts.find((a:any)=>a.accountId===bank.id).balance);expect(await balance()).toBe(1940);expect((await read('/money/household-direct?month='+month)).find((p:any)=>p.templateId===water.id).cashAmount).toBe(60);
 if(info.project.name==='iphone')await page.setViewportSize({width:320,height:740});
 await grid.screenshot({path:info.outputPath('compact-household-cards.png'),animations:'disabled'});
 expect(await grid.locator('.home-section').evaluateAll(cards=>cards.every(card=>{
  const box=card.getBoundingClientRect(),button=card.querySelector('.home-category-button')!.getBoundingClientRect();
  return getComputedStyle(card).borderTopWidth==='1px'&&box.height<300&&Array.from(card.querySelectorAll('.direct-bill-action')).every(action=>{const footer=action.getBoundingClientRect();return footer.top>=button.bottom-1&&footer.bottom<=box.bottom+1&&footer.left>=box.left&&footer.right<=box.right;});
 }))).toBe(true);
 await action.getByRole('button',{name:'Отменить',exact:true}).click();await expect(action.getByRole('button',{name:/Оплатил полный счёт/})).toBeVisible();await expect(page.getByTestId('household-current-mine')).toHaveText(formatMoney(String(before.current.remaining.mine)));expect(await balance()).toBe(2000);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});
