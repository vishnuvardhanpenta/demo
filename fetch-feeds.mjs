import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const asDate = v => {
  if (!v) return null;
  const n=typeof v==='number' ? (v<1e12?v*1000:v) : Date.parse(v);
  return Number.isFinite(n) && n>0 && n<Date.now()+86400000 ? new Date(n).toISOString() : null;
};
const decode = s => String(s||'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&amp;/g,'&').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
const make=(id,title,company,location,date,url,description,tags,source,dateKind='posted')=>({
  id,title:decode(title),company:decode(company||'Company'),location:decode(location||'Unspecified'),
  date:asDate(date),dateKind,url,description:decode(description).slice(0,6000),
  tags:(Array.isArray(tags)?tags:[]).filter(x=>typeof x==='string').slice(0,20),source
});
export const adapters={
  remotive:d=>(d.jobs||[]).map(j=>make('remotive-'+j.id,j.title,j.company_name,j.candidate_required_location||'Worldwide',j.publication_date,j.url,j.description,j.tags,'Remotive')),
  arbeitnow:d=>(d.data||[]).map(j=>make('arbeitnow-'+j.slug,j.title,j.company_name,j.location||(j.remote?'Worldwide':'Unspecified'),j.created_at,j.url,j.description,j.tags,'Arbeitnow')),
  himalayas:d=>(d.jobs||[]).map(j=>make('himalayas-'+(j.guid||j.applicationLink),j.title,j.companyName,j.locationRestrictions?.join(', ')||'Worldwide',j.pubDate,j.applicationLink,j.description,j.categories,'Himalayas')),
  greenhouse:(d,b)=>(d.jobs||[]).map(j=>make('gh-'+b+'-'+j.id,j.title,b,j.location?.name,j.updated_at,j.absolute_url,j.content,[],'Greenhouse','updated')),
  lever:(d,b)=>(Array.isArray(d)?d:[]).map(j=>make('lever-'+b+'-'+j.id,j.text,b,j.categories?.location,j.createdAt,j.applyUrl||j.hostedUrl,[j.descriptionPlain||j.description,...(j.lists||[]).map(x=>x.content)].join(' '),[j.categories?.team,j.categories?.department].filter(Boolean),'Lever')),
  ashby:(d,b)=>(d.jobs||[]).map(j=>make('ashby-'+b+'-'+j.id,j.title,b,[j.location,...(j.secondaryLocations||[]).map(x=>x.location)].filter(Boolean).join(', ')||(j.isRemote?'Worldwide':'Unspecified'),j.publishedAt,j.applyUrl||j.jobUrl,j.descriptionPlain||j.descriptionHtml,[j.department,j.team].filter(Boolean),'Ashby'))
};
export function buildTasks(boards){
  const tasks=[
    ['Remotive','https://remotive.com/api/remote-jobs',adapters.remotive],
    ['Arbeitnow','https://www.arbeitnow.com/api/job-board-api',adapters.arbeitnow],
    ['Himalayas','https://himalayas.app/jobs/api?limit=20',adapters.himalayas]
  ];
  for(const b of boards.greenhouse||[])tasks.push(['Greenhouse '+b,'https://boards-api.greenhouse.io/v1/boards/'+encodeURIComponent(b)+'/jobs?content=true',d=>adapters.greenhouse(d,b)]);
  for(const b of boards.lever||[])tasks.push(['Lever '+b,'https://api.lever.co/v0/postings/'+encodeURIComponent(b)+'?mode=json',d=>adapters.lever(d,b)]);
  for(const b of boards.ashby||[])tasks.push(['Ashby '+b,'https://api.ashbyhq.com/posting-api/job-board/'+encodeURIComponent(b),d=>adapters.ashby(d,b)]);
  return tasks;
}
export async function collect(boards,fetcher=fetch){
  let tasks=buildTasks(boards), cursor=0, results=[], health=[];
  async function worker(){
    while(cursor<tasks.length){
      const [name,url,parse]=tasks[cursor++];
      try{
        const r=await fetcher(url,{signal:AbortSignal.timeout(22000),headers:{Accept:'application/json'}});
        if(!r.ok)throw Error('HTTP '+r.status);
        const rows=parse(await r.json());results.push(...rows);health.push({name,count:rows.length,ok:true});
      }catch(e){health.push({name,ok:false,error:String(e.message).slice(0,100)})}
    }
  }
  await Promise.all(Array.from({length:6},worker));
  const seen=new Set(), cutoff=Date.now()-14*86400000;
  results.sort((a,b)=>Number(['Greenhouse','Lever','Ashby'].includes(b.source))-Number(['Greenhouse','Lever','Ashby'].includes(a.source))||Date.parse(b.date)-Date.parse(a.date));
  const jobs=results.filter(j=>{
    if(!j.id||!j.title||!j.date||Date.parse(j.date)<cutoff)return false;
    try{if(!['https:','http:'].includes(new URL(j.url).protocol))return false}catch{return false}
    const key=j.company.toLowerCase()+'|'+j.title.toLowerCase()+'|'+j.location.toLowerCase();
    if(seen.has(key))return false;seen.add(key);return true;
  }).sort((a,b)=>Number(/\bhyderabad\b/i.test(b.location))-Number(/\bhyderabad\b/i.test(a.location))||Date.parse(b.date)-Date.parse(a.date)).slice(0,6000);
  return {updatedAt:new Date().toISOString(),health,jobs};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const boards=JSON.parse(await readFile(new URL('./boards.json',import.meta.url),'utf8'));
  const data=await collect(boards);
  if(!data.jobs.length)throw Error('No fresh jobs retrieved');
  await writeFile('jobs.json',JSON.stringify(data));
  console.log('Published',data.jobs.length,'jobs from',data.health.filter(h=>h.ok).length,'of',data.health.length,'feeds');
  console.log('Hyderabad listings:',data.jobs.filter(j=>/\bhyderabad\b/i.test(j.location)).length);
}
