import {createServer} from 'node:http';
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join,extname} from 'node:path';
import {candidates} from './matching.mjs';
import {canAnswer} from './answers.mjs';
import {supported,submitJob} from './submit.mjs';

const root=fileURLToPath(new URL('.',import.meta.url)), dataDir=join(root,'.careerpilot'), ledgerPath=join(dataDir,'ledger.json');
const port=Number(process.env.PORT||8000);
const allowed=new Set(['index.html','style.css','app.js','matching.mjs','answers.mjs']);
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8'};
let ledger=[];try{ledger=JSON.parse(await readFile(ledgerPath,'utf8'))}catch{}
let session=null,running=false,enabled=false,message='Agent is stopped.',lastRun='';
const day=()=>new Date().toISOString().slice(0,10);
async function saveLedger(){await mkdir(dataDir,{recursive:true});await writeFile(ledgerPath+'.tmp',JSON.stringify(ledger));await rename(ledgerPath+'.tmp',ledgerPath)}
async function getJobs(){
  const r=await fetch('https://vishnuvardhanpenta.github.io/demo/jobs.json?ts='+Date.now(),{signal:AbortSignal.timeout(25000)});
  if(!r.ok)throw Error('Published job feed is unavailable.');
  const d=await r.json();if(!Array.isArray(d.jobs))throw Error('Invalid job feed.');return d;
}
async function run(){
  if(running||!enabled||!session)return;
  running=true;message='Loading recent jobs…';let browser;
  try{
    const feed=await getJobs(), today=day();
    const used=ledger.filter(r=>r.day===today).length;
    const remaining=Math.max(0,session.target-used);
    if(!remaining){message='Daily queue limit reached.';return}
    const previous=new Set(ledger.map(r=>r.id));
    let list=candidates(feed.jobs,session.profile,feed.jobs.length).filter(j=>!previous.has(j.id));
    if(!list.length){message='No new matching jobs in the last 7 days.';return}
    // Prefer supported employer forms, keeping unsupported jobs for manual review.
    list.sort((a,b)=>Number(supported(b))-Number(supported(a)));
    list=list.slice(0,remaining);
    if(list.some(supported)){
      const {chromium}=await import('playwright');
      browser=await chromium.launch({headless:true});
    }
    for(const job of list){
      if(!enabled)break;
      message='Processing '+job.title+' at '+job.company;
      const record={...job,status:'Needs review',reason:'Attempt started; verify outcome before retrying.',day:today,updatedAt:new Date().toISOString()};
      delete record.match;
      ledger.push(record);await saveLedger();
      let result=supported(job)?await submitJob(browser,job,session.contact,session.resume,session.answers):{status:'Needs review',reason:'Open the employer application in a separate tab.'};
      Object.assign(record,result,{updatedAt:new Date().toISOString()});await saveLedger();
      await new Promise(r=>setTimeout(r,1500));
    }
    message=enabled?'Daily queue processed. Review remaining applications in the dashboard.':'Agent paused.';
  }catch(e){message='Agent stopped for this run. Check the local setup and feed availability.';console.error(e.message)}
  finally{if(browser)await browser.close();running=false;lastRun=new Date().toISOString()}
}
function status(){return {enabled,running,message,lastRun,ledger:ledger.map(({description,tags,...r})=>r)}}
function reply(res,code,obj){res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
async function body(req){
  let chunks=[],size=0;
  for await(const c of req){size+=c.length;if(size>8*1024*1024)throw Error('Request too large');chunks.push(c)}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://127.0.0.1:'+port);
    if(url.pathname.startsWith('/api/')){
      const origin=req.headers.origin;
      if(origin && !['http://localhost:'+port,'http://127.0.0.1:'+port].includes(origin))return reply(res,403,{error:'Local access only'});
      if(req.method==='GET'&&url.pathname==='/api/status')return reply(res,200,status());
      if(req.method==='POST'&&url.pathname==='/api/stop'){enabled=false;return reply(res,200,status())}
      if(req.method==='POST'&&url.pathname==='/api/start'){
        if(running)return reply(res,409,{error:'An application run is already in progress.'});
        const d=await body(req), c=d.contact||{},p=d.profile||{}, f=d.resume||{};
        if(d.consent!==true||![50,100].includes(d.target)||!c.firstName?.trim()||!c.lastName?.trim()||!/^\S+@\S+\.\S+$/.test(c.email||'')||
          !p.role?.trim()||!p.location?.trim()||p.location.trim().toLowerCase()!=='hyderabad'||(!p.skills?.trim()&&!p.resume?.trim())||
          !/\.(pdf|docx)$/i.test(f.name||'')||!f.base64)return reply(res,400,{error:'Complete the profile, contact details, resume and consent first. Select Hyderabad.'});
        const buffer=Buffer.from(f.base64,'base64');
        if(!buffer.length||buffer.length>5*1024*1024)return reply(res,400,{error:'Resume must be a PDF or DOCX under 5 MB.'});
        const answers=Array.isArray(d.answers)?d.answers.filter(a=>a&&canAnswer(a.question)&&typeof a.answer==='string').slice(0,50).map(a=>({question:String(a.question).slice(0,500),answer:a.answer.slice(0,2000)})):[];
        session={profile:p,contact:c,target:d.target,answers,resume:{name:f.name.replace(/[^a-zA-Z0-9._-]/g,'_'),type:/\.pdf$/i.test(f.name)?'application/pdf':'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer}};
        enabled=true;reply(res,200,{ok:true});void run();return;
      }
      return reply(res,404,{error:'Not found'});
    }
    if(req.method!=='GET')return reply(res,405,{error:'Method not allowed'});
    let name=url.pathname==='/'?'index.html':url.pathname.slice(1);
    if(name==='jobs.json'){
      const feed=await getJobs();return reply(res,200,feed);
    }
    if(!allowed.has(name))return reply(res,404,{error:'Not found'});
    const content=await readFile(join(root,name));
    res.writeHead(200,{'Content-Type':mime[extname(name)]||'text/plain'});res.end(content);
  }catch(e){reply(res,400,{error:e.message||'Request failed'})}
}).listen(port,'127.0.0.1',()=>console.log('CareerPilot local agent: http://localhost:'+port));
setInterval(()=>{if(enabled&&!running&&Date.now()-Date.parse(lastRun||0)>=6*3600000)void run()},60*60*1000).unref();
