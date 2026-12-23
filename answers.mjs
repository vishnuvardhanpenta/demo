export function normalizeQuestion(s){
  return String(s||'').toLowerCase().replace(/\(required\)|\*/g,'').replace(/\s+/g,' ').trim().replace(/[?:.]+$/,'').trim();
}
export function canAnswer(s){
  const q=normalizeQuestion(s);
  return !!q&&!/\b(consent|agree|agreement|certify|certification|attest|acknowledge|signature|sign here|terms|privacy|gender|race|racial|ethnicity|ethnic|disability|disabled|veteran|religion|sexual|pregnan\w*|date of birth|birth date|age|caste|medical|health|demographic|pronouns)\b/i.test(q);
}
export function parseAnswers(text){
  const answers=[];
  for(const line of String(text||'').split(/\n/)){
    if(!line.trim())continue;
    const i=line.indexOf('='), question=line.slice(0,i).trim(), answer=line.slice(i+1).trim();
    if(i<1||!answer||!canAnswer(question))throw Error('Use an exact question = answer. Consent, attestations and demographic questions require manual review.');
    if(answers.some(a=>normalizeQuestion(a.question)===normalizeQuestion(question)))throw Error('Remove duplicate questions.');
    answers.push({question:question.slice(0,500),answer:answer.slice(0,2000)});
  }
  return answers.slice(0,50);
}
export function findAnswer(question,answers=[]){
  if(!canAnswer(question))return '';
  return answers.find(a=>canAnswer(a.question)&&normalizeQuestion(a.question)===normalizeQuestion(question))?.answer||'';
}
