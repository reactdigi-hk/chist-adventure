---
name: uiux-edtech-pro
description: High-craft UI/UX design system and auto-evolving workflow for educational, gamified learning, and general web applications. Use whenever creating, redesigning, auditing, or improving web UI/UX, mobile layouts, typography, accessibility, or interactive learning experiences. Automatically updates itself via update_skill whenever the user gives new UI/UX preferences or feedback.
---
# UI/UX EdTech Pro — High-Craft Design & Auto-Evolving Skill

## 1. Auto-Evolving User Preferences Loop (CRITICAL)
Whenever the user shares any new UI/UX preference, immediately apply it AND call `update_skill` on `uiux-edtech-pro` to record it under Section 7.

## 2. Information Architecture, Progressive Onboarding & Decluttered Front Page
- **Kid-First Minimalist Front Page (Progressive Disclosure)**: Never dump stats grids, 7-day schedules, badge walls, daily quest checklists, and multiple secondary buttons all at once on the front page. Show ONLY:
  1. One ultra-focused "Next Step" hero card with **1 single primary green CTA** and a compact progress pill.
  2. The clean Duolingo-style stepping-stone quest trail (tap any stone to open a focused Stage Launch Modal).
  3. A **collapsed-by-default "🧰 更多工具與計劃" drawer** tucking away secondary/advanced tools (Hero Gallery, Mini-Games, Boss Battle, Daily Quests, 4 Metrics, 7-Day Plan, Badges).
- **Interactive 3-Step First-Visit Onboarding + Contextual Coach Tips**: Guide children gently on first launch (Step 1: Meet mascot & sample heroic male voice + pick language/speed → Step 2: 3-step visual roadmap → Step 3: One-tap launch into Stage 1), plus dismissible 1-line coach tips inside Guided Study and Flashcards when first visited, and a replay button (`🧭 新手帶路`) in Settings.
- **Calm 2-Action Top Bar**: Keep only 2 calm actions on the top bar (`⏱️ 計時`, `⚙️ 設定`), tucking Cloud Sync, Reminders, Display, and Onboarding replay inside a responsive wrapped-tab Settings modal.
- Every interactive button must provide instant visible feedback (modal, state change, or toast)—never silently `disabled` without explanation.

## 3. Duolingo Lively Gamified Aesthetic & Eye-Care Typography
- Tactile 3D chunky pressable buttons (`border-bottom: 4px solid ...` depressing on active).
- Vibrant high-contrast palette: Feather Green (`#58cc02` / `#46a302`), Sky Blue (`#1cb0f6` / `#1899d6`), Sun Gold (`#ff9600` / `#ffc800`), Friendly Coral (`#ff4b4b`), clean `#f7f9fc` light canvas & `#131f24` dark canvas.
- Glossy progress bars; 3-tier dynamic font scaling (`標準 / 大字 / 特大`, defaulting to `large`).

## 4. Visual Gamification, Superhero Character-Dialogue Storytelling & Learning Flow
- **Superhero-Fused Character-Dialogue Theater (`🎭 人物對話小劇場`)**: Open lessons with friendly left/right comic speech-bubble dialogues featuring **original comic-book superhero-fused character portraits** (lightweight WebP assets + hero archetype memory badges, progressive tap-to-reveal + continuous multi-voice drama playback) so children grasp concepts and form unforgettable visual memory hooks.
- Duolingo-style colorful Era Unit banners + zigzag 3D circular stepping-stone quest trail that immediately opens a Stage Launch Modal on tap.
- Positive education growth-mindset feedback, Daily Streak, 3 Daily Quests + Chest, Companion Avatars.

## 5. Multisensory Voice & Habit-Forming Ergonomics
- **Heroic Multi-Voice Neural TTS + Fast Speeds**: Prefer server-side neural MP3 TTS (with automatic fallback) for rock-solid cross-device Cantonese (`zh-HK`) & Mandarin (`zh-TW`/`zh-CN`) playback, featuring distinct character voices—especially multiple **heroic male voice tones** (Emperor deep bass, Warlord fierce baritone, Sage steady mentor, General passionate hero, Leader bright charismatic) for Chinese History, snappy default speed (`1.2x`) with fast tiers up to `1.8x`, and a one-tap speed toggle on the live `#speech-strip` bar.
- Persistent Focus Timer, Ebbinghaus due-review badges, `.ics` calendar reminder, parent WhatsApp encouragement copy.

## 6. Mandatory Visual QA Checklist
- Run `npm test` and inspect Desktop (~1280px) & Mobile (~390px) viewports in browser before deploying, plus verify live `/api/tts` audio after Vercel deployment.

## 7. User Preferences & Learned Rules
- **Visual Style (User Favorite)**: **Duolingo 活潑遊戲風** — vibrant Feather Green (`#58cc02`) + Sky Blue (`#1cb0f6`) + Sun Gold (`#ff9600`), tactile 3D chunky pressable buttons, glossy progress bars, colorful unit banners, zigzag stepping-stone quest trail with instant Stage Launch Modal.
- **Minimalist Front Page & Step-by-Step Onboarding (User Request)**: **頭版必須簡潔清晰、避免資訊過載；設置 3 步互動 Onboarding 一步步引入功能，非重點按鈕與進階區塊（任務、計劃表、徽章、圖鑑、小遊戲、雲端同步等）預設收起**，讓小朋友一眼就知道第一步應該按哪裡。
- **Pedagogical Format & Visual Memory Hooks (User Request)**: **超級英雄漫畫風人物對話講解（Superhero-Fused Character Dialogue Storytelling）** — use original comic-book superhero-styled character portraits combined with historical/subject figures inside left/right comic speech bubbles (progressive reveal + multi-voice drama playback) to create vivid visual memory anchors for children.
- **Character Voices & Faster Speech Speed (User Request)**: **更快的語速（預設 1.2x，支援 1.4x／1.6x／1.8x 極速＋一鍵切換）＋ 多位英雄男聲聲調** — for Chinese History and heroic storytelling, give different characters distinct voices, especially heroic male voice tones (帝王低沉男聲、霸王剛猛男聲、宗師沉穩男聲、名將英氣男聲、領袖爽朗男聲) with Cantonese (`zh-HK-WanLungNeural`) and Mandarin male neural voices, plus live `#speech-strip` playback indicator.
- **Language & Tone**: Traditional Chinese (Hong Kong phrasing, warm positive-education tone).
- **Typography**: Larger default text (`large`) with easy user-selectable font sizes (`標準 / 大字 / 特大`).
- **Focus & Return Habits**: Built-in focus timer + return-to-review reminders (`.ics` daily calendar, forgetting-curve prompts, parent encouragement sharing).
- **Motivation**: Positive education framing, gamified progression, daily micro-goals, and mistake-recovery reinforcement.
