// Larger fusion test: 45 pairs with fixed accepted answers. Usage: node model-test2.cjs <model> [...]
const vm=require("vm"),fs=require("fs");
const w={};const c=vm.createContext({window:w});vm.runInContext(fs.readFileSync("data/lexicon.js","utf8"),c);
const lex=new Set(); for(const l of w.LEXICON_RAW.split("\n")){const t=l.split("\t")[0]; if(t) lex.add(t);}
const SCHEMA={type:"object",properties:{result:{type:"string"},link_type:{type:"string",enum:["FORM","WORD","MEANING","SOUND"]},explanation:{type:"string"}},required:["result","link_type","explanation"]};
const SYSTEM=`You are the spirit of a Chinese character forge in a word-crafting game. The player combines two Chinese items. Reply with ONE real, common Simplified Chinese character or word (1-4 hanzi) that is the most satisfying, logical result of combining them, like a crafting game: 水+冷=冰, 云+水=雨, 日+月=明, 火+山=火山.
Link types: FORM (components of a real character), WORD (they form a real compound word), MEANING (the ideas combine into a related concept), SOUND (pun/homophone).
Rules:
- The result MUST be a real word found in a standard Chinese dictionary. Never invent words.
- Do NOT just glue A and B together unless that exact compound is a common word.
- explanation: one short English sentence (max 20 words).
Reply with the JSON object only. Do not explain or reason step by step.`;
const P=[["水","冷",["冰"]],["日","月",["明"]],["火","山",["火山"]],["大","家",["大家"]],["人","口",["人口"]],["山","水",["山水"]],["女","子",["女子","好"]],["心","土",["中心"]],["木","木",["林"]],["电","脑",["电脑"]],["上","下",["上下"]],["天","气",["天气"]],["手","机",["手机"]],["学","生",["学生"]],["老","师",["老师"]],["中","国",["中国"]],["朋","友",["朋友"]],["作","业",["作业"]],["高","兴",["高兴"]],["东","西",["东西"]],["出","门",["出门"]],["不","太",["不太"]],["水","果",["水果"]],["花","园",["花园"]],["雨","伞",["雨伞"]],["火","车",["火车"]],["汽","车",["汽车"]],["飞","机",["飞机"]],["茶","杯",["茶杯"]],["书","包",["书包"]],["白","天",["白天"]],["春","天",["春天"]],["早","上",["早上"]],["晚","上",["晚上"]],["今","天",["今天"]],["明","天",["明天"]],["生","日",["生日"]],["冬","天",["冬天"]],["月","亮",["月亮"]],["太","阳",["太阳"]],["眼","睛",["眼睛"]],["鸡","蛋",["鸡蛋"]],["牛","奶",["牛奶"]],["面","包",["面包"]],["西","瓜",["西瓜"]]];
const med=a=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(s.length/2)]};
(async()=>{
 for(const m of process.argv.slice(2)){
  let valid=0,dict=0,hit=0,ms=[],evalTok=0,evalNs=0,promptTok=0,promptNs=0,rows=[];
  for(const [a,b,acc] of P){
   const t0=Date.now(); let res=null, j=null;
   try{
    const r=await fetch("http://localhost:11434/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:m,stream:false,think:false,keep_alive:"30m",format:SCHEMA,messages:[{role:"system",content:SYSTEM},{role:"user",content:`A: ${a}\nB: ${b}`}],options:{temperature:0,num_predict:300,seed:7,num_gpu:0}}),signal:AbortSignal.timeout(120000)});
    j=await r.json(); res=JSON.parse(j.message?.content??"");
    if(typeof res.result==="string") valid++;
    if(j.eval_count){evalTok+=j.eval_count;evalNs+=j.eval_duration;} if(j.prompt_eval_count){promptTok+=j.prompt_eval_count;promptNs+=j.prompt_eval_duration;}
   }catch(e){ res=null; }
   const dt=Date.now()-t0; ms.push(dt);
   const r=res&&res.result;
   if(r && lex.has(r)) dict++;
   const ok = r && acc.includes(r); if(ok) hit++;
   rows.push(`${a}+${b} -> ${r ?? "ERR"} ${ok?"✓":"✗"} (want ${acc.join("/")}) ${dt}ms`);
  }
  const out={model:m, valid:`${valid}/${P.length}`, dictionary:`${dict}/${P.length}`, correct:`${hit}/${P.length}`, medianMs:med(ms), decodeTokPerSec: evalNs? +(evalTok/(evalNs/1e9)).toFixed(1):null, promptTokPerSec: promptNs? +(promptTok/(promptNs/1e9)).toFixed(1):null, rows};
  console.log(JSON.stringify(out,null,1));
 }
})();
