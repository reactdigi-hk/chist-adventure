---
name: uiux-edtech-pro
description: High-craft UI/UX design system and auto-evolving workflow for educational, gamified learning, and general web applications. Use whenever creating, redesigning, auditing, or improving web UI/UX, mobile layouts, typography, accessibility, or interactive learning experiences. Automatically updates itself via update_skill whenever the user gives new UI/UX preferences or feedback.
---
# UI/UX EdTech Pro — High-Craft Design & Auto-Evolving Skill

Use this skill whenever designing, building, or polishing the UI/UX of a web application—especially gamified learning apps, study platforms, dashboards, and mobile-first tools for Hong Kong / Traditional Chinese learners and families.

## 1. Auto-Evolving User Preferences Loop (CRITICAL)

Whenever the user provides **any new UI/UX preference, design feedback, visual taste, or behavioral rule**:

1. Apply the requested improvement to the active codebase immediately.
2. Call `update_skill` on `uiux-edtech-pro` to record the new rule cleanly under **Section 7: User Preferences & Learned Rules** below.
3. Briefly confirm to the user that the preference has been saved into `uiux-edtech-pro` so future updates and projects will follow it automatically.

## 2. Information Architecture & Uncluttered Navigation

- **Calm, Low-Noise Top Bar**: Keep the top bar focused on Brand/Avatar + essential status (Rank, XP, Streak) on the left and at most **3–4 clean actions** on the right (Focus Timer, Display/Audio/Reminder Settings Drawer, Cloud Sync).
- **Mobile-First Bottom Navigation (`< 768px`)**: Fixed, thumb-friendly Bottom Navigation Bar (`height >= 60px`, respecting `env(safe-area-inset-bottom)`) with clear icon + short 2-character Chinese label and count badge. Desktop (`>= 768px`) uses a clean top pill navigation bar.
- **One Primary CTA per Card** and **Zero Over-Nested Cards**.

## 3. Eye-Care Typography & Color System

- **Dynamic 3-Tier Font Scaling** (`標準 / 大字 / 特大`, defaulting to `large`).
- **Warm Eye-Care Light Mode + Calm Dark Mode** with WCAG AA contrast (`>= 4.5:1`) and `44px–52px` touch targets.

## 4. Visual Gamification & Learning Flow

- **Visual SVG Quest Trail** with glowing milestone medallions + interactive stage preview card.
- **Progressive Disclosure** in study mode (step-by-step cards, active recall cloze masking, micro-checks).
- **Positive Education & Growth Mindset** feedback, Daily Streak, 3 Daily Quests + Celebration Chest, and Companion Avatars.

## 5. Multisensory & Habit-Forming Ergonomics

- **Built-In Free Voice Read-Aloud (Web Speech API)** supporting Cantonese (`zh-HK`) and Mandarin (`zh-TW`) with speed control.
- **Persistent Focus Timer** (`5 / 10 / 15 / 25 min`) and **Return-to-Review Reminders** (Ebbinghaus badges, `.ics` daily calendar file, parent WhatsApp encouragement message).

## 6. Mandatory Visual QA Checklist

- Verify automated tests and inspect both Desktop (~1280px) and Mobile (~390px) viewports in browser before deploying.

## 7. User Preferences & Learned Rules

- **Language & Tone**: Traditional Chinese (Hong Kong phrasing, warm positive-education tone).
- **Typography**: Larger default text (`large`) with user-selectable font sizes (`標準 / 大字 / 特大`).
- **Multisensory Memory**: Text-to-speech read-aloud (Cantonese default + Mandarin option).
- **Focus & Return Habits**: Built-in focus timer + return-to-review reminders (`.ics` daily calendar, forgetting-curve prompts, parent encouragement sharing).
- **Motivation**: Positive education framing, gamified progression, daily micro-goals, and mistake-recovery reinforcement.
