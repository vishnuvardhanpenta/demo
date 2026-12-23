import test from 'node:test';
import assert from 'node:assert/strict';
import {scoreJob,matchesLocation,candidates} from '../matching.mjs';
import {adapters,buildTasks,collect} from '../fetch-feeds.mjs';
import {supported} from '../submit.mjs';
const profile={role:'Data Analyst',skills:'SQL, Python',location:'London',resume:'Data analyst SQL Python'};
const job={id:'1',title:'Data Analyst',company:'Example',description:'SQL Python analytics',location:'London',date:new Date().toISOString(),url:'https://boards.greenhouse.io/example/jobs/123',tags:[]};
test('matching uses role, skills, geography and age',()=>{
  assert.ok(scoreJob(job,profile).value>=55);
  assert.ok(matchesLocation(job,profile));
  assert.equal(candidates([job,{...job,id:'old',date:'2020-01-01'},{...job,id:'other',location:'New York'}],profile).length,1);
});
test('global and restricted locations are distinguished',()=>{
  assert.ok(matchesLocation({...job,location:'Worldwide'},profile));
  assert.equal(matchesLocation({...job,location:'Remote - US only'},profile),false);
});
test('application requires a configured profile',()=>assert.equal(candidates([job],{}).length,0));
test('supported forms are limited to known employer hosts',()=>{
  assert.ok(supported(job));
  assert.ok(supported({...job,url:'https://jobs.lever.co/example/abc/apply'}));
  assert.equal(supported({...job,url:'https://example.com/jobs/123'}),false);
  assert.equal(supported({...job,url:'https://boards.greenhouse.io.example.com/jobs/123'}),false);
});
test('adapters preserve dates and attribution',()=>{
  const a=adapters.greenhouse({jobs:[{id:2,title:'Analyst',updated_at:'2026-01-01',location:{name:'London'},absolute_url:job.url,content:'&lt;p&gt;SQL&lt;/p&gt;'}]},'example')[0];
  assert.equal(a.dateKind,'updated');assert.equal(a.source,'Greenhouse');assert.equal(a.description,'SQL');
  assert.equal(buildTasks({greenhouse:['example'],lever:[],ashby:[]}).length,4);
});
test('collector handles failed feeds and removes duplicates',async()=>{
  const d=await collect({greenhouse:[],lever:[],ashby:[]},async url=>{
    if(url.includes('remotive'))return {ok:true,json:async()=>({jobs:[{id:1,title:'Analyst',company_name:'Example',candidate_required_location:'London',publication_date:job.date,url:job.url},{id:2,title:'Analyst',company_name:'Example',candidate_required_location:'London',publication_date:job.date,url:job.url}]})};
    throw Error('offline');
  });
  assert.equal(d.jobs.length,1);assert.equal(d.health.filter(h=>h.ok).length,1);
});
