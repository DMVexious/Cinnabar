// 句坊 Sentence Loom data (hand-written).
// GLUE: grammar words that are always free on the loom. Content words must be forged first.
window.GLUE = ["我", "你", "他", "她", "我们", "你们", "他们", "这", "那", "是", "有", "在", "的", "了", "吗", "呢", "吧",
  "很", "不", "没", "也", "都", "和", "个", "一", "太", "要", "想", "会", "去", "来", "，", "？", "！"];

// Challenges: an English meaning, accepted answers (punctuation ignored), and the forged words they need.
// Offline, an answer must match a reference exactly; with Ollama running the AI can accept other correct phrasings.
window.SENTENCES = [
  { en: "Hello!", refs: ["你好"], need: ["好"] },
  { en: "I love you.", refs: ["我爱你"], need: ["爱"] },
  { en: "Be careful!", refs: ["小心", "你要小心"], need: ["小心"] },
  { en: "Please sit.", refs: ["请坐", "你请坐"], need: ["请", "坐"] },
  { en: "Good morning.", refs: ["早上好", "你早上好"], need: ["早上", "好"] },
  { en: "He is a good person.", refs: ["他是好人", "他是一个好人", "他是个好人"], need: ["好人"] },
  { en: "I believe you.", refs: ["我相信你"], need: ["相信"] },
  { en: "I know her.", refs: ["我认识她"], need: ["认识"] },
  { en: "He is my son.", refs: ["他是我儿子", "他是我的儿子"], need: ["儿子"] },
  { en: "She is my younger sister.", refs: ["她是我妹妹", "她是我的妹妹"], need: ["妹妹"] },
  { en: "It's raining.", refs: ["下雨了", "在下雨", "天下雨了"], need: ["下雨"] },
  { en: "The weather is very good.", refs: ["天气很好", "天气太好了"], need: ["天气", "好"] },
  { en: "He is angry.", refs: ["他生气了", "他很生气"], need: ["生气"] },
  { en: "I'm worried about you.", refs: ["我担心你", "我很担心你"], need: ["担心"] },
  { en: "I care about you.", refs: ["我关心你", "我很关心你"], need: ["关心"] },
  { en: "Class is over.", refs: ["下课了"], need: ["下课"] },
  { en: "I'm going to class.", refs: ["我去上课", "我要去上课", "我要上课"], need: ["上课"] },
  { en: "Tomorrow is my birthday.", refs: ["明天是我的生日", "明天是我生日"], need: ["明天", "生日"] },
  { en: "The stars are beautiful.", refs: ["星星很好看", "星星太好看了"], need: ["星星", "好看"] },
  { en: "It sounds very nice.", refs: ["很好听", "这很好听", "太好听了"], need: ["好听"] },
  { en: "I want fruit juice.", refs: ["我要果汁", "我想要果汁"], need: ["果汁"] },
  { en: "My phone is in my hand.", refs: ["我的手机在我手里", "手机在我手里", "我的手机在手里"], need: ["手机", "手里"] },
  { en: "This is my textbook.", refs: ["这是我的课本", "这是我课本"], need: ["课本"] },
  { en: "There is a forest on the mountain.", refs: ["山上有森林", "山上有一个森林", "山上有一片森林"], need: ["山", "上", "森林"] },
  { en: "Tomorrow will be a sunny day.", refs: ["明天是晴天", "明天会是晴天"], need: ["明天", "晴天"] },
  { en: "I will take the subway.", refs: ["我坐地铁", "我要坐地铁", "我会坐地铁", "我去坐地铁"], need: ["坐", "地铁"] },
  { en: "My hobby is reading novels.", refs: ["我的爱好是看小说"], need: ["爱好", "看", "小说"] },
];
