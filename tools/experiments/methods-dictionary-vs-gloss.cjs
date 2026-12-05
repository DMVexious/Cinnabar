const vm=require("vm"),fs=require("fs");
const w={};const c=vm.createContext({window:w});
for(const f of ["lexicon.js","recipes.js","recipes-extra.js"]) vm.runInContext(fs.readFileSync("data/"+f,"utf8"),c);
const lex=new Map(); for(const l of w.LEXICON_RAW.split("\n")){const [t,p,g]=l.split("\t"); if(t) lex.set(t,g||"");}
const H=w.HSK_LEVEL,F=w.FREQ_RANK, R=w.RECIPES;
const src=fs.readFileSync(process.env.TEMP+"/model-test2.cjs","utf8");
const P=eval(src.match(/const P=(\[.*?\]\]);/s)[1]);
const common=t=>H[t]||(F[t]!==undefined&&F[t]<30000);
const cands=(a,b)=>[...lex.keys()].filter(t=>{const n=[...t].length;return n>=2&&n<=4&&(t.includes(a)||t.includes(b))&&common(t)});
const gl=g=>new Set((g||"").toLowerCase().replace(/\(.*?\)/g," ").split(/[^a-z]+/).filter(x=>x.length>2&&!["the","and","for","with","from","that","this","one","used","see","also","variant","surname","cl","bound","form","tree","wood"].includes(x)));
// Method 1: dictionary-compound rule (the game's recipes, incl. recipes-extra)
let m1=0; for(const [a,b,acc] of P){const k=[a,b].sort().join("|"); const r=(R[k]||[]).map(x=>x[0]); if(acc.some(x=>r.includes(x))) m1++;}
// Method 2: gloss-overlap ranker over common candidates containing A or B
let m2=0; const m2rows=[];
for(const [a,b,acc] of P){
  const ga=gl(lex.get(a)), gb=gl(lex.get(b));
  const cs=cands(a,b);
  let best=null,bs=-1;
  for(const x of cs){ if(x===a||x===b) continue; const gx=gl(lex.get(x)); let s=0; for(const t of gx) if(ga.has(t)||gb.has(t)) s+=1; s+= (x.includes(a)&&x.includes(b))?0.5:0; if(s>bs){bs=s;best=x;} }
  if(acc.includes(best)) m2++; m2rows.push(`${a}+${b}->${best}`);
}
console.log(`M1 dictionary-compound rules: ${m1}/45  (caveat: circular, most answers are dictionary compounds)`);
console.log(`M2 gloss-overlap ranker top-1: ${m2}/45`);
console.log("M2 picks:", m2rows.join("  "));
