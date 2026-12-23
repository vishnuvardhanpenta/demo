export const tokens=s=>String(s||'').toLowerCase().match(/[a-z][a-z0-9+#.]{1,}/g)||[];
export function scoreJob(j,p){
  const skills=[...new Set(String(p.skills||'').split(/[,;\n]/).map(s=>s.trim().toLowerCase()).filter(Boolean))];
  const hay=[j.title,j.description,...(j.tags||[])].join(' ').toLowerCase();
  const hits=skills.filter(s=>hay.includes(s));
  const role=tokens(p.role).filter(x=>x.length>2&&!['senior','junior','staff','lead'].includes(x));
  const title=tokens(j.title);
  const roleHits=role.filter(x=>title.includes(x));
  const resume=new Set(tokens(p.resume).filter(x=>x.length>4));
  const overlap=title.filter(x=>resume.has(x)).length;
  const has=skills.length||role.length||resume.size;
  const value=has?Math.min(98,Math.round(15+50*(skills.length?hits.length/skills.length:0)+30*(role.length?roleHits.length/role.length:0)+Math.min(15,overlap*7))):null;
  return {value,hits,roleHits:roleHits.length,roleCount:role.length};
}
export function matchesLocation(j,p){
  const l=String(p.location||'').trim().toLowerCase(), loc=String(j.location||'').toLowerCase();
  if(l==='hyderabad')return /\bhyderabad\b/.test(loc);
  return !l||l==='worldwide'||l==='anywhere'||loc.includes(l)||/\b(worldwide|anywhere|global)\b/.test(loc);
}
export function candidates(jobs,p,limit=100,now=Date.now()){
  if(!p.role || !p.location || (!p.skills&&!p.resume))return [];
  return jobs.filter(j=>{
    const age=now-Date.parse(j.date), m=scoreJob(j,p);
    return Number.isFinite(age)&&age>=-86400000&&age<=7*86400000&&matchesLocation(j,p)&&m.value>=55&&(m.roleHits>=Math.ceil(m.roleCount/2)&&m.roleCount>0||m.hits.length>=2);
  }).map(j=>({...j,match:scoreJob(j,p)})).sort((a,b)=>b.match.value-a.match.value||Date.parse(b.date)-Date.parse(a.date)).slice(0,limit);
}
