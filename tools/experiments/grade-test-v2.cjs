// Grading test v2: same items and scoring as grade-test.cjs; only the system prompt gets a clearer matching rule.
const vm=require("vm"),fs=require("fs");
const w={};const c=vm.createContext({window:w});
vm.runInContext(fs.readFileSync("data/sentences.js","utf8"),c);
const CH=w.SENTENCES;
const olj=fs.readFileSync("js/ollama.js","utf8");
const JUDGE_SYSTEM=eval("`"+olj.match(/const JUDGE_SYSTEM = `([\s\S]*?)`;/)[1]+"`");
const JUDGE_SCHEMA={type:"object",properties:{grammatical:{type:"boolean"},score:{type:"integer",minimum:1,maximum:5},translation:{type:"string"},correction:{type:"string"},matches_prompt:{type:"boolean"},feedback:{type:"string"}},required:["grammatical","score","translation","correction","matches_prompt","feedback"]};
const RULE="Matching rule: matches_prompt is TRUE when the sentence expresses the same meaning as the target, even if the wording differs (a synonym or another correct sentence). Set matches_prompt FALSE only when the meaning is different. A correct, natural sentence with the right meaning gets score 4 or 5.";
const SYS=JUDGE_SYSTEM+"\n"+RULE;
const items=[];
CH.forEach((ch,i)=>{
  const ref=ch.refs[0];
  items.push({s:ref,target:ch.en,gold:true,kind:"answer key"});
  items.push({s:[...ref.replace(/[。！？]/g,"")].reverse().join(""),target:ch.en,gold:false,kind:"scrambled"});
  const other=CH[(i+7)%CH.length].refs[0];
  if(other!==ref) items.push({s:other,target:ch.en,gold:false,kind:"wrong meaning"});
});
(async()=>{
 for(const m of process.argv.slice(2)){
  let pass=0,errs=0,ms=[],byKind={};
  for(const it of items){
   const t0=Date.now(); let v=null;
   try{
    const r=await fetch("http://localhost:11434/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:m,stream:false,think:false,keep_alive:"30m",format:JUDGE_SCHEMA,messages:[{role:"system",content:SYS},{role:"user",content:`Sentence: ${it.s}\nTarget meaning: "${it.target}"`}],options:{temperature:0,num_predict:300,seed:7}}),signal:AbortSignal.timeout(120000)});
    const j=await r.json(); v=JSON.parse(j.message?.content??"");
   }catch(e){ errs++; }
   ms.push(Date.now()-t0);
   const verdict=v?(v.grammatical===true&&v.matches_prompt===true&&Number(v.score)>=3):false;
   const ok=verdict===it.gold; if(ok) pass++;
   byKind[it.kind]=byKind[it.kind]||{n:0,ok:0}; byKind[it.kind].n++; if(ok) byKind[it.kind].ok++;
  }
  ms.sort((a,b)=>a-b);
  console.log(JSON.stringify({model:m,items:items.length,correct:`${pass}/${items.length}`,errors:errs,medianMs:ms[Math.floor(ms.length/2)],byKind},null,1));
 }
})();
