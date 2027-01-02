// SPDX-License-Identifier: MIT
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
async function check(){
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
  try{
    for(const width of [390,1280]){
      const page=await browser.newPage({offline:true,viewport:{width,height:850}});
      const errors=[];
      page.on('pageerror',err=>errors.push(err.name));
      page.setDefaultTimeout(7500);
      await page.goto(pathToFileURL(resolve('index.html')).href);
      await page.click('#draft');
      await page.click('#compare');
      await page.locator('#price').waitFor();
      await page.goto(pathToFileURL(resolve('lab/index.html')).href);
      await page.click('[data-action=CLARIFY]');
      await page.locator('#result').waitFor();
      await page.locator('#email mark').first().waitFor();
      await page.click('#next');
      await page.waitForFunction(()=>document.querySelector('#qid')?.textContent.includes('B02'));
      assert.deepEqual(errors,[]);
      console.log('Trade demo and email review passed at '+width+'px.');
      await page.close();
    }
  }finally{await browser.close();}
}
check().catch(e=>{console.error(e);process.exitCode=1;});
