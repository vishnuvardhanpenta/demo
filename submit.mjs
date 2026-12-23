import {findAnswer} from './answers.mjs';
// Only supported public application forms are opened. Unknown required answers
// and consent questions are handed back to the user.
export function supported(job){
  try{
    const u=new URL(job.url);
    return u.protocol==='https:' && (
      ['boards.greenhouse.io','job-boards.greenhouse.io'].includes(u.hostname)&&/\/jobs\/\d+/.test(u.pathname) ||
      ['jobs.lever.co','jobs.eu.lever.co'].includes(u.hostname)&&u.pathname.split('/').filter(Boolean).length>=2
    );
  }catch{return false}
}
const allowedHost=h=>['boards.greenhouse.io','job-boards.greenhouse.io','jobs.lever.co','jobs.eu.lever.co'].includes(h);
export async function submitJob(browser,job,contact,resume,answers=[]){
  if(!supported(job))return {status:'Needs review',reason:'Application form is not supported.'};
  const context=await browser.newContext();
  const page=await context.newPage();
  let clicked=false;
  try{
    await page.goto(job.url,{waitUntil:'domcontentloaded',timeout:25000});
    if(!allowedHost(new URL(page.url()).hostname))return {status:'Needs review',reason:'Application redirects to another site.'};
    const form=page.locator('form').filter({has:page.locator('input[type="email"], input[name="email"], input[name="emailAddress"]')}).filter({has:page.locator('input[type="file"]')}).first();
    await form.waitFor({timeout:10000});
    const fill=async (selector,value)=>{
      if(!value)return;
      const el=form.locator(selector).first();
      if(await el.count() && await el.isVisible())await el.fill(value,{timeout:3500});
    };
    await fill('input[name="first_name"], #first_name',contact.firstName);
    await fill('input[name="last_name"], #last_name',contact.lastName);
    await fill('input[name="name"], input[name="full_name"]',contact.firstName+' '+contact.lastName);
    await fill('input[type="email"], input[name="email"], input[name="emailAddress"]',contact.email);
    await fill('input[type="tel"], input[name="phone"], #phone',contact.phone);
    const file=form.locator('input[type="file"][name*="resume" i], input[type="file"][id*="resume" i]').first();
    if(!await file.count())return {status:'Needs review',reason:'Resume field could not be identified.'};
    await file.setInputFiles({name:resume.name,mimeType:resume.type,buffer:resume.buffer});
    // Fill only exact questions explicitly answered by the user.
    if(answers.length){
      const fields=form.locator('input[type="text"], input[type="number"], input:not([type]), textarea, select');
      const count=Math.min(await fields.count(),150);
      for(let i=0;i<count;i++){
        const field=fields.nth(i);
        if(!await field.isVisible()||!await field.isEnabled())continue;
        const info=await field.evaluate(e=>({
          label:e.getAttribute('aria-label')||[...(e.labels||[])].map(l=>l.textContent).join(' ')||
            (e.getAttribute('aria-labelledby')||'').split(/\s+/).map(id=>document.getElementById(id)?.textContent||'').join(' '),
          value:e.value,tag:e.tagName,readonly:e.readOnly
        }));
        if(info.value||info.readonly)continue;
        const answer=findAnswer(info.label,answers);
        if(!answer)continue;
        if(info.tag==='SELECT'){
          const options=await field.evaluate(e=>[...e.options].map(o=>({label:o.textContent.trim(),value:o.value})));
          const option=options.find(o=>o.label.toLowerCase()===answer.toLowerCase());
          if(option)await field.selectOption(option.value,{timeout:3500});
        }else await field.fill(answer,{timeout:3500});
      }
    }
    const missing=await form.evaluate(f=>{
      const controls=[...f.querySelectorAll('input,select,textarea')];
      return controls.filter(e=>{
        if(e.disabled||e.type==='hidden')return false;
        const required=e.required||e.getAttribute('aria-required')==='true'||
          !!e.closest('.required, .field-required');
        if(!required)return false;
        if(e.type==='radio')return ![...f.querySelectorAll('input[type="radio"]')].some(r=>r.name===e.name&&r.checked);
        if(e.type==='checkbox')return !e.checked;
        if(e.type==='file')return !e.files?.length;
        return !String(e.value||'').trim();
      }).map(e=>e.name||e.id||e.type);
    });
    if(!await form.evaluate(f=>f.checkValidity()))return {status:'Needs review',reason:'The form has incomplete or invalid required fields.'};
    if(missing.length)return {status:'Needs review',reason:'Additional required answers or consent are needed.'};
    const submit=form.locator('#submit_app, button[type="submit"], input[type="submit"], .postings-btn-submit').first();
    if(!await submit.count()||!await submit.isVisible())return {status:'Needs review',reason:'Submit button was not found.'};
    const before=await page.locator('body').innerText().catch(()=>'');
    clicked=true;
    await submit.click({timeout:8000});
    await page.waitForTimeout(3500);
    const after=await page.locator('body').innerText().catch(()=>'');
    const confirmation=/thank you for (?:applying|your application)|application (?:has been |was |successfully )?(?:submitted|received)|your application (?:is|was) (?:complete|received)/i;
    if(confirmation.test(after)&&!confirmation.test(before))return {status:'Applied',reason:'Application confirmation detected.'};
    return {status:'Needs review',reason:'Submission was attempted. Verify with the employer before applying again.'};
  }catch{
    return {status:'Needs review',reason:clicked?'Submission outcome is uncertain. Verify with the employer.':'Form could not be completed automatically.'};
  }finally{await context.close()}
}
