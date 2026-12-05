// Sentence-grading test built from the game's own challenges. Usage: node grade-test.cjs <model> [...]
const vm=require("vm"),fs=require("fs");
const w={};const c=vm.createContext({window:w});
vm.runInContext(fs.readFileSync("data/sentences.js","utf8"),c);
const CH=w.SENTENCES;
const olj=fs.readFileSync("js/ollama.js","utf8");
const JUDGE_SYSTEM=eval("`"+olj.match(/const JUDGE_SYSTEM = `([\s\S]*?)`;/)[1]+"`");
const JUDGE_SCHEMA=eval("("+olj.match(/const JUDGE_SCHEMA = (\{[\s\S]*?\n  \});/)[1]+")");
// build items: positives (answer key) and negatives (scrambled order, or the wrong challenge's answer)
const items=[];
CH.forEach((ch,i)=>{
  const ref=ch.refs[0];
  items.push({s:ref,target:ch.en,gold:true,kind:"answer key"});
  // scrambled: reverse the characters of the reference (word order broken)
  const scr=[...ref.replace(/[。！？]/g,"")].reverse().join("");
  items.push({s:scr,target:ch.en,gold:false,kind:"scrambled"});
  // wrong meaning: another challenge's answer, judged against this challenge's English
  const other=CH[(i+7)%CH.length].refs[0];
  if(other!==ref) items.push({s:other,target:ch.en,gold:false,kind:"wrong meaning"});
});
const MODELS=process.argv.slice(2);
(async()=>{
 for(const m of MODELS){
  let pass=0,errs=0,ms=[],rows=[],byKind={};
  for(const it of items){
   const t0=Date.now(); let v=null;
   try{
    const r=await fetch("http://localhost:11434/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:m,stream:false,think:false,keep_alive:"30m",format:JUDGE_SCHEMA,messages:[{role:"system",content:JUDGE_SYSTEM},{role:"user",content:`Sentence: ${it.s}\nTarget meaning: "${it.target}"`}],options:{temperature:0,num_predict:300,seed:7}}),signal:AbortSignal.timeout(120000)});
    const j=await r.json(); v=JSON.parse(j.message?.content??"");
   }catch(e){ errs++; }
   ms.push(Date.now()-t0);
   const verdict = v ? (v.grammatical===true && v.matches_prompt===true && Number(v.score)>=3) : false;
   const ok = verdict===it.gold;
   if(ok) pass++;
   byKind[it.kind]=byKind[it.kind]||{n:0,ok:0}; byKind[it.kind].n++; if(ok) byKind[it.kind].ok++;
   rows.push(`${ok?"✓":"✗"} [${it.kind}] ${it.s} | ${it.target} | model says ${v?`gram=${v.grammatical} match=${v.matches_prompt} score=${v.score}`:"ERR"}`);
  }
  ms.sort((a,b)=>a-b);
  console.log(JSON.stringify({model:m,items:items.length,correct:`${pass}/${items.length}`,errors:errs,medianMs:ms[Math.floor(ms.length/2)],byKind},null,1));
  console.log(rows.filter(r=>r.startsWith("✗")).slice(0,12).join("\n"));
 }
})();
