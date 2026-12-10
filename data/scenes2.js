// Cutscenes, part 2: chapters 4 to 8 (see data/scenes.js for the format).
Object.assign(window.CAST, {
  scholar:    { zh: "林书生", en: "Scholar Lin", look: { sprite: "scholar", skin: "#efcfae", hair: "#1a1210", hairStyle: "topknot", outfit: "#2c4f8a", trim: "#d9d2c0", pants: "#1f2733", glasses: true } },
  teacher:    { zh: "王老师", en: "Teacher Wang", look: { sprite: "teacher", skin: "#e8c19a", hair: "#8a8a90", hairStyle: "bald", outfit: "#2e4a6b", trim: "#efe6d2", pants: "#1f2733", glasses: true } },
  oldmonk:    { zh: "老和尚", en: "Old Monk", look: { sprite: "oldmonk", skin: "#ecd0b4", hair: "#eeeeee", hairStyle: "bald", outfit: "#e8a33d", trim: "#b8322a", pants: "#7a4a1c", beard: true } },
  vendor:     { zh: "小贩", en: "Street Vendor", look: { sprite: "vendor", skin: "#e2a877", hair: "#3a2a1a", hairStyle: "hat", outfit: "#2f8a5f", trim: "#f2c14e", pants: "#3a2a1a", stache: true, build: 1.12 } },
  boatman:    { zh: "船夫", en: "Boatman", look: { sprite: "boatman", skin: "#c68a5a", hair: "#4a2a18", hairStyle: "short", outfit: "#4a6a8a", trim: "#d9d2c0", pants: "#2b2f3a", beard: true } },
  taoist:     { zh: "道长", en: "Master Dao", look: { sprite: "taoist", skin: "#ecd0b4", hair: "#dddddd", hairStyle: "topknot", outfit: "#d9d6cc", trim: "#8f9bff", pants: "#4a4a60", beard: true } },
  cloudlion:  { zh: "云狮", en: "Cloud Lion", creature: "cloudlion" },
  fox:        { zh: "夜狐", en: "Night Fox Thief", creature: "fox" },
  riverdragon:{ zh: "河龙", en: "River Dragon", creature: "riverdragon" },
  frostbeast: { zh: "霜兽", en: "Frost Beast", creature: "frostbeast" },
});

Object.assign(window.SCENES, {
  // ---------- chapter 4: the academy ----------
  ch4_intro: { bg: "academy", title: ["第四章", "Chapter 4: The scholar's road"], beats: [
    { zh: "学堂在村子的西边。书很多，字也很多。", en: "The academy is west of the village. There are many books and many characters." },
    { show: { scholar: "right", you: "left" } },
    { who: "scholar", zh: "我是林书生。我喜欢书。", en: "I'm Scholar Lin. I love books." },
    { who: "scholar", zh: "你看，这本书是空的。", en: "Look, this book is empty." },
    { who: "scholar", zh: "以前，这里有很多字。是我的朋友写的。", en: "There used to be many characters here, written by my friend." },
    { who: "scholar", zh: "他叫墨无。后来，字都不见了。", en: "His name was Mo Wu. Then the characters all disappeared.", fx: "blank" },
    { who: "scholar", zh: "要毕业，先要考试。王老师在等你。", en: "To graduate you must pass an exam first. Teacher Wang is waiting for you." },
  ] },
  ch4_exam: { bg: "academy", title: ["考试", "The exam"], beats: [
    { zh: "教室里很安静。", en: "The classroom is quiet.", show: { teacher: "right", you: "left" } },
    { who: "teacher", zh: "上课！请坐好。", en: "Class begins! Sit up straight." },
    { who: "teacher", zh: "我很严，但是我喜欢认真的学生。", en: "I am strict, but I like serious students." },
    { who: "teacher", zh: "考试以后，我们来比一比。", en: "After the exam, we will have a contest.", fx: "shake" },
  ] },
  ch4_exam_win: { bg: "academy", title: ["毕业", "Graduation"], beats: [
    { show: { teacher: "right", you: "left" } },
    { who: "teacher", zh: "很好！你毕业了。", en: "Very good! You have graduated.", fx: "flash" },
    { who: "teacher", zh: "墨无也是我的学生。他很认真……太认真了。", en: "Mo Wu was my student too. He was serious... too serious." },
    { who: "teacher", zh: "他走以前，对我说了一句话。", en: "Before he left, he said one thing to me." },
    { who: "teacher", zh: "“字，不好，就擦掉。”", en: "'If a character is not good, erase it.'", fx: "blank" },
  ] },

  // ---------- chapter 5: the cloud steps ----------
  ch5_intro: { bg: "night", title: ["第五章", "Chapter 5: The Buddha's riddles"], beats: [
    { zh: "云台很高。路上有很多台阶。", en: "The Cloud Steps are high. The path has many stairs." },
    { show: { oldmonk: "right", you: "left" } },
    { who: "oldmonk", zh: "你好。请坐。喝茶吗？", en: "Hello. Please sit. Would you like some tea?" },
    { who: "oldmonk", zh: "字是心的门。心不静，门就不开。", en: "Characters are the door of the heart. If the heart is not still, the door stays shut." },
    { who: "oldmonk", zh: "台阶上有一只石狮子。去听听它说什么。", en: "There is a stone lion on the steps. Go and hear what it says." },
  ] },
  ch5_lion: { bg: "night", title: ["云狮", "The Cloud Lion"], beats: [
    { zh: "一只大石狮子，坐在台阶上。", en: "A great stone lion sits on the steps.", show: { cloudlion: "right", you: "left" } },
    { who: "cloudlion", zh: "你要上台阶？先让我看看你的心。", en: "You want to climb? First let me see your heart." },
    { who: "you", zh: "我的心很静。", en: "My heart is still." },
    { who: "cloudlion", zh: "你的话很大声。不要打我。和我说话。", en: "Your words are loud. Do not hit me. Talk with me.", fx: "rumble" },
  ] },
  ch5_lion_win: { bg: "night", title: ["云台上", "At the top"], beats: [
    { show: { oldmonk: "right", you: "left" } },
    { who: "oldmonk", zh: "你上来了。很好。", en: "You made it up. Very good.", fx: "flash" },
    { who: "oldmonk", zh: "墨无来过这里。他想要一个最好的字。", en: "Mo Wu came here. He wanted the best character." },
    { who: "oldmonk", zh: "我对他说：字，不用最好。", en: "I told him: a character does not have to be the best." },
    { who: "oldmonk", zh: "他没有听。", en: "He did not listen." },
  ] },

  // ---------- chapter 6: the night market ----------
  ch6_intro: { bg: "market", title: ["第六章", "Chapter 6: The night market"], beats: [
    { zh: "夜市很热闹。灯很多，人也很多。", en: "The night market is lively. Many lanterns, many people." },
    { show: { vendor: "right", you: "left" } },
    { who: "vendor", zh: "来看看！很便宜！", en: "Come and look! Very cheap!" },
    { who: "vendor", zh: "最近，有人偷东西。", en: "Lately someone has been stealing things." },
    { who: "vendor", zh: "是一只狐狸。它很快，我们抓不到。", en: "It's a fox. It's fast and we can't catch it." },
  ] },
  ch6_fox: { bg: "market", title: ["夜狐", "The Night Fox"], beats: [
    { zh: "灯下面，有一只狐狸。", en: "Under the lantern there is a fox.", show: { fox: "right", you: "left" } },
    { who: "fox", zh: "嘿嘿，你的东西，现在是我的。", en: "Hehe. Your things are mine now." },
    { who: "you", zh: "把东西还给大家。", en: "Give everyone's things back." },
    { who: "fox", zh: "不行。有人给了我很多钱。", en: "No. Someone paid me a lot." },
    { who: "fox", zh: "他说：把大家的字，都拿来。", en: "He said: bring me everyone's characters.", fx: "shake" },
  ] },
  ch6_fox_win: { bg: "market", title: ["狐狸说话", "The fox talks"], beats: [
    { show: { fox: "right", you: "left" }, fx: "flash" },
    { who: "fox", zh: "哎呀，我的袋子！", en: "Ow, my sack!" },
    { who: "fox", zh: "我说，我说！给我钱的人，在河城。", en: "I'll talk, I'll talk! The one who paid me is in the River City." },
    { who: "fox", zh: "他一直在写字，又一直在擦。很奇怪。", en: "He keeps writing, and then keeps erasing. Very strange." },
  ] },

  // ---------- chapter 7: the river city and the reveal ----------
  ch7_intro: { bg: "city", title: ["第七章", "Chapter 7: The river city"], beats: [
    { zh: "河城很大。河里有很多船。", en: "The river city is big. There are many boats on the river." },
    { show: { boatman: "right", you: "left" } },
    { who: "boatman", zh: "你要过河吗？", en: "Do you want to cross the river?" },
    { who: "boatman", zh: "河水最近很怪。它越来越大。", en: "The river has been strange lately. It keeps rising." },
    { who: "boatman", zh: "我有一封信，是给炉师的。你看看。", en: "I have a letter meant for the Forge Master. Take a look." },
  ] },
  ch7_reveal: { bg: "city", title: ["一封信", "The letter"], beats: [
    { zh: "信上，有一个名字。", en: "On the letter there is a name.", show: { boatman: "right", you: "left" } },
    { zh: "“老师，我知道了。最好的字，是什么字也没有。”", en: "'Teacher, I understand now. The best character is no character at all.'" },
    { zh: "——墨无", en: "—Mo Wu", fx: "blank" },
    { who: "boatman", zh: "老师？他是炉师的学生？", en: "Teacher? He was the Forge Master's student?" },
    { who: "you", zh: "炉师的第一个学生……是他。", en: "The Forge Master's first student... it is him.", fx: "rumble" },
  ] },
  ch7_river: { bg: "city", title: ["河龙", "The River Dragon"], beats: [
    { zh: "河水很高。一条蓝色的龙，从水里出来。", en: "The water is high. A blue dragon rises from the river.", show: { riverdragon: "right", you: "left" } },
    { who: "riverdragon", zh: "河水……不听我的了。", en: "The river... no longer listens to me." },
    { who: "you", zh: "是墨无做的吗？", en: "Did Mo Wu do this?" },
    { who: "riverdragon", zh: "他把一个字放进河里。河先不动，后来又太快。", en: "He put a character into the river. The river stopped, and then raced.", fx: "rumble" },
  ] },
  ch7_river_win: { bg: "city", title: ["河静了", "The river calms"], beats: [
    { show: { riverdragon: "right", you: "left" }, fx: "flash" },
    { who: "riverdragon", zh: "水，又静了。谢谢你。", en: "The water is calm again. Thank you." },
    { who: "riverdragon", zh: "墨无在炉殿。他在等他的老师。", en: "Mo Wu is in the Great Forge. He is waiting for his teacher." },
  ] },

  // ---------- chapter 8: the mountain temple ----------
  ch8_intro: { bg: "shrine", title: ["第八章", "Chapter 8: The mountain temple"], beats: [
    { zh: "山上很冷，下着雪。", en: "It is cold on the mountain, and snowing." },
    { show: { taoist: "right", you: "left" } },
    { who: "taoist", zh: "山上很冷。喝一口茶吧。", en: "It is cold on the mountain. Have a cup of tea." },
    { who: "taoist", zh: "春，夏，秋，冬。字也有四季。", en: "Spring, summer, autumn, winter. Characters have seasons too." },
    { who: "taoist", zh: "墨无想要一个不会变的字。可是，字一定会变。", en: "Mo Wu wanted a character that never changes. But characters must change." },
  ] },
  ch8_frost: { bg: "shrine", title: ["霜兽", "The Frost Beast"], beats: [
    { zh: "山后面，有一只冰做的兽。", en: "Behind the mountain, there is a beast made of ice.", show: { frostbeast: "right", you: "left" } },
    { who: "frostbeast", zh: "山上……好冷。你不冷吗？", en: "It is so cold on the mountain. Aren't you cold?" },
    { who: "you", zh: "我有火。", en: "I have fire." },
    { who: "frostbeast", zh: "火？那我就把你冻住。", en: "Fire? Then I will freeze you.", fx: "shake" },
  ] },
  ch8_frost_win: { bg: "shrine", title: ["冰化了", "The ice melts"], beats: [
    { show: { taoist: "right", you: "left" }, fx: "flash" },
    { who: "taoist", zh: "冰化了。春天要来了。", en: "The ice has melted. Spring is coming." },
    { who: "taoist", zh: "去炉殿吧。炉师在等你。", en: "Go to the Great Forge. The Forge Master is waiting for you." },
  ] },
});
