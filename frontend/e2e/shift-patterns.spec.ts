import {test,expect} from '@playwright/test';
import {berlinToday,moveCalendar,plusDays} from '../src/lib/calendar-dates';
import {selectMonth} from './helpers';

test('editable named shifts update future defaults and preserve an individual day',async({page},info)=>{
 expect((await page.request.get('/api/health')).headers()['x-balance-test-database']).toBe('isolated');
 const headers={Authorization:'Basic '+Buffer.from('ui-test:isolated-browser-tests-only-12345').toString('base64')};
 const read=async(path:string)=>{const r=await page.request.get('/api'+path,{headers});expect(r.ok(),await r.text()).toBe(true);return r.json();};
 const today=berlinToday(),month=moveCalendar(today,'month',1).slice(0,7),before=await read('/balances'),past=await read('/work-calendar/'+today.slice(0,7));
 const initial=await read('/work-calendar/'+month),date=initial.days.find((d:any)=>d.working&&!d.custom&&!d.completed).date;
 await page.goto('/work-calendar');await page.getByLabel('Имя пользователя',{exact:true}).fill('ui-test');await page.getByLabel('Пароль',{exact:true}).fill('isolated-browser-tests-only-12345');await page.getByRole('button',{name:'Войти в Balance',exact:true}).click();
 await selectMonth(page,month,'Месяц смен');await page.getByRole('button',{name:'Изменить смену: '+date,exact:true}).click();
 await page.getByRole('button',{name:'Названия и время смен',exact:true}).click();let dialog=page.getByRole('dialog',{name:'Названия и время смен',exact:true});
 const first=dialog.getByRole('group',{name:'Первая смена',exact:true}),second=dialog.getByRole('group',{name:'Вторая смена',exact:true});
 await first.getByLabel('Название смены',{exact:true}).fill('Склад '+info.project.name);await first.getByLabel('Начало смены',{exact:true}).fill('07:00');await first.getByLabel('Конец смены',{exact:true}).fill('15:00');
 await second.getByLabel('Название смены',{exact:true}).fill('Ночная');await second.getByLabel('Начало смены',{exact:true}).fill('15:00');await second.getByLabel('Конец смены',{exact:true}).fill('23:00');
 await page.screenshot({path:info.outputPath('shift-pattern-settings.png'),animations:'disabled'});await dialog.getByRole('button',{name:'Применить к графику',exact:true}).click();await expect(dialog).toHaveCount(0);
 dialog=page.getByRole('dialog');await expect(dialog.getByRole('button',{name:'Склад '+info.project.name+' 07:00–15:00',exact:true})).toBeVisible();await dialog.getByRole('button',{name:'Отмена',exact:true}).click();await expect(dialog).toHaveCount(0);
 const configured=await read('/work-calendar/'+month);expect(configured.patterns.effectiveFrom).toBe(plusDays(today,1));expect(configured.days.find((d:any)=>d.date===date).start).toBe('07:00:00');expect(configured.days.find((d:any)=>d.date===date).shiftName).toBe('Склад '+info.project.name);
 expect((await read('/work-calendar/'+today.slice(0,7))).days.filter((d:any)=>d.date<=today)).toEqual(past.days.filter((d:any)=>d.date<=today));
 await page.getByRole('button',{name:'Изменить смену: '+date,exact:true}).click();dialog=page.getByRole('dialog');await dialog.getByRole('button',{name:'Редактировать Свои часы',exact:true}).click();await dialog.getByLabel('Название смены',{exact:true}).fill('Короткая смена');await dialog.getByLabel('Начало смены',{exact:true}).fill('09:00');await dialog.getByLabel('Конец смены',{exact:true}).fill('13:00');await dialog.getByLabel('Вычесть перерыв 30 минут',{exact:true}).uncheck();await expect(dialog.locator('.shift-paid-time')).toContainText('4 ч 0 мин');await page.screenshot({path:info.outputPath('named-shift.png'),animations:'disabled'});await dialog.getByRole('button',{name:'Сохранить смену',exact:true}).click();await expect(dialog).toHaveCount(0);
 const custom=(await read('/work-calendar/'+month)).days.find((d:any)=>d.date===date);expect(custom.shiftName).toBe('Короткая смена');expect(custom.paidMinutes).toBe(240);await expect(page.getByRole('button',{name:'Изменить смену: '+date,exact:true})).toContainText('Короткая смена');
 await page.getByRole('button',{name:'Изменить смену: '+date,exact:true}).click();dialog=page.getByRole('dialog');await expect(dialog.getByLabel('Название смены',{exact:true})).toHaveValue('Короткая смена');await expect(dialog.getByLabel('Начало смены',{exact:true})).toHaveValue('09:00');await dialog.getByRole('button',{name:'Отмена',exact:true}).click();
 expect(await read('/balances')).toEqual(before);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});
