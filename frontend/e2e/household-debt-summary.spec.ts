import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
import {berlinToday,moveCalendar} from '../src/lib/calendar-dates';
import {formatMoney} from '../src/lib/money';
import {navigateTo,selectMonth} from './helpers';

test('historical bills show the full share; a deferred current bill does not hide older arrears',async({page},info)=>{
 expect((await page.request.get('/api/health')).headers()['x-balance-test-database']).toBe('isolated');
 const headers={Authorization:'Basic '+Buffer.from('ui-test:isolated-browser-tests-only-12345').toString('base64')};
 const read=async(path:string)=>{const r=await page.request.get('/api'+path,{headers});expect(r.ok(),await r.text()).toBe(true);return r.json();};
 const post=async(path:string,data:unknown)=>{const csrf=await read('/csrf');const r=await page.request.post('/api'+path,{headers:{...headers,[csrf.headerName]:csrf.token,'Idempotency-Key':randomUUID()},data});expect(r.ok(),await r.text()).toBe(true);return r.json();};
 const month=berlinToday().slice(0,7),previous=moveCalendar(month+'-01','month',-1).slice(0,7);
 const bank=await post('/accounts',{name:'Household history '+info.project.name,type:'BANK',currency:'EUR',initialBalance:'2000'});
 await post('/recurring',{name:'Historical bill '+info.project.name,description:'',type:'EXPENSE',amount:'200',accountId:bank.id,categoryId:'00000000-0000-0000-0001-000000000009',scope:'HOUSEHOLD',householdSplit:'EQUAL',frequency:'MONTHLY',firstDate:previous+'-01',automatic:false});
 await post('/money/household-bills/prepare?month='+month,{});
 let statement=await read('/money/household-bills?month='+month);
 const schedule=statement.schedules.find((s:any)=>s.month===month);
 await post('/money/household-bills/defer?month='+month,{amount:(Number(statement.current.remaining.mine)-Number(schedule.deferred)).toFixed(2),expected:statement.current.remaining.mine,version:schedule.version});
 const current=await read('/money/period?month='+month),balances=await read('/balances');
 await page.goto('/');
 await page.getByLabel('Имя пользователя',{exact:true}).fill('ui-test');await page.getByLabel('Пароль',{exact:true}).fill('isolated-browser-tests-only-12345');await page.getByRole('button',{name:'Войти в Balance',exact:true}).click();
 const detail=page.getByTestId('household-due-details');
 await expect(detail.locator('a[href="/household?month='+previous+'"]')).toBeVisible();
 await expect(detail).toContainText('В оплату этого месяца не входит.');
 await expect(page.getByTestId('mandatory-household')).toHaveText(formatMoney(String(current.overview.breakdown.household.amount)));
 const past=await read('/money/household-bills?month='+previous);
 for(const path of ['/','/money']){
  if(path==='/money')await navigateTo(page,path);
  await selectMonth(page,previous);
  await expect(page.getByTestId('household-month-full')).toHaveText(formatMoney(String(past.current.planned.mine)));
  await expect(page.getByTestId('household-month-unpaid')).toHaveText(formatMoney(String(past.current.remaining.mine)));
  await expect(page.getByTestId('household-month-debt')).toBeVisible();
  await page.getByTestId('household-month-debt').screenshot({path:info.outputPath(path==='/money'?'money-history.png':'home-history.png')});
 }
 expect((await read('/balances')).accounts).toEqual(balances.accounts);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});
