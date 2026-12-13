import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
const origin = 'http://127.0.0.1:4779';

test('a committed upload loses the real response; reload recovers same receipt without duplicate', async ({page})=>{
  await page.goto('/');
  const failed = page.waitForEvent('requestfailed',{predicate:r=>r.url().endsWith('/api/uploads') && r.method()==='POST'});
  await page.getByRole('button',{name:'ارسال فایل نمونه'}).click();
  expect((await failed).failure().errorText).toBeTruthy();
  await expect(page.getByRole('status')).toContainText('وضعیت ثبت نامشخص است');
  const rid = await page.getByTestId('rid').innerText();
  await page.reload();
  await expect(page.getByRole('status')).toContainText('ثبت تأیید شد');
  await expect(page.getByTestId('rid')).toHaveText(rid);
  await expect(page.getByTestId('count')).toHaveText('۱');
  const receipt = await page.getByTestId('receipt').innerText();
  await page.getByRole('button',{name:'استعلام رسید'}).click();
  await expect(page.getByTestId('receipt')).toHaveText(receipt);
  await expect(page.getByTestId('count')).toHaveText('۱');
  await page.screenshot({path:'test-results/receipt-desktop.png',fullPage:true});
});

test('loss before commit recovers no receipt; retry reuses identity and creates one record', async ({page})=>{
  await page.goto('/');
  await page.getByRole('radio',{name:/قطع پیش از ثبت/}).check();
  await page.getByRole('button',{name:'ارسال فایل نمونه'}).click();
  await expect(page.getByRole('status')).toContainText('وضعیت ثبت نامشخص است');
  const rid = await page.getByTestId('rid').innerText();
  await page.reload();
  await expect(page.getByRole('status')).toContainText('رسیدی برای این ارسال پیدا نشد');
  await expect(page.getByTestId('count')).toHaveText('۰');
  await page.getByRole('button',{name:'تلاش دوباره با همین شناسه'}).click();
  await expect(page.getByRole('status')).toContainText('ثبت تأیید شد');
  await expect(page.getByTestId('count')).toHaveText('۱');
  await expect(page.getByTestId('rid')).toHaveText(rid);
});

test('same id is idempotent and cannot register a different sample', async ({request})=>{
  const sessionId=randomUUID(), requestId=randomUUID();
  const data={sessionId,requestId,file:'sample-admission.pdf',fault:'none'};
  const headers={origin};
  const first=await (await request.post('/api/uploads',{data,headers})).json();
  const repeated=await (await request.post('/api/uploads',{data,headers})).json();
  expect(repeated).toEqual(first);
  expect(first.count).toBe(1);
  const conflict=await request.post('/api/uploads',{data:{...data,file:'sample-profile.pdf'},headers});
  expect(conflict.status()).toBe(409);
  expect(await (await request.get(`/api/uploads/${sessionId}/${requestId}`)).json()).toEqual(first);
});

test('validates exact request shape, known sample, UUID and origin', async ({request})=>{
  const data={sessionId:randomUUID(),requestId:randomUUID(),file:'sample-admission.pdf',fault:'none'};
  for(const payload of [{...data,extra:'no'},{...data,file:'document.pdf'},{...data,requestId:'malformed'}]){
    expect((await request.post('/api/uploads',{data:payload,headers:{origin}})).status()).toBe(400);
  }
  expect((await request.post('/api/uploads',{data,headers:{origin:'https://example.test'}})).status()).toBe(403);
  expect(await (await request.get(`/api/uploads/${data.sessionId}/${data.requestId}`)).json()).toEqual({receipt:null,count:0});
});

test('normal upload is keyboard usable at 320px and page never overflows', async ({page})=>{
  await page.setViewportSize({width:320,height:820});
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('radio',{name:/قطع پس از ثبت/})).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const normal=page.getByRole('radio',{name:/ارسال عادی/});
  await expect(normal).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button',{name:'ارسال فایل نمونه'})).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toContainText('ثبت تأیید شد');
  await expect(page.getByTestId('count')).toHaveText('۱');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
  await page.screenshot({path:'test-results/receipt-mobile.png',fullPage:true});
});
