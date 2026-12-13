import { test,expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

test('single-file preview shows same UI with no network, then recovers after reload', async ({page})=>{
  const dir=mkdtempSync(join(tmpdir(),'receipt-offline-'));
  const file=join(dir,'preview.html');
  try {
    execFileSync(process.execPath,['scripts/preview.mjs',file]);
    const network=[],errors=[];
    page.on('request',req=>{ if(/^https?:/.test(req.url())) network.push(req.url()); });
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(pathToFileURL(file).href);
    await expect(page.getByText('پیش‌نمایش آفلاین · بدون سرور')).toBeVisible();
    await page.getByRole('button',{name:'ارسال فایل نمونه'}).click();
    await expect(page.getByRole('status')).toContainText('وضعیت ثبت نامشخص است');
    await page.reload();
    await expect(page.getByRole('status')).toContainText('ثبت تأیید شد');
    await expect(page.getByTestId('count')).toHaveText('۱');
    expect(network).toEqual([]);
    expect(errors).toEqual([]);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});
