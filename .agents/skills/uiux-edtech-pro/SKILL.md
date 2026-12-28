---
name: uiux-edtech-pro
description: High-craft UI/UX design system and auto-evolving workflow for educational, gamified learning, and general web applications. Use whenever creating, redesigning, auditing, or improving web UI/UX, mobile layouts, typography, accessibility, or interactive learning experiences. Automatically updates itself via update_skill whenever the user gives new UI/UX preferences or feedback.
---
# UI/UX EdTech Pro — High-Craft Design & Auto-Evolving Skill

## 1. Auto-Evolving User Preferences Loop (CRITICAL)
Whenever the user shares any new UI/UX preference, immediately apply it AND call `update_skill` on `uiux-edtech-pro` to record it under Section 7.

## 2. Information Architecture & Uncluttered Navigation
- Calm 3-action top header; fixed 5-tab mobile bottom nav (`< 768px`) and segmented desktop top nav (`>= 768px`).
- One clear Primary CTA per card; zero over-nested cards.

## 3. Duolingo Lively Gamified Aesthetic & Eye-Care Typography
- Tactile 3D chunky pressable buttons (`border-bottom: 4px solid ...` depressing on active).
- Vibrant high-contrast palette: Feather Green (`#58cc02` / `#46a302`), Sky Blue (`#1cb0f6` / `#1899d6`), Sun Gold (`#ff9600` / `#ffc800`), Friendly Coral (`#ff4b4b`), clean `#f7f9fc` light canvas & `#131f24` dark canvas.
- Glossy progress bars; 3-tier dynamic font scaling (`標準 / 大字 / 特大`, defaulting to `large`).

## 4. Visual Gamification, Character-Dialogue Storytelling & Learning Flow
- **Character-Dialogue Explanation Theater (`🎭 人物對話小劇場`)**: Open lessons with friendly left/right character speech-bubble dialogues (progressive tap-to-reveal + continuous voice drama playback with character pitch variation) so children grasp concepts effortlessly before reading bullet summaries.
- Duolingo-style colorful Era Unit banners + zigzag 3D circular stepping-stone quest trail with bouncing "開始挑戰！" callout bubble + Focused Stage Action Card.
- Positive education growth-mindset feedback, Daily Streak, 3 Daily Quests + Chest, Companion Avatars.

## 5. Multisensory & Habit-Forming Ergonomics
- Web Speech API Cantonese/Mandarin read-aloud, persistent Focus Timer, Ebbinghaus due-review badges, `.ics` calendar reminder, parent WhatsApp encouragement copy.

## 6. Mandatory Visual QA Checklist
- Run `npm test` and inspect Desktop (~1280px) & Mobile (~390px) viewports in browser before deploying.

## 7. User Preferences & Learned Rules
- **Visual Style (User Favorite)**: **Duolingo 活潑遊戲風** — vibrant Feather Green (`#58cc02`) + Sky Blue (`#1cb0f6`) + Sun Gold (`#ffc800`), tactile 3D chunky pressable buttons, glossy progress bars, colorful unit banners, zigzag stepping-stone quest trail.
- **Pedagogical Format (User Request)**: **人物對話講解（Character Dialogue Storytelling）** — explain key concepts through friendly left/right character speech-bubble dialogues (progressive tap-to-reveal + continuous voice drama playback) before bullet notes so children understand effortlessly.
- **Language & Tone**: Traditional Chinese (Hong Kong phrasing, warm positive-education tone).
- **Typography**: Larger default text (`large`) with easy user-selectable font sizes (`標準 / 大字 / 特大`).
- **Multisensory Memory**: Text-to-speech read-aloud (Cantonese default + Mandarin option).
- **Focus & Return Habits**: Built-in focus timer + return-to-review reminders (`.ics` daily calendar, forgetting-curve prompts, parent encouragement sharing).
- **Motivation**: Positive education framing, gamified progression, daily micro-goals, and mistake-recovery reinforcement.
