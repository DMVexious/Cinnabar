# Making longer cutscene videos with sound (when the campus video quota allows)

Run on https://ai.cuhk.edu.cn/chat/ai-video in the logged-in Chrome. `POST /video/generate` with
`{"mode":"txt2vid","model":"doubao-seedance-2-0-fast-260128","prompt":"...","width":1280,"height":720,"duration_sec":15,"quota_pool":"Students Pool","ratio":"16:9","resolution":"720p","generate_audio":true}`,
poll `GET /video/job/<id>?quota_pool=Students+Pool`, download `GET /chat-service/video?key=<file_key>`.
Re-encode for the game: `ffmpeg -i in.mp4 -vf scale=960:-2 -c:v libx264 -crf 28 -c:a aac -b:a 96k -movflags +faststart img/video/<name>.mp4`.
The scene player (js/scene.js) plays the sound and ducks the music if the clip has an audio track.
Names used by data/scenes.js: fade (opening), shadow (ch1), ink (ch9 scribe), forge (ending).
Last attempt: every request failed with `billing.user_limit_reached` (personal limit of the shared pool).
