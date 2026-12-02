import {test,expect} from '@playwright/test';
import {selectMonth} from './helpers';
import {formatMoney} from '../src/lib/money';

test('first quarter of 2027 shows planned hours, deductions and provisional take-home pay',async({page})=>{
 expect((await page.request.get('/api/health')).headers()['x-balance-test-database']).toBe('isolated');
 const headers={Authorization:'Basic '+Buffer.from('ui-test:isolated-browser-tests-only-12345').toString('base64')};
 async function read(path:string){const r=await page.request.get('/api'+path,{headers});expect(r.ok(),await r.text()).toBe(true);return r.json();}
 const before=await read('/balances');
 for(const month of ['2027-01','2027-02','2027-03']){
  const m=await read('/work-calendar/'+month),csrf=await read('/csrf');
  const r=await page.request.put('/api/work-calendar/'+month,{headers:{...headers,[csrf.headerName]:csrf.token},data:{...m.settings,hourlyRate:'15.00',start:'06:00',end:'14:30',birthDate:'1995-01-01',saxony:false,children:0,childrenUnder25:0,healthExtra:'2.90'}});expect(r.ok(),await r.text()).toBe(true);
 }
 await page.goto('/work-calendar');await page.getByLabel('Имя пользователя',{exact:true}).fill('ui-test');await page.getByLabel('Пароль',{exact:true}).fill('isolated-browser-tests-only-12345');await page.getByRole('button',{name:'Войти в Balance',exact:true}).click();
 for(const [month,hours,gross] of [['2027-01',168,2520.00],['2027-02',160,2400.00],['2027-03',184,2760.00]] as const){
  await selectMonth(page,month,'Месяц смен');const m=await read('/work-calendar/'+month);
  expect(m.hours).toBe(hours);expect(m.gross).toBe(gross);expect(m.payroll.status).toBe('PROVISIONAL');expect(m.payroll.taxYear).toBe(2027);expect(m.payroll.net).toBeGreaterThan(0);expect(m.payroll.net).toBeLessThan(m.gross);
  await expect(page.getByTestId('work-net')).toHaveText(formatMoney(String(m.payroll.net)));await expect(page.getByTestId('work-gross')).toHaveText(formatMoney(String(gross)));await expect(page.getByTestId('work-payroll-provisional')).toContainText('проекту BMF');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
 expect(await read('/balances')).toEqual(before);
});
