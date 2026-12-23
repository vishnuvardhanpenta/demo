import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {scoreJob,matchesLocation,candidates} from '../matching.mjs';
import {parseAnswers} from '../answers.mjs';
test('navigation renders setup and portal searches',async()=>{
  const code=(await readFile(new URL('../app.js',import.meta.url),'utf8')).replace(/^import .*?;\n/gm,'');
  const elements={'#app':{innerHTML:''},'#modal-root':{innerHTML:'',querySelector:()=>null},'#toast':{style:{}}};
  const listeners={};
  const ctx={scoreJob,matchesLocation,candidates,parseAnswers,URL,URLSearchParams,structuredClone,Date,Set,Map,console,
    localStorage:{getItem:()=>null,setItem:()=>{}},location:{hostname:'example.com'},
    document:{querySelector:k=>elements[k],addEventListener:(n,f)=>listeners[n]=f,createElement:()=>({textContent:''})},
    window:{scrollTo:()=>{}},fetch:async()=>({ok:true,json:async()=>({jobs:[{id:'1',title:'Data Analyst',company:'Example',location:'Worldwide',date:new Date().toISOString(),url:'https://example.com/job',description:'SQL',tags:[],source:'Example'}],updatedAt:new Date().toISOString()})}),
    AbortSignal,setTimeout,clearTimeout,setInterval:()=>{},crypto:{randomUUID:()=> 'test'}};
  vm.runInNewContext(code,ctx);
  await new Promise(r=>setTimeout(r,0));
  for(const page of ['Dashboard','My profile','Discover jobs','Applications','Application agent','Job portals','Getting started']){
    await listeners.click({target:{closest:()=>({dataset:{page}})}});
    assert.ok(elements['#app'].innerHTML.includes(page),page+' should render');
  }
  await listeners.click({target:{closest:()=>({dataset:{page:'Job portals'}})}});
  assert.match(elements['#app'].innerHTML,/Naukri/);
  assert.match(elements['#app'].innerHTML,/LinkedIn/);
  assert.match(elements['#app'].innerHTML,/Indeed/);
  await listeners.click({target:{closest:()=>({dataset:{action:'import-job'}})}});
  assert.match(elements['#modal-root'].innerHTML,/Job listing URL/);
});
