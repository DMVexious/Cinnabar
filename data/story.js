// 故事 Story: a prologue with the guide, then six chapters that follow HSK 1 → 6.
// Each chapter hands out new root components (字根), chosen by tools/plan_chapters (set cover over
// Make Me a Hanzi decompositions) so that most words of that HSK level become forgeable.
// Words that still can't be forged come from Teacher Wang's HSK lessons or the Buddha.
window.CHAPTERS = [
 {
  "n": 1,
  "outroScene": "ch1_shadow",
  "zh": "第一章",
  "title": "First words",
  "hsk": 1,
  "goal": 40,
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
    "目标：认识40个新的HSK 1级的词。",
    "Goal: learn 40 new HSK 1 words (forge them, or get them from lessons and wishes)."
   ]
  ],
  "outro": [
   "你会说很多话了！",
   "You can say so many things now!"
  ]
 },
 {
  "n": 2,
  "introScene": "ch2_intro",
  "zh": "第二章",
  "title": "The river and the forest",
  "hsk": 1,
  "goal": 160,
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
    "目标：认识160个新的HSK 1级的词。",
    "Goal: learn 160 new HSK 1 words (forge them, or get them from lessons and wishes)."
   ]
  ],
  "outro": [
   "村子里的人都认识你了。",
   "Everyone in the village knows you now."
  ]
 },
 {
  "n": 3,
  "introScene": "ch3_intro",
  "zh": "第三章",
  "title": "Fire mountain",
  "hsk": 1,
  "goal": 380,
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
    "目标：认识380个新的HSK 1级的词。",
    "Goal: learn 380 new HSK 1 words (forge them, or get them from lessons and wishes)."
   ]
  ],
  "outro": [
   "你的中文越来越好了！",
   "Your Chinese keeps getting better!"
  ]
 },
 {
  "n": 4,
  "introScene": "ch4_intro",
  "zh": "第四章",
  "title": "The scholar's road",
  "hsk": 2,
  "goal": 80,
  "incense": 4,
  "roots": "网丂斗仑允台之争宓片尺咸乎氐高勾余聿豆降奖由莫单假而身匸予皿获收刍乃兟匚禺温冉舟朝牙敫度每",
  "intro": [
   [
    "现在的字有一点难。",
    "The words get a little harder now."
   ],
   [
    "王老师可以教你HSK的词。",
    "Teacher Wang can teach you HSK words."
   ],
   [
    "目标：认识80个新的HSK 2级的词。",
    "Goal: learn 80 new HSK 2 words (forge them, or get them from lessons and wishes)."
   ]
  ],
  "outro": [
   "了不起！",
   "Remarkable!"
  ]
 },
 {
  "n": 5,
  "introScene": "ch5_intro",
  "zh": "第五章",
  "title": "The Buddha's riddles",
  "hsk": 2,
  "goal": 300,
  "incense": 4,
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
    "目标：认识300个新的HSK 2级的词。",
    "Goal: learn 300 new HSK 2 words (forge them, or get them from lessons and wishes)."
   ]
  ],
  "outro": [
   "你快成为大师了。",
   "You're nearly a master."
  ]
 },
 {
  "n": 6,
  "introScene": "ch6_intro",
  "zh": "第六章",
  "title": "The night market",
  "hsk": 2,
  "goal": 500,
  "incense": 5,
  "roots": "",
  "intro": [
   [
    "夜市开了！灯很多。",
    "The night market is open! So many lanterns."
   ],
   [
    "去看看新东西吧。",
    "Go and see what's new."
   ],
   [
    "目标：认识500个新的HSK 2级的词。",
    "Goal: learn 500 new HSK 2 words (forge them, or get them from lessons and wishes)."
   ]
  ],
  "outro": [
   "你认识很多字了！",
   "You know so many characters now!"
  ]
 },
 {
  "n": 7,
  "introScene": "ch7_intro",
  "zh": "第七章",
  "title": "The river city",
  "hsk": 3,
  "goal": 120,
  "incense": 5,
  "roots": "",
  "intro": [
   [
    "河边有一座大城市。",
    "There is a big city by the river."
   ],
   [
    "那里的人说话很快。",
    "People there talk fast."
   ],
   [
    "目标：认识120个新的HSK 3级的词。",
    "Goal: learn 120 new HSK 3 words (forge them, or get them from lessons and wishes)."
   ]
  ],
  "outro": [
   "你说得越来越好！",
   "You speak better and better!"
  ]
 },
 {
  "n": 8,
  "introScene": "ch8_intro",
  "zh": "第八章",
  "title": "The mountain temple",
  "hsk": 3,
  "goal": 450,
  "incense": 6,
  "roots": "",
  "intro": [
   [
    "山上有一座老庙。",
    "There is an old temple on the mountain."
   ],
   [
    "我们去看看吧。",
    "Let's go and see."
   ],
   [
    "目标：认识450个新的HSK 3级的词。",
    "Goal: learn 450 new HSK 3 words (forge them, or get them from lessons and wishes)."
   ]
  ],
  "outro": [
   "你真努力！",
   "You work so hard!"
  ]
 },
 {
  "n": 9,
  "zh": "第九章",
  "title": "Master of the forge",
  "hsk": 3,
  "goal": 720,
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
    "目标：认识720个新的HSK 3级的词。",
    "Goal: learn 720 new HSK 3 words (forge them, or get them from lessons and wishes)."
   ]
  ],
  "outro": [
   "你是字炉的大师！谢谢你玩这个游戏。",
   "You are a master of the Cinnabar! Thank you for playing."
  ]
 }
];
window.ROOT_SET = new Set(window.CHAPTERS.flatMap(c => [...c.roots]));
