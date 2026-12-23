import {writeFile} from 'node:fs/promises';
const sources=[
 ['Remotive','https://remotive.com/api/remote-jobs',d=>(d.jobs||[]).map(j=>({id:'remotive-'+j.id,title:j.title,company:j.company_name,location:j.candidate_required_location||'Worldwide',date:j.publication_date,url:j.url,description:j.description,tags:j.tags||[]}))],
 ['Arbeitnow','https://www.arbeitnow.com/api/job-board-api',d=>(d.data||[]).map(j=>({id:'arbeitnow-'+j.slug,title:j.title,company:j.company_name,location:j.location||(j.remote?'Worldwide':'Unspecified'),date:typeof j.created_at==='number'?new Date(j.created_at*1000).toISOString():j.created_at,url:j.url,description:j.description,tags:j.tags||[]}))]
];
const results=await Promise.allSettled(sources.map(async ([source,url,parse])=>{let r=await fetch(url,{signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error(source+': '+r.status);return parse(await r.json()).map(j=>({...j,source}))}));
const good=results.filter(r=>r.status==='fulfilled');
if(!good.length)throw Error('All feeds failed');
await writeFile('jobs.json',JSON.stringify({updatedAt:new Date().toISOString(),jobs:good.flatMap(r=>r.value)}));
