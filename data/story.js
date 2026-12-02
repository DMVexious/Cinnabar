// 故事 Story: a prologue with the guide, then six chapters that follow HSK 1 → 6.
// Each chapter hands out new root components (字根), chosen by tools/plan_chapters (set cover over
// Make Me a Hanzi decompositions) so that most words of that HSK level become forgeable.
// Words that still can't be forged come from Teacher Wang's HSK lessons or the Buddha.
window.CHAPTERS = [
 {
  "n": 1,
  "zh": "第一章",
  "title": "First words",
  "hsk": 1,
  "goal": 20,
  "incense": 2,
  "roots": "力囗刀门家学七兀不又丁夕那乂亠寸有艮己电方白至牛戈老年友马夂足包冰廾病草去亥娄井",
  "intro": [
   [
    "村子醒了。我们从第一章开始。",
    "The village is waking up. Let's begin Chapter One."
   ],
   [
    "我给你一些新的字根。去合炉里试一试！",
    "I'm giving you some new roots (字根). Go try them in the 合 Forge!"
   ],
   [
    "目标：认识二十个新的HSK一级的词。",
    "Goal: learn 20 new HSK 1 words (forge them, or get them from lessons and wishes)."
   ]
  ],
  "outro": [
   "你会说很多话了！",
   "You can say so many things now!"
  ]
 },
 {
  "n": 2,
  "zh": "第二章",
  "title": "The river and the forest",
  "hsk": 2,
  "goal": 30,
  "incense": 3,
  "roots": "立癶疋行自入屮面勿求竹长公羊禾工为头以用隹尚合勺么乍巴页院甬餐壴肉句节北乇衣部发",
  "intro": [
   [
    "你长大了。森林在等你。",
    "You've grown. The forest is waiting for you."
   ],
   [
    "这些是第二章的字根。",
    "These are the roots for Chapter Two."
   ],
   [
    "目标：认识三十个新的HSK二级的词。",
    "Goal: learn 30 new HSK 2 words (forge them, or get them from lessons and wishes)."
   ]
  ],
  "outro": [
   "村子里的人都认识你了。",
   "Everyone in the village knows you now."
  ]
 },
 {
  "n": 3,
  "zh": "第三章",
  "title": "Fire mountain",
  "hsk": 3,
  "goal": 40,
  "incense": 3,
  "roots": "弋耳才专业其士敕夬及彡巳皮事寅肰亲弗直前具弓京尢买虫介壬殳后番㝵酉佥丬报步今乌先卯歹官能㔾",
  "intro": [
   [
    "山上的隐士想见你。",
    "The hermit on the mountain wants to meet you."
   ],
   [
    "拿好这些字根。",
    "Take these roots."
   ],
   [
    "目标：认识四十个新的HSK三级的词。",
    "Goal: learn 40 new HSK 3 words (forge them, or get them from lessons and wishes)."
   ]
  ],
  "outro": [
   "你的中文越来越好了！",
   "Your Chinese keeps getting better!"
  ]
 },
 {
  "n": 4,
  "zh": "第四章",
  "title": "The scholar's road",
  "hsk": 4,
  "goal": 50,
  "incense": 4,
  "roots": "网丂斗仑允台之争宓片尺咸乎氐高勾余聿豆降奖由莫单假而身匸予皿获收刍乃兟匚禺温冉舟朝牙敫度每",
  "intro": [
   [
    "现在你要学更难的词。",
    "Now you will learn harder words."
   ],
   [
    "王老师可以教你HSK的词。",
    "Teacher Wang can teach you HSK words."
   ],
   [
    "目标：认识五十个新的HSK四级的词。",
    "Goal: learn 50 new HSK 4 words (forge them, or get them from lessons and wishes)."
   ]
  ],
  "outro": [
   "了不起！",
   "Remarkable!"
  ]
 },
 {
  "n": 5,
  "zh": "第五章",
  "title": "The Buddha's riddles",
  "hsk": 5,
  "goal": 60,
  "incense": 5,
  "roots": "品更曾象戋产向冬书毒制兆非除免俞带解流廴五总质亦册巨呙辰南害深尧声升攸夜款画冖甲展旨尃览罚弟应离随鬼",
  "intro": [
   [
    "佛说，字是心的门。",
    "The Buddha says: words are the door to the heart."
   ],
   [
    "这些字根很少见。",
    "These roots are rare."
   ],
   [
    "目标：认识六十个新的HSK五级的词。",
    "Goal: learn 60 new HSK 5 words (forge them, or get them from lessons and wishes)."
   ]
  ],
  "outro": [
   "你快成为大师了。",
   "You're nearly a master."
  ]
 },
 {
  "n": 6,
  "zh": "第六章",
  "title": "Master of the forge",
  "hsk": 6,
  "goal": 70,
  "incense": 6,
  "roots": "谷暴扁夭师亏与亢夆曲往录素卬商亡监爰喿朿斿吕器鬲限望伤兴贵甫船廿氏兼压母矣奉障参万氿搭司鸟端共革巩酱",
  "intro": [
   [
    "最后一章。",
    "The final chapter."
   ],
   [
    "用你所有的字，完成你的旅行。",
    "Use all your words to finish your journey."
   ],
   [
    "目标：认识七十个新的HSK六级的词。",
    "Goal: learn 70 new HSK 6 words (forge them, or get them from lessons and wishes)."
   ]
  ],
  "outro": [
   "你是字炉的大师！谢谢你玩这个游戏。",
   "You are a master of the Hanzi Forge! Thank you for playing."
  ]
 }
];
window.ROOT_SET = new Set(window.CHAPTERS.flatMap(c => [...c.roots]));
