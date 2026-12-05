Stream Extra
============

A) For users  (Setup file)
--------------------------
1) Run  StreamExtra-Setup.exe
2) Pick language (Arabic / English) and theme (Light / Dark) -> Continue
3) Pick the folder to install into -> Download
   It downloads the engine + the app files from GitHub, then opens the app.
4) From now on, this same exe just opens the app (also a Desktop / Start-menu shortcut is created).
5) When a new version is published, the app shows an "Update" page (Settings -> Updates). Click Update now:
   the new files download into the folder you chose (progress is shown inside the app), the app closes by itself and re-opens. Nothing else.

B) For you (the developer) - 3 easy steps
-----------------------------------------
1) Double-click  Publish_Update.cmd  and press Enter.
   (It shows the version on GitHub now and the version in this folder, and suggests the right number.
    It builds the Setup file and opens the folder GitHub_Upload + your GitHub upload page.)
2) In the folder GitHub_Upload press Ctrl+A (select everything INSIDE it), drag it into the GitHub page,
   wait for the upload to finish, then press the green "Commit changes".
   IMPORTANT: drag the CONTENTS, not the folder GitHub_Upload itself. The folder "app" must sit at the TOP of the repo.
3) Go back to the black window and press Enter: it checks GitHub by itself and says [OK] when users can get the update.
   You can run  Check_GitHub.cmd  any time to test again.
Everyone who opens the app gets the "Update now" screen (also at Settings -> Updates -> Check for updates). No Git needed.

What must be on GitHub: public repo, branch main, and at the top of the repo:  app\  (with app\package.json),  setup\,  StreamExtra-Setup.exe
Nothing else (no Release, no Tag).  The update check reads only  app/package.json  -> its "version" must be HIGHER than the user's.
Quick manual test: open this link in a browser, it must show the new version:
  https://raw.githubusercontent.com/wwadewa17-netizen/StreamExtra/main/app/package.json

First time only: create a PUBLIC repo on GitHub named StreamExtra (branch: main).
Repo used by Setup + updater:  wwadewa17-netizen/StreamExtra  (main)
  -> if your account/repo is different, change it in setup\Setup.cs (Cfg.Repo) and app\main.js (GH_REPO).

In the app:  Settings -> Updates  shows your version, its date, the latest version + its release date,
when it last checked, a "Check for updates" button and an "Update now" button.

Download safety (v1.2): if GitHub is blocked/slow, Setup automatically tries a mirror (jsDelivr) and finally uses a copy of the app
embedded INSIDE StreamExtra-Setup.exe, so the last step no longer fails with the "internet / VPN" message.
The update check also tries several servers (GitHub, GitHub API, jsDelivr). Release notes: add them in app\package.json under "notes" (ar / en).

Updates only replace the  app  folder (small). Electron/ffmpeg are downloaded once at install.
Your Kick keys file (kick-app.json) and your settings in %AppData%\StreamExtra are kept.
Note: GitHub's web upload adds/overwrites files but does not delete files you removed locally.

C) Old local build (no updates)
-------------------------------
Build_StreamExtra.cmd still builds a portable "StreamExtra" folder for testing. The Update page is disabled there.

Your settings and Kick link are stored in %AppData%\StreamExtra (+ a backup in %LocalAppData%\StreamExtra-Backup).

v8.2
----
- Version 8.2. (1) Stream key protection: ffmpeg prints the full output URL (with the key) in its error lines and the app showed those lines in the "disconnected" message. ffargs.js redactSecrets() now masks the key (and anything after /app/ in any rtmp(s) URL) in everything that comes from ffmpeg. (2) Bitrate vs Kick's 8000 kbps limit: measured with tools/verify-encode.js, x264 CBR at 8000k output avg 8105k / 1-second peak 9111k. x264 path now has an effective video cap of 7400k (sustained max measured 7798k over 3 s). GPU encoders unchanged (not measured here). (3) Monitoring: stream:stats now carries CPU %, RAM %, encoder in use and connection state; the status bar and Settings -> measurements show actual output fps (frames / video time), actual bitrate, actual resolution, dropped frames, CPU/RAM, encoder, connection. (4) Auto-reconnect: main.js flags an unexpected drop after >=10 s of working stream (not key/permission errors) with retry:true; app.js retries up to 3 times (3/6/9 s), Stop cancels. (5) tools/verify-encode.js (node tools/verify-encode.js, needs ffmpeg + ffprobe in PATH): 39 checks on the real encoder output for 1080p60/1080p30/720p60/720p30. NOT covered by any test here: Electron UI on Windows, screen/camera capture, NVENC/AMF/QSV, a real Kick connection, the reconnect flow.

v8.1
----
- Version 8.1. (1) Quality number missing on Kick (1080p with no "60"): with graphics-card encoding (NVENC/AMF/QSV) the output used -fps_mode vfr + -enc_time_base 1/90000 and no declared frame rate, so the SPS/VUI timing said ~90000 fps (verified with ffmpeg trace_headers: time_scale 180000) and Kick could not read 60 fps. ffargs.js now adds -bsf:v h264_metadata=tick_rate=<2*fps>/1 for card encoders only (verified: time_scale 120 = 60 fps, no re-encode, no delay). x264 already declares fps via x264-params. (2) main.js parseMaster(): fps from FRAME-RATE, else from the quality name (1080p60), 59.94 -> 60, duplicates removed (before, a missing FRAME-RATE meant 30). scheduleVerify() now looks for the exact streamed quality (same height + 30/60 class) instead of "top >= want", so it works for every quality, not only the highest. (3) Stream quality page reordered (device check -> quality -> quality on Kick -> options); new grid of all six qualities with state; long notes collapsible; the two switches moved to the new "Quality options" card. (4) New notify() cards in app.js (#notes in style.css) for fps/cpu/net/verify/delay warnings, each with numbers, suggested fix, action button and "Don't show this message again" (stored in localStorage sx_note_mute; restore button in Quality options).

v8.0
----
- Version 8.0. Fix for 1080p60 not showing on Kick. Root cause: x264 on the CPU + the browser VP8 stage pushed the CPU to 100%, so Kick received only ~28 fps; Kick builds the 1080p60 entry only when it receives a real, steady 60 fps. (1) Final output is now encoded on the graphics card (h264_nvenc / h264_amf / h264_qsv) when available: ffargs.js hwVideoArgs() (CBR, keyframe every 1 s, no B-frames, low latency - same as x264 path), main.js detectHw() runs a real 1080p60 test encode once (in the background ~6 s after launch, and before the first stream) and falls back to x264 if the card/ffmpeg build cannot do it; if the card encoder dies before the first frame the app switches to x264 for the next start. Setting: hw = 'auto' | 'off' (Settings -> Video quality -> Graphics-card encoding). (2) qcaps.js: with a working card encoder the CPU test no longer limits 1080p60. (3) The Kick quality card is simple: one short status line + the Kick quality list copy; the long red message was removed and the stream warnings are one line. (4) New button "Not showing?" (streamq.js kqFix): re-reads Kick, uses the measured frames/s + CPU returned by kick:qualityCheck (sent, cpu, hw), then turns on card encoding, or selects the best quality for the device, or waits and re-checks. New IPC: quality:hw (preload: qualityHw).
  Note: GPU encoding needs an ffmpeg.exe build that includes the card encoders (the gyan.dev / BtbN builds do). If the app says "ffmpeg build lacks it", put such an ffmpeg.exe in the app's resources folder.

v7.9
----
- Version 7.9. (1) Stream quality is now Kick-only: 480p / 720p / 1080p at 30 or 60 fps. 2K and 4K were removed (Kick does not support them); old saved 2K/4K settings switch to 1080p; max bitrate = 8000 kbps; the "force unsupported" option was removed from the app, main.js and ffargs.js. (2) The Settings tab "Network check" was removed: the device + screen + internet check lives only in Settings -> Stream quality (the "Auto-adjust after the check" switch moved there too); renderer/netcheck.js is now just the measurement library (ping / upload / refresh rate). (3) New button "Check quality on Kick" in Settings -> Stream quality: while live it reads Kick's playlist (the list viewers see in the player's gear menu), shows it as 1080p60 / 720p60 / 480p30 ..., and tells you if your chosen quality (e.g. Full HD = 1080p60) is there, missing, or has a different frame rate. It also refreshes by itself 30/80/150 s after going live. New IPC: kick:qualityCheck (main.js), api.kickQualityCheck (preload.js).

v7.8
----
- Version 7.8. Stream quality system rebuilt (Maintenance tag removed). (1) Settings -> Stream quality first checks the device: screen (size + refresh rate), CPU (real x264 encode test run by the app), memory and upload speed; options stay locked until the check ends (it starts by itself). (2) Every resolution (480p/720p/1080p/2K/4K) and fps (30/60) is marked Supported / May have issues / Unsupported using Kick's official limits (1080p, 60 fps, 8000 kbps, H.264, CBR) and the check results; unsupported options are still usable (sent only because the user chose them: "force"). (3) Choosing a quality auto-sets bitrate, encoder preset (slowest preset the CPU can run faster than real time), 1 s keyframe, CBR, low latency. (4) New files: renderer/qcaps.js (decision engine); main.js IPC quality:probe; ffargs.js supports 480/1440/2160.

v7.7
----
- Version 7.7. (1) Add source window has three separate boxes: Add image, Add video, Add sound; the two icons next to + removed. (2) Max mixer volume raised from 200% to 400%. (3) A new scene starts with no items (mic stays in the mixer). (4) Stream quality in Settings is marked "Maintenance".

v7.6
----
- Version 7.6. (1) Dragging/resizing an item (e.g. the Kick chat) no longer lags behind the selection frame: position + canvas redraw happen in the same animation frame; chat line layout cached. (2) Image / video / sound system rebuilt: two buttons in Sources (Image/Video, Sound), each opens a panel (From files / From link); files validated before adding; drop files on the preview to add. (3) Microphone is always in each scene's mixer (not added from Sources). Mic settings are in the mixer's gear button. Linked sounds ("attach sound to source") removed; old ones become standalone.

v7.5
----
- Version 7.5. Rolled back to the full Version 6.8 code after withdrawing Version 7.4 (users on 7.4 get this as an update).

v6.8
----
- Version 6.8. Alerts system removed completely (button, panel, on-stream follow alert, alerts.js). Settings -> Kick account is now two systems only: 1) Official link (OAuth), 2) Stream code (URL + key); the third link (Kick website sign-in) was removed. Lag reduced: hidden Kick dashboard windows stopped, duplicate chat page reader stopped, no scene drawing on the Home screen when not live, backup 4 ms draw timer only while live, fewer idle polls. Activity/Moderator data that came from the Kick website (follower names, moderation log) is no longer read.

v6.7
----
- Version 6.7. Follow alert on stream: no longer dropped when the event arrives late (window 2 min -> 10 min), waits up to 20 s for the real account name, and upgrades a generic "New follower" alert to the real name if it arrives late. New professional look: account initial avatar + heart badge + shrinking timer bar.

v6.6
----
- Version 6.6. Settings -> Kick account is now three places: 1) Official link (OAuth), 2) Stream code (URL + key, inline), 3) Kick website sign-in. Google/Apple sign-in opens your normal browser (no email typed into the app) via a local 127.0.0.1 help page + bookmark that moves the session into the app once; paste-session_token fallback kept. Version bumped to 6.6.

v6.5
----
- Version 6.5. Sign-in is now two clear steps in Settings -> Kick account (1: link account, 2: sign in to the Kick website for the follower NAME), each with a check mark. Session kept 180 days and renewed, with an encrypted backup restored on launch. At most one sign-in prompt per 24 hours. The follow alert waits up to 15 s for the account name. Version bumped to 6.5.

v6.4
----
- Version 6.4. Diagnostics fixed: removed dead legacy Pusher (4001), chat shows the last 30 minutes of history on start, no repeated Dash/webLogin spam. If the account is linked but the Kick website session is missing, the sign-in window opens once automatically so the follower's ACCOUNT NAME shows in the alert (no extra setup). Linking requests full permissions with automatic fallback. Version bumped to 6.4.

v6.3
----
- Version 6.3. Removed the extra sign-in bar/buttons (Alerts panel, Activity page); sign-in lives only in Settings. The Settings Kick link button now chains the Kick website sign-in once (needed to read the dashboard Activity page for the follower NAME; OAuth alone cannot open it). Close that window to skip. The dashboard watcher restarts right after sign-in. Version bumped to 6.3.

v6.2
----
- Version 6.2. Fix for "New follower" appearing without a name: the Kick dashboard Activity page (the name source) needs a Kick WEBSITE sign-in; the developer (OAuth) link alone is not enough and the app used to hide this. Now a "Sign in to Kick" button shows inside the Alerts panel and the Activity page, the dashboard watcher restarts right after sign-in, and the diagnostics gain "Kick site login" and "Activity page text" lines. Version bumped to 6.2.

v6.1
----
- Version 6.1. Stronger Kick dashboard watcher: the app watches the Activity page of the Kick dashboard live (MutationObserver, no polling) and puts the new follower's ACCOUNT NAME in the alert the moment it appears. Reads names from the account link / bold text / plain text (Arabic, English, any language), ignores old followers and your own channel, reinstalls itself if Kick reloads the page, and a "Follower watcher" line in the chat diagnostics shows its state. Version bumped to 6.1.

v6.0
----
- Version 6.0. Follower alert shows the follower's ACCOUNT NAME: the app reads the Activity page of the Kick dashboard directly (live, no server polling) and puts the name in the alert; the generic "New follower" text is only a fallback after 8 seconds. Faster/lighter Kick checks (fast mode only right after a follower arrives). The name font picker is now a simple dropdown menu with a live preview. Version bumped to 6.0.

v5.9
----
- Version 5.9. Follow alert is near-instant: the app now checks Kick every second for a new follower and shows the follower's account name in the alert (instead of "New follower"). Version bumped to 5.9.

v5.8
----
- Version 5.8. Follow alert fixed for viewers (silent activity-list follows no longer swallow the live event; nameless followers no longer block each other; faster fallback). New "Test on stream" button. New package 3 "From scratch" (background / image / border / glow / icon / 3 text layers / starting presets). Sounds: 8 built-in + upload your own (mp3/wav/ogg), plays into the stream. Decoration removed; names use 2 fonts (Arabic names / English names). Coming soon: Edit & Montage studio (disabled preview inside the Alerts panel).

v5.7
----
- Version 5.7. New follower Alerts: the Alerts button opens a full panel (test box, 2 packages, welcome text, follower name from the real account, fonts incl. decorative Arabic, colors, animation, sound, drag-to-position). Alert is drawn into the stream canvas; tests never reach viewers.

v5.6
----
- Version 5.6. Preview drawn every 2nd frame while live at 1080p (was drawing the scene twice per frame). VP8 local stage 2x bitrate at 60 fps. Measures frames actually sent to Kick (frame=/time=), shows it in the delay tooltip and warns after 20 s if below target.

v5.5
----
- Version 5.5. Draw loop: requestAnimationFrame + 4 ms backup timer instead of setTimeout only (Windows ~15.6 ms timer granularity gave uneven frames; Kick showed 720p50). Simulated max gap 31->18 ms, jitter 3.9->0.6 ms at 60 fps.

v5.4
----
- Version 5.4. 1080p60 verified locally (1920x1080, 60 fps, level 4.2). Kick decides per channel whether viewers get a 1080p option; the post-start check message explains it. UI note: 1080p30 only offers 1080p30.
- Phone delay is Kick's mobile player buffer; not controllable from the app.

v5.3
----
- Version 5.3: lower delay in every quality.
- Low-latency mode is now mandatory (real ffmpeg test: the old "higher quality" mode added ~0.8 s because of B-frames + lookahead).
- Keyframe every 1 s by default (options 1 or 2 s). Encoder preset auto-capped by resolution/fps (720p30 faster, 1080p30 & 720p60 veryfast, 1080p60 superfast) so ffmpeg stays faster than real time.
- Earlier frame shedding (0.4 s / 1 s backlog) and smaller queue cap.
- Delay counter: one-way = RTT/2; Kick playlist edge sampled every 3 s, averaged, using Kick's server clock (Date header). It does not include the viewer's own player buffer (set by Kick).
- Tried and rejected: -fflags nobuffer (lost the first ~2.6 s of input) and smaller probesize (no gain).

v5.2
----
- Version 5.2.
- ROOT CAUSE of the "minutes of delay on Kick while the app says 0.3 s" (reproduced with real ffmpeg, see below):
  the output ran with -r N -fps_mode cfr. Whenever the input had a gap (browser freeze, CPU spike, window behind a game, frame shedding) ffmpeg filled the gap with DUPLICATED frames and pushed them to Kick in one burst, faster than real time.
  Viewers must play those seconds back, so they stay behind by the same amount for the rest of the stream, and every new stall adds more. The old counter hid it: backlog = max(0, real time - output time) clipped the negative side, which is exactly the "output ran ahead of real time" case.
  Test: 640x360 test stream with a 6 s gap in the middle. cfr -> 6 s of duplicated frames arrive in ~1 s (media time jumps 9.9 -> 16.9 within one second). vfr -> the gap stays a gap (542 frames instead of 722), nothing is burst.
- New pipeline (app\ffargs.js, used by main.js): -fps_mode vfr -enc_time_base 1/90000; keyframe every kf REAL seconds with -force_key_frames expr:if(isnan(prev_forced_t),gte(t,0),gte(t,prev_forced_t+kf)) (counting frames is wrong when frames are shed; the plain gte(t,prev_forced_t+N) form never fires because prev_forced_t starts as NaN);
  x264: keyint = 2 x gop as a safety cap only, fps=<30|60>/1 declares the nominal rate to Kick (VUI + FLV metadata), force-cfr removed (it re-generates timestamps and would desync audio/video when frames are shed). Verified: keyframes exactly every 2.0 s, also right after a gap and while only 15 fps are delivered with the 60 fps setting.
- Frame shedding (renderer\app.js) now really lowers the CPU load: before, cfr made ffmpeg re-create the shed frames.
- Bug found in 5.1 and fixed: "Higher quality" mode (B-frames) failed with "Error muxing a packet: Invalid argument" because of -max_interleave_delta 500000. It is now added only in the low-latency mode. All combinations of resolution/fps/encoder/rc/kf/latency/audio were run against real ffmpeg.
- Delay counter rebuilt (main.js startDelay): signed drift (behind / ahead of real time); every 10 s (after the first 20 s) the viewer playlist is read (playback_url -> best variant) and the age of the newest data (EXT-X-PROGRAM-DATE-TIME + EXTINF) is added, so the number is an ESTIMATE of the viewer delay ("≈"). If Kick gives no usable date tag the app shows only app -> Kick delay, never a made-up number. Hover the counter for the breakdown.
- build.ps1 now also copies ffargs.js and audiocap.ps1 into the local portable build.
- Not changed: Kick limits (1080p60, 8000 kbps), browser VP8 stage, scene sound, per-app audio. Viewer-side buffer is still decided by Kick's player: keep Kick's low-latency mode ON and keyframe 2 s.
- Not verified here: a real Kick stream (no network / no Windows in the build environment). Please test 1080p60 once with the Pro preset and read the delay tooltip.

v5.1
----
- Version 5.1.
- Quality + delay audit (every change below was checked against a real ffmpeg run with the exact command line the app builds):
  * Frame pacing (renderer\app.js): the draw loop used a rounded frame time (33 ms = 30.3 fps, 17 ms = 58.8 fps) and a relative timeout, so ffmpeg (-r 30 / -fps_mode cfr) dropped or repeated a frame every few seconds. Now frameMs = 1000 / fps exactly and the next frame time is absolute (loopNext += frameMs), so the average is exactly 30.000 / 60.000.
  * Chunk order (renderer\app.js): MediaRecorder chunks were sent with an independent await each, so a small chunk could overtake a big one (the keyframe). They now go through one promise chain (chunkChain) and reach ffmpeg in the browser's exact order.
  * x264 (main.js): deblock=-1:-1 inside the colon-separated -x264-params was parsed wrongly ("Error parsing option '-1:sliced-threads = 1'"). Now deblock=-1,-1. Verified: no warnings.
  * Hidden backlog (main.js): -thread_queue_size 512 let ffmpeg buffer ~17 s of input internally, so the app's queue-based pressure (frame shedding, 4 s chunk cap) never saw it. Now 64. The pressure level also uses the measured ffmpeg backlog (real time - output video time) after 12 s live. Hard chunk cap: 4 s (was 3 s) because dropping chunks leaves artifacts until the next keyframe, so it is only the last resort.
  * Output: -max_interleave_delta 500000 (0.5 s, default is 10 s), -tcp_nodelay 1, explicit -profile:a aac_low -aac_coder twoloop. Keyframe interval checked: exactly 2.0 s at kf=2 (1.0 s at kf=1), High profile, CBR.
  * Window behind a game (main.js): Chromium switches disable-renderer-backgrounding, disable-background-timer-throttling, disable-backgrounding-occluded-windows and disable-features=CalculateNativeWinOcclusion (set before ready) + powerSaveBlocker('prevent-app-suspension') while live.
  * Audio: AudioContext latencyHint 'interactive'; the local Opus stage is 256 kbps (the final AAC stays at the chosen 96-256 kbps, default 160).
  * Encoder list: added fast and medium (UI labels: Higher quality / Highest quality) for strong PCs; default stays faster. Fallbacks that still said veryfast / 128 kbps now say faster / 160 kbps.
- What the delay counter measures: app -> Kick ingest server only. Viewer-side delay is decided by Kick (Amazon IVS documents low-latency playback of under 5 s, sometimes under 3 s, with its own player and 1-2 s keyframes), so a total of 2 s at the viewer is not something the app alone can guarantee. Keep Kick's low-latency mode on, CBR, keyframe 2 s (1 s lowers it slightly at some cost in quality), and total video + audio under Kick's limit (8000 kbps video; IVS disconnects above 8.5 Mbps total).
- Not changed: Kick limits (1080p60, 8000 kbps), browser VP8 stage (3x bitrate), scene sound, per-app audio.

v5.0
----
- Version 5.0.
- Startup: <html> gets class "pre" in the head; style.css hides everything except #homeOv while it is set; an inline script after uiscale.js re-applies i18n, builds Home and removes "pre" (4 s safety timer). Fixes the studio (with raw keys like gdBtnApp / platPick) flashing before the Home screen.
- Quality: x264 default preset faster; REC bitrates 720p30 6000, 720p60 8000, 1080p 8000; extra x264 params (ref, weightp, deblock=-1:-1); browser VP8 stage = 3x bitrate (min 10 Mbps @720p, 18 Mbps @1080p, max 32). One-time settings migration (q50.flag): old veryfast/superfast/ultrafast -> faster, low bitrates raised.
- Latency: MediaRecorder slices 50 ms (SLICE_SEC 0.05), -bufsize = 0.6 x bitrate in low-latency mode, -thread_type slice for the VP8 decoder.

v4.9
----
- Version 4.9.
- Loading screen removed (boot.js, #boot and #bootCss deleted from index.html). The app opens directly on the Home screen (body starts with class hm-open).
- Main window: maximized BEFORE the UI loads and shown only after did-finish-load + UIScale.settle() (uiscale.js), so there is no studio flash and no size jump after opening. 5 s safety timer.
- Home screen CSS is fluid (clamp / vmin) for all screen sizes.

v4.8
----
- Version 4.8.
- ROOT CAUSE of "no app has audio" in the Mixer arrow menu (and of per-app capture capturing nothing): every COM method of the Windows Core Audio interfaces in main.js (MIX_PS) and audiocap.ps1 was declared without [PreserveSig], so the .NET marshaller hid the real HRESULT and IAudioSessionControl2.IsSystemSoundsSession() always returned 0 (= "this is the system-sounds session"). Every session was skipped. All interface methods are now [PreserveSig] and every HRESULT is checked (no default device / no sessions = empty list instead of an error).
- Per-app level on the stream: new helper command G|<base64 "key<TAB>percent" lines> (audiocap.ps1, applied per captured source before the mix). Renderer state: se_apg (key -> 0..100, only values < 100 are stored) next to se_apx (apps muted on the stream). Slider = level on the stream, broadcast icon = mute on stream, speaker icon = Windows mute for you. Per-app capture is switched on whenever any app is muted or below 100 (apNeedNative), and back to "capture everything" when all are back at 100.
- Chrome / Edge / any browser is ONE app (one Windows audio session per exe); the page titles show under its name.
- Cleanup (leftovers of removed systems): stream-info preview card code (kick.js paintInfoPrev), quick mic button (renderMicBtn), unused helpers (modText, chartSvg, parseDur, hkTx, embedSlug, resTxt, plainTxt, myChannelSlug), unused IPC: apps:list / apps:update (a 700 ms timer that nobody listened to), site:show, site:close, mix:stop, kick:predict, kick:dashReload (+ their preload entries), ~270 CSS rules and ~130 texts that nothing referenced anymore.

v4.7
----
- Version 4.7.
- Removed the v4.6 "save the stream as a clip" system completely (main.js: the second ffmpeg output + rec:* handlers; app.js: the dialog; preload.js: the rec* APIs). ffmpeg now has ONE output (Kick). Leftover temp files StreamExtra-rec-*.mkv from v4.6 are deleted at startup.
- Loading screen (renderer\boot.js + #boot / #bootCss in index.html): shown from the very first paint, waits for fonts, the logo, the first paint and Platform.ready, minimum 1.3 s, hard cap 6 s, then fades out.
- Platform persistence (renderer\platform.js): se_platform was already saved, but the Kick UI stayed hidden until the account check finished (several seconds). Now the signed-in state is cached too (se_kin) and the Kick panel shows immediately on start; the real check corrects it afterwards. Platform.ready (promise) tells the loading screen when the state is settled. The Home "Live stream" tile shows a "Kick" badge.
- Device audio detector (app.js, "v4.7: كاشف أصوات الجهاز"): while Desktop audio is in the scene, the mixer helper is polled every ~1.5 s; when an app has been audible for 1.2 s and is not hidden yet, a card offers "Hide from stream" / "Keep in stream" (asked once per app per session). Switch in the arrow menu (se_apdet).
- Instant hide: audiocap.ps1 can start PAUSED (env SE_CAP_PAUSED=1, commands P|1 / P|0) so the slow PowerShell compile happens in advance (cap:warm, when the arrow is opened or an alert appears). cap:stop now pauses the helper instead of killing it (closed after 5 min idle). Hidden apps that are closed stay listed (names saved in se_apxn) so they can be unhidden.
- Limit (Windows): all tabs of one browser share one audio session, so hiding Chrome hides every Chrome site. To separate two sites use two different browsers (e.g. Chrome + Edge).

v4.6
----
- Version 4.6.
- Quality + delay system rebuilt the OBS way (main.js startFfmpeg + streamq.js):
  * x264 now uses OBS-style parameters in ONE -x264-params string: keyint = fps x keyframe seconds, min-keyint = same, scenecut=0, open-gop=0, real CBR (nal-hrd=cbr, force-cfr=1), aq-mode=2. Low-latency mode: -tune zerolatency + bframes=0, rc-lookahead=0, sync-lookahead=0. "Higher quality" mode: bframes=2, b-adapt=1, rc-lookahead=20 (still short, about 0.7 s at 30 fps).
  * FLV/RTMP output has no muxing buffer: -muxdelay 0 -muxpreload 0 (+ flush_packets 1, rtmp_live live).
  * Browser stage (VP8, before ffmpeg) now runs at 2x the stream bitrate (min 7 Mbps for 720p, 12 Mbps for 1080p, max 20 Mbps) so the picture keeps its detail before the final x264 encode.
  * Shorter queues: ffmpeg stdin cap ~3 s (was ~5 s); the frame shedding starts earlier (queue > 0.7 s -> half frames, > 1.8 s -> quarter; browser lag > 0.9 s / 1.8 s) and goes back to full rate once lag < 0.4 s.
- Scene-change sound inside the stream (renderer\sfx.js):
  * When you switch scenes while live (or recording a clip) a soft effect (airy swoosh + two bell notes + low sweep, ~0.7 s) is mixed into the stream so viewers hear it.
  * It is played on a 2nd sound engine bound to the stream mixer's AudioContext and goes to mixer.master -> limiter -> stream. It is NOT sent to your speakers while live, so "Desktop audio" (system loopback) can never pick it up and double it as an echo.
  * Not live: the normal local scene sound is used as before. Switching to the scene that is already selected makes no sound.
  * Settings > General > Sound effects: "Scene-change sound in the stream" (on by default), its level in the stream (default 70%) and a test button (plays it in your headphones only).
- Not changed: Kick limits (1080p, 60 fps, 8000 kbps), the v4.6 stream copy (save as clip), per-app audio.
- Note: the viewer-side delay is also decided by Kick's player: keep Kick's low-latency mode ON in the Creator Dashboard and keep the keyframe interval at 2 s.

v4.5
----
- Version 4.5.
- Delay + quality fix. Root causes found: (1) the app defaulted to 4K / 20 Mbps, but Kick only accepts up to 1080p60 and 8000 kbps (AWS IVS), so higher values are throttled or downscaled: the send queue grows for minutes and the picture does not improve; (2) the send queue to ffmpeg had no limit; (3) when the PC or the upload could not keep up nothing told the user why.
- Now: Kick limits are enforced everywhere (main.js KICK_LIMITS: 1080p, 60 fps, 8000 kbps). 2K/4K removed from the UI; old 4K settings migrate once to 1080p30 / 6000 kbps. Default = 1080p30, veryfast, 6000 kbps CBR.
- Queue cap: ffmpeg's stdin queue is capped (~5 s); above ~1 s / ~2.5 s the browser sheds frames (captureStream(0) + requestFrame) so the VP8 stream stays valid, and goes back to full rate when it catches up.
- Diagnosis toast (every 60 s max): "PC cannot keep up" (system CPU > 85%) or "Internet cannot keep up" (with a suggested bitrate).
- Kick quality check: 30 s / 80 s / 150 s after going live the app reads the viewer playlist (playback_url from kick.com/api/v2/channels/<you>, then the m3u8) and lists the renditions Kick offers (e.g. 1080p60, 720p60, 480p...). If the top rendition is lower than what you send, a message explains why (PC/internet vs. Kick's own ladder).
- Save as clip: ffmpeg writes a 2nd output (-c copy of the browser video, mkv in %TEMP%, no extra encode). When the stream ends a dialog offers to save it as MP4 (H.264 CRF 18, AAC 192k, chosen location) or delete it. Needs free disk (~4-6 GB per hour).
- Better picture: browser stage bitrate 1.6x (was 1.3x), scale filter bicubic instead of lanczos.
- Note: Kick decides which qualities viewers get (they may need some minutes after the stream starts, and may depend on the channel). Best settings: 1080p60 + 8000 kbps CBR + keyframe 2 s, or 1080p30 + 6000 kbps if your PC/upload is weaker.

v4.4
----
- Version 4.4.
- Chat after the stream: the whole chat stays visible when the stream ends (a "Stream ended" line is added and the log is saved immediately, also on app close). It is reset only when a new stream starts (app start, or a new Kick session), including the in-scene chat element.
- Delay fix. The old counter showed ~0.8 s while the real delay could grow past a minute: it only measured ffmpeg's backlog, not the browser stage (VP8 encoding of the 4K canvas) that runs BEFORE ffmpeg. Now: (1) the browser stage lag is measured (MediaRecorder timecode vs. real time) and added to the counter; (2) the browser VP8 stage no longer uses 2x bitrate / 14-24 Mbps floors (now 1.3x, 7-16 Mbps floor, max 40 Mbps) so 4K does not choke; (3) slices are 100 ms instead of 250 ms; (4) ffmpeg: nobuffer + low_delay, small probe/analyze, rc-lookahead=0, flush_packets, smaller queues, rtmp_live; (5) the counter turns orange/red and a warning appears when the delay keeps growing (PC cannot keep up -> lower resolution/bitrate or faster preset).
- Tip for the lowest delay: 1080p/30 or 1080p/60, 6000-8000 kbps CBR, ultrafast, keyframe 2 s, "Low latency" mode, and Kick's low-latency mode on in the Creator Dashboard (viewer-side delay is decided by Kick's player).

v4.3
----
- Version 4.3.
- Per-app desktop audio (audiocap.ps1 + renderer\pcmworklet.js): in the Mixer, Desktop audio arrow -> every app row has a "Hide from stream" button (broadcast icon). Hidden apps (e.g. Discord / Chrome with your friends) are heard by YOU only and never reach the stream, while their window stays visible on the scene. The list is saved (se_apx). When at least one app is hidden, desktop audio switches from "capture everything" to "capture each app separately" (Windows process-loopback API, Windows 10 version 2004+, runs in a small PowerShell helper) and mixes everything except the hidden apps. Stream Extra's own sounds (UI effects, tests) are never captured. If the helper cannot start, desktop audio is NOT opened (it never falls back to capturing everything, so a hidden voice can't leak). System sounds without an app session are not captured in this mode.
- Whole UI scales to the screen (renderer\uiscale.js): automatic factor from the window size (1920x1080 = 100%, laptops smaller, 2K/4K bigger, vertical screens by width) + Settings > General > Interface size (Auto or 70%-200%). Kick chat (webview) follows the same zoom. To remove: delete uiscale.js and its <script> line.
- Stream quality: defaults are now 4K (3840x2160, 30 fps, 20 Mbps CBR, ultrafast, 160 kbps stereo audio); old saved settings are migrated once (flag file q43.flag in %AppData%\StreamExtra). ffmpeg: audio/video sync (aresample async), bigger input/mux queues. Note: Kick itself currently limits ingest (1080p / 8 Mbps); the app sends what you choose, Kick decides what it accepts.

v4.2
----
- Version 4.2.
- Interface sound effects (renderer\sfx.js): synthesized UI sounds (click, toggle, tabs, scene change, add/delete, drag, notifications, errors, go-live / end tones). Heard locally only, never in the stream. Settings > General > Sound effects: on/off, volume, test, and "play while live" (off by default). To remove: delete sfx.js and its <script> line.
- Vertical screen / narrow window layout rebuilt (last block of style.css): preview, controls, Scenes | Sources | Mixer row, then Kick chat + Session. No overlapping panels, no empty gap without Kick.
- Desktop audio now has a menu arrow in the Mixer. Click it to list every app/browser open on the PC (Chrome, Discord, games...) with icon, site/window name and a live meter; raise, lower or mute each one (Windows per-app volume, via a small PowerShell helper that stops by itself after 45 s idle). The change also affects what desktop audio captures for the stream. Windows only; individual browser tabs are one app (Chrome has a single volume for all tabs).

v4.1
----
- Version 4.1.
- Start screen with 3 tiles: Live stream (opens the existing studio), Record a clip (local recording saved as .webm, no Kick needed), Products (coming soon). A "Home" button in the header returns to it (disabled while streaming/recording).

v4.0
----
- Version 4.0.
- Drag & drop layer ordering in the Sources list: press and drag any source up/down; a line shows where it will land, rows animate smoothly, the list auto-scrolls, Esc cancels. Audio rows keep their drag-to-link behaviour.

v3.9
----
- Version 3.9.
- Kick login link works for everyone: the Kick app (Client ID in kick-app.json + encrypted Client Secret in assets\kd.bin, with a backup copy inside main.js) is built in. Users never need to enter keys.
- New source "Kick chat" (Add source > Kick chat, renderer\chatsrc.js): paste the channel link; live chat is drawn on the scene canvas so viewers see it in the stream. Options: font size, background color/opacity, message lifetime, show name. Shows the chat of the channel the app follows (your linked channel). To remove: delete chatsrc.js, its <script> line, and 'chat' from ADD_VISUAL in app.js.
- The installer/updater no longer keeps an old kick-app.json (it used to override the new keys). It is kept only if it contains the user's own clientSecret.

v3.8
----
- Version 3.8.
- Controls panel simplified: Start button + live timer + Settings + Alerts (coming soon).
- Top bar: a single "Get to know the app" button (the other guides are inside its sidebar).
- Mixer (audio) panel is resizable: drag its left/start edge (double-click = default). Size is remembered.
- New Settings > Private (password protected):
  * "Secondary account": separate data profile (scenes, sources, layout, hotkeys, settings, media files). Prepare everything, then "Take copy" -> .sxsync file. "Log out" returns to your own data.
  * "Add copy" (on the main PC): picks a .sxsync file, backs up the current setup, replaces it and refreshes. "Undo" restores the backup.
  * Kick account, stream key and audio devices are never transferred.
  * To remove the feature completely: delete renderer/private.js, its <script> line, the Private tab/pane in index.html and the private:* handlers in main.js/preload.js.

v3.7
----
- Version 3.7.
- Session panel moved under the Controls panel (right column, half/half, resizable divider). Channel page removed from the Kick panel.
- Switching Kick account fully refreshes the Kick panel (chat, log, activity, session, stats, channel).

v3.6
----
- Version 3.6.
- Everything is resizable by dragging dividers (Kick chat width, Controls width, bottom panels height, each bottom panel's width). Double-click a divider = default. Saved: se_w_kick, se_w_side, se_dockh3, se_dock_w3.
- Bigger, more polished Scenes / Sources / Mixer / Session panels.

v3.5
----
- Version 3.5.
- Panels (Scenes / Sources / Mixer / Session) can be swapped by dragging a title bar onto another panel. Only positions change; sizes stay fixed. Order saved (se_dock_order3).
- Controls panel is tall and clear: big timer, big stream button, Kick account card ("Link Kick account" button opens the sign-in link), Settings.
- Kick Client Secret is no longer plain text: it is stored encrypted in app\assets\kd.bin (kick-app.json only has the Client ID). The Link button now lives in Settings -> Kick link. Controls panel is full height. The 4 bottom panels have equal size.
- Kick app keys updated. If the stored Client ID differs from kick-app.json it is replaced (one-time re-link needed). Link is saved in %AppData%\StreamExtra\kick.json and survives restarts.

v3.4
----
- Version 3.4.
- Free layout system removed completely (no drag/resize of panels, no reset/lock buttons). layout.js deleted; the fixed v3.2 layout is back.
- Channel actions fix: options like "Followers only" no longer flip back to off. After each change the app re-reads Kick with a no-cache request, verifies it, and holds the requested state for 25s so stale reads can't undo it. If Kick really refuses, a clear message is shown.
- Kick link wizard (app\renderer\linkgate.js): going live now requires (1) opening the link and approving your Kick account (official OAuth, link can be copied) and (2) entering the stream URL + key (used only to start the stream, stored on this device). Needs Client ID / Secret in app\kick-app.json.

v3.3
----
- Version 3.3.
- Free layout (wide screens): drag any panel by its title bar, resize from any edge/corner. Saved automatically (as fractions of the window). Reset button = default layout, lock button = freeze. Vertical/narrow windows keep the automatic stacked layout.
- Session panel moved next to Scenes (also in the vertical layout). Controls panel is bigger and taller.
- Channel actions: official chat commands (/slow /followonly /subonly /emoteonly) via chat-commands first, settings endpoints as fallback; stats are re-read 1.5s and 5s after a change so the app mirrors Kick. Kick has no official API for chat modes, so this uses your signed-in Kick website session (see the chat diagnostics button if Kick refuses).

v3.2
----
- Version 3.2.
- Channel page rebuilt: small, simple, one single list (one row per option, one switch each, selects appear only when the option is on). Quick presets are one compact row.
- Session page simplified: status + live time + 4 numbers (viewers, followers, subs, peak). Chart and long info table removed.
- Responsive layout reworked for wide AND vertical screens (e.g. 1080x1920 second monitor), laptops and small windows.

v3.1
----
- Version 3.1.
- Deeper, more professional red (day and night themes): palette changed in style.css, updater.js and setup\Setup.cs.
- NEW top-bar buttons (Get to know the app / How to go live / Link Kick / Help). Each opens a full guide panel (app\renderer\guide.js) with steps, illustrations, shortcuts to the right settings page, and a troubleshooting FAQ. Arabic + English.
- Audio mixer redesigned like OBS: dB meter (-60..0, green to -20, yellow to -9, red above), peak marker, fader with a 0 dB notch, live dB readout per source, mute button. The gear / test dialog uses the same strip.
- Hotkeys page simplified: 6 essential actions on top, the rest under "More actions" (collapsed). Saved hotkeys keep working.
- New small IPC (app:openKick) so the guide can open your Kick dashboard in the browser.

v3.0
----
- Version 3.0.
- The "Me / headphones" audio system was REMOVED. Every source now has ONE volume bar (its level on stream) with an icon mute button and a gear. The Windows-volume control for desktop audio and the "headphones" hotkeys were removed too.
- Audio test: one "Test sound" button per source (mixer gear / Properties): you hear the source at the level viewers get, with a dB meter, verdict and advice. Local only: nothing reaches the real stream.
- New mixer design (cards, gradient-filled slider, level verdict chip) and the mute emoji were replaced by SVG icons.
- New lighter red across the whole app (UI, installer and update screen): close to 780B0B but brighter, readable on white and on soft black.

v2.9
----
- Version 2.9.
- Hotkeys page rebuilt: one fixed row per action (start/stop/toggle stream, mic on/off/toggle, headphones hear/mute/toggle, desktop audio on/off/toggle, mute-all, level up/down, scenes, show/hide each item, guides, layout lock) with search and Clear all.
- Audio mixer: two bars per source (Stream / Me), coloured meter with peak marker, live verdict chip (Low / Great / High / Distorting), labeled mute buttons and a Test button on each bar, advice text in the test panel.
- Removed the quick mic and scene buttons from the control panel.
- Top bar: Live/Offline state with timer, viewers and followers beside the app name; Kick badge removed; darker brand red.

v2.7
----
- Version 2.7.
- The "Open apps" system was REMOVED (Add source menu, Settings -> Audio card, mixer buttons). Old scenes drop those items automatically.
- New top bar: brand | Viewers + Followers (with labels) | Kick status | LIVE badge with the stream timer.
- Portrait (vertical screen) layout: preview on top, then the control panel, scenes/sources/mixer, Kick chat and session stacked in one scrolling page. The window follows the screen size and can be narrow (min 520px).
- Control panel: quick Mic mute button and Previous/Next scene buttons with the current scene name.
- Fixed old texts that still talked about the removed "Master" bar.

v2.6
----
- Version 2.6.
- The "Master" strip was REMOVED from the audio mixer (and the master speaker button). Every source has two bars only: "Stream" (what viewers hear) and "Me" (your headphones), saved per scene. Both bars now go up to 200% (desktop audio "Me" = Windows volume, 0-100).
- New test system on every source (mixer row, Properties page and the audio settings window): two buttons.
    * "Test in my headphones": you hear the source at the "Me" level only. Meter = Me level.
    * "Test on stream": you hear what viewers will hear, at the "Stream" level. Meter = Stream level.
  Both are LOCAL: nothing is sent to the real stream (file sources are silenced on the real stream path while testing). A big meter with a dB readout and a red warning when the level clips. Desktop-audio test is blocked while live; other tests are blocked while live if desktop audio is visible (it would re-capture them).
- Peak limiter on the stream path and on your headphones path (no more crackling when you boost).
- YouTube links in "Built-in audio": yt-dlp output is cleaned with ffmpeg into a standard m4a (AAC) and checked to be playable BEFORE the item is added (other MIME types are tried automatically). The sound linked to an image is preloaded, so pressing the play button of the image shows the image and starts the sound at once. If a file cannot play you now get a clear message instead of silence.

v2.5
----
- Version 2.5.
- The ALERTS system was removed completely (alerts window, bell button, alert drawing on the stream, app/renderer/alerts.js and logodata.js).
  The Activity page, follower names and quick buttons (Open profile / Copy name) stay; only the "Replay alert" button is gone.
- Desktop audio: "Test" button plays a built-in sample clip and the meter shows how loud it will be on the STREAM (from the Stream bar + Master).
  It is a separate path: it never reaches the real stream, and it is blocked while you are live.
- Desktop audio: new "Me" bar = your Windows volume (set through a small PowerShell helper, Windows only). Windows loopback capture is taken
  BEFORE the Windows volume, so lowering it lowers only what you hear; the stream keeps the level of the Stream bar. If the Me bar is not shown, the helper could not start.
- Microphone: Test plays your voice at the stream level (meter = level for viewers); Stream + Me bars are also in the Properties page.
- Built-in audio: desktop audio no longer silences your own listening (before, the mixer stopped playing on your speakers whenever desktop audio was on).
  Note: if viewers hear an added sound twice, desktop audio is re-capturing your speakers -> press the speaker button in Master.
- New button "Add sound to this item" (image / video / text ... properties): picks a sound file, links it to the item. Press the play button in the mixer to show the item with the sound.

v2.4 (additions)
----
- Kick settings: the "Channel" box was REMOVED. The channel is taken automatically from the Kick account you log in with.
- Activity page: follower names fixed. Kick often sends the follow WITHOUT a name; now the name is fetched from the Kick panel within a few seconds
  ("Fetching name..." shows meanwhile), merged into the same row (no duplicate rows) and the alert shows the real name (waits max 8 s, then shows without name).
- Activity rows: quick buttons on hover -> Open profile on Kick, Copy name, Replay alert.

v2.4
----
- NEW default follow alert "Stream Extra": animated site LOGO (pulsing glow + orbiting rings) -> "أهلاً وسهلاً" / "Welcome" -> account name. Red like the site. Arabic + English (Templates tab -> Template language).
- NEW "Full-screen clip" mode (Media tab or Build tab -> Video): the video (e.g. an anime clip) plays full screen with its own sound. N seconds before it ends a box with the follower name appears
  (N is adjustable; the box is the same template - remove the logo/welcome in the Build tab to keep the name only). Display time is set to "Auto" automatically.
- Song: added from Media tab or Build tab; plays with the alert on every new follower (together with the video if you add both).
- Build tab: new add buttons -> Site logo, Video, Song. Logo animation: Orbit / Pulse / Float / None.
- Long follower names shrink to fit instead of being cut. Welcome + name appear one after the other.
- Old v2.3 alert settings are converted once to the new design (your image, video, song and custom text are kept).
- New file: app/renderer/logodata.js (the logo embedded so the stream canvas is never blocked).

v2.3
----
- NEW LAYOUT: Kick chat = LEFT column (full height) | preview in the MIDDLE with Scenes - Sources - Mixer under it | Controls + Session = RIGHT column.
  Drag the thin lines between the columns to resize them (double-click = default). The reset button (preview bar) restores everything.
- Follow alert, new "Build" tab (first tab): "Blank template" button, then ADD buttons: Image, Welcome message, Account name, Background.
  Each element is dragged in the preview and resized with the mouse wheel. "Zoom preview" button for fine editing.
- Fonts: Arabic fonts are listed with ARABIC names and each one is shown in its own look (only fonts installed on the PC are listed).
- FIX: the alert now shows for every new Kick follower. Before, if the follow reached the app first from the Kick dashboard page, the real-time event was
  treated as a duplicate and no alert appeared. Follow events without a name also work now. Same person = one alert per 20 minutes.

v2.2
----
- Follow alert: only 4 TEMPLATES now (Kick Classic, Neon, Glass, Gold VIP). Each one works in Arabic AND English:
  Templates tab -> "Template language" (عربي / English) changes the default welcome text and the font list.
- 10+ fonts per language (Arabic list / English list). Each font is previewed in its own look; only fonts installed on the PC are listed.
- TEMPLATE BACKGROUND: two colors (gradient) + opacity, or a background IMAGE (with dimming). Applying a template restores its own background.
- WELCOME MESSAGE and ACCOUNT NAME: size, color, font, weight and position. In the preview: drag to move, mouse wheel to resize.
- The card is now in the CENTER of the screen by default. Drag the card in the preview (snaps to center) or use General tab -> "Template position" (X / Y + Center button).
- Old v2.1 alert settings are converted automatically (card moved to the center once, texts/image/sound/video kept).

v2.1
----
- Follow alert: 11 ready-made TEMPLATES (Kick Classic, Neon, Glass, Violet, Fire, Ocean, Gold VIP, Clean White, Pill, Sunset, Cinema).
  One click applies a template; your image, texts, song and video are kept. Each template has a live thumbnail.
- The WELCOME MESSAGE and the FOLLOWER NAME are now two separate elements: own text / font / weight / size / color / position, both draggable in the preview.
  (Old v2.0 alert settings are converted automatically.)
- SONG: add MP3/WAV/OGG/M4A with volume, start second, fade-out and a Listen button. Plays through the mixer, so it reaches the stream and your speakers.
- VIDEO MP4: add a video with its own sound (song + picture in one clip). It is drawn inside the alert card; duration "Auto" keeps the alert until the video ends.
  Song and video files are stored inside the app (IndexedDB, keys start with "alert_") and are not removed by the asset cleanup.
- Alerts window redesigned: live preview + test name + Play button, tabs (Templates | Texts | Media | Look | General),
  card size, gradient background, border glow, glass effect, moving shine, sparkles, entrance animation (slide / pop / fade), screen-center position.

v2.0
----
- Kick pages (inside the chat) redesigned: ONE tab bar at the top, all buttons side by side:
  Chat | Activity | Moderation | Channel | Info.  (the old bottom bar and the "back to chat" button are gone)
- Channel page is live again (the "coming soon" cover was removed) and grouped in clear categories:
  Quick presets -> Chat access -> Chat options -> Channel options.
- Activity / Moderation pages: tidy toolbar, one-row scrollable filters, clearer stat cards.
- Alerts window redesigned: the left side lists the alert TYPES (Follow alert for now). Click one and ALL its settings are on one page: live preview (drag image / name with the mouse) + General, Image (add / change / remove, size, X/Y), Account name (show, size, color, X/Y) and Card look (border color, background color + opacity).

v1.9
----
- Whole UI re-arranged: big preview + bottom row (Scenes, Sources, Mixer, Session) on one side, and a fixed side column (control panel + full-height Kick chat) on the other. Drag the divider to resize the side column (double-click = default).
- Alerts button moved under the Settings button in the control panel (it was in the Kick header).
- Saved box layout from older versions is reset once to the new default (new keys se_dock_order2 / se_dock_w2 / se_dockh2).

v1.8
----
- Kick panel reorganized: header = name + channel (start) / stats + control buttons (diagnostics, settings, expand) grouped together.
- 4 clear cells at the bottom: Activity, Moderation, Channel, Info (icon + label). A "Chat" button appears in the header when a section is open; tapping the open cell again also returns to chat.
- Alerts system (step 1): a new-follower alert is drawn on the preview AND on the stream. A bell button in the Kick panel header opens Alert settings (on/off, duration, position, label text, test button). Saved in se_kalert; ready for more alert types later.

v1.7
----
- Layout lock button (prevents accidental moves/resizes) next to the reset button; both remembered.
- Includes everything from 1.5/1.6 below (GitHub already had 1.5 and 1.6 without these changes, so users get 1.7).

v1.6
----
- Same files as 1.5 (re-published); superseded by 1.7.

v1.5
----
- Dock boxes (Scenes, Sources, Mixer, Session, Chat) are movable (drag title bar) and resizable (drag edge); layout saved; reset button in the preview bar.
- Restored Activity / Moderation / Channel / Info menus in the Kick panel (from v1.4). Session stays its own dock.

v1.4
----
- Fix: stream could not start ("IO error: End of file"). The stream URL is now corrected automatically (:443/app added, key split if pasted inside the URL) + clearer error message.
- Simpler sign-in: one "Sign in" button; Google/Apple fallback shows only when needed; developer app moved to optional Advanced.

v1.3
----
- New logo everywhere (app header, settings, window icon, desktop shortcut, installer); black edges removed, transparent rounded corners.

v1.1
----
First release.
