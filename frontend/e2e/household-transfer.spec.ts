import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
import {householdTransfer} from '../src/lib/household-transfer';
import type {HouseholdPlan} from '../src/api/household-plan';
import {formatMoney,cents} from '../src/lib/money';
import {berlinToday,moveCalendar} from '../src/lib/calendar-dates';
import {selectMonth} from './helpers';

test('full direct bills are reserved without charging the share twice',()=>{
 const item=(categoryId:string,total:string)=>({categoryId,total,templateId:randomUUID()});
 const base={items:[item('00000000-0000-0000-0001-000000000003','150.01'),item('00000000-0000-0000-0004-000000000001','50.02'),item('other','800')],mine:'400.03'} as HouseholdPlan;
 const result=householdTransfer(base);expect(result.reserve).toBe('200.03');expect(result.transfer).toBe('200.00');
 expect(cents(result.transfer!)+cents(result.reserve)-cents(result.refund!)).toBe(cents(base.mine!));
 expect(householdTransfer({...base,mine:'100.00'})).toMatchObject({transfer:'0.00',refund:'100.03'});
 expect(householdTransfer({...base,mine:null}).transfer).toBeNull();
 expect(householdTransfer({...base,items:[]})).toMatchObject({reserve:'0.00',transfer:'400.03'});
 expect(householdTransfer({...base,items:[{...base.items[0],categoryId:'legacy-rent-category',name:'Вода',total:'50.02'}]}).reserve).toBe('50.02');
});

test('household transfer plan uses full water and electricity bills and never moves money',async({page},info)=>{
 expect((await page.request.get('/api/health')).headers()['x-balance-test-database']).toBe('isolated');
 const headers={Authorization:'Basic '+Buffer.from('ui-test:isolated-browser-tests-only-12345').toString('base64')};
 const read=async(path:string)=>{const r=await page.request.get('/api'+path,{headers});expect(r.ok(),await r.text()).toBe(true);return r.json();};
 const write=async(path:string,data:unknown,method='POST')=>{const csrf=await read('/csrf');const r=await page.request.fetch('/api'+path,{method,headers:{...headers,[csrf.headerName]:csrf.token,'Idempotency-Key':randomUUID()},data});expect(r.ok(),await r.text()).toBe(true);return r.status()===204?null:r.json();};
 const month=moveCalendar(berlinToday().slice(0,7)+'-01','month',info.project.name==='desktop'?2:3).slice(0,7);
 for(const rule of await read('/recurring'))if(rule.template.scope==='HOUSEHOLD'&&rule.template.firstDate===month+'-01')await write('/recurring/'+rule.id+'?version='+rule.version,undefined,'DELETE');
 const account=await write('/accounts',{name:'Transfer fixture '+info.project.name,type:'BANK',currency:'EUR',initialBalance:'1000'});
 for(const [name,amount,categoryId] of [['Вода','50','00000000-0000-0000-0001-000000000002'],['Power fixture','150','00000000-0000-0000-0001-000000000003'],['Rent fixture','800','00000000-0000-0000-0001-000000000002']])await write('/recurring',{name,description:'',type:'EXPENSE',amount,accountId:account.id,categoryId,scope:'HOUSEHOLD',frequency:'ONCE',firstDate:month+'-01',automatic:false,householdSplit:'PROPORTIONAL'});
 let p=await read('/money/household-plan?month='+month);await write('/money/household-plan?month='+month,{mine:'800',ira:'1200',version:p.version,mineSource:'MANUAL'},'PUT');
 const before=await read('/balances');
 await page.goto('/household');await page.getByLabel('Имя пользователя',{exact:true}).fill('ui-test');await page.getByLabel('Пароль',{exact:true}).fill('isolated-browser-tests-only-12345');await page.getByRole('button',{name:'Войти в Balance',exact:true}).click();await selectMonth(page,month,'Месяц домашних расходов');
 const card=page.getByTestId('household-transfer');await expect(card.getByTestId('household-transfer-amount')).toHaveText(formatMoney('200'));await expect(card.getByTestId('household-direct-reserve')).toHaveText(formatMoney('200'));await expect(card).toContainText(formatMoney('50'));await expect(card).toContainText(formatMoney('150'));
 await card.screenshot({path:info.outputPath('household-transfer.png')});
 p=await read('/money/household-plan?month='+month);await write('/money/household-plan?month='+month,{mine:'0',ira:'2000',version:p.version,mineSource:'MANUAL'},'PUT');
 await page.getByRole('button',{name:/Обновить данные/}).click();await expect(card.getByTestId('household-transfer-amount')).toHaveText(formatMoney('0'));await expect(card.getByTestId('household-transfer-refund')).toContainText(formatMoney('200'));
 expect(await read('/balances')).toEqual(before);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.locator('.language-select select').selectOption('en');await expect(card).toContainText('Keep for water and electricity');await page.locator('.language-select select').selectOption('de');await expect(card).toContainText('Für Wasser und Strom behalten');
});
