<div align="center">

# 🌻 CommonGround

### *Find your people, not just hobbies.*

[![React](https://img.shields.io/badge/React-19.2-61DAFB?style=flat-square&logo=react&logoColor=white)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-8.2-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev)
[![Framer Motion](https://img.shields.io/badge/Framer_Motion-13-FF0055?style=flat-square&logo=framer&logoColor=white)](https://www.framer.com/motion/)
[![License](https://img.shields.io/badge/License-MIT-FFD43B?style=flat-square)](LICENSE)

**A hobby discovery and community platform for college students and young adults.**

Not a social network. Not an infinite feed.
The place you walk into when you think — *"I want to try something new."*

[🚀 Live Demo](https://common-ground-tau-seven.vercel.app) · [📖 Documentation](#-design-philosophy) · [⚡ Quick Start](#-quick-start)

---

</div>

## 🧭 The Core Loop

> Every feature in CommonGround supports one journey:

```mermaid
flowchart LR
    A["🔍 Discover"] --> B["💡 Interest"]
    B --> C["👥 Community"]
    C --> D["🎯 Participation"]
    D --> E["🤝 People"]

    style A fill:#FFD43B,stroke:#191919,stroke-width:2px,color:#111
    style B fill:#4D7CFE,stroke:#191919,stroke-width:2px,color:#fff
    style C fill:#5BCB77,stroke:#191919,stroke-width:2px,color:#111
    style D fill:#FF72B6,stroke:#191919,stroke-width:2px,color:#111
    style E fill:#9B72FF,stroke:#191919,stroke-width:2px,color:#fff
```

```
"I don't know what I'm interested in."
         ↓
"I found something interesting."
         ↓
"Oh, other people like this too."
         ↓
"These people are doing interesting things."
         ↓
"I want to participate."
```

---

## 🗺️ Pages & Routes

CommonGround has **15 pages**, each with its own responsive CSS:

| Route | Page | What It Does |
|:------|:-----|:-------------|
| `/` | **Landing** | Hero with interactive sunflower mascot, animated checkerboard, hobby cloud, text loop ribbon, community showcase |
| `/discover` | **Discover** | The 30-second hobby quiz: a pile of 12 hobby cards. Swipe, tap or use ← → to keep or skip; U undoes. Picks land in your hobbies |
| `/ground` | **Ground** | Your home: posts from communities you've joined, your week of events, your communities, people like you, and the notification bell |
| `/explore` | **Explore** | Search hobbies and communities, pick-your-vibe quiz, trending hobbies, and every community with a Join button |
| `/community/:id` | **Community** | Community hub — posts with replies, the people who've joined, related hobbies, and a **Resources** tab of PDF guides and YouTube playlists that members can add to |
| `/events` | **Events** | Browse, filter, and RSVP to upcoming workshops, meetups, and online events |
| `/events/create` | **Host an Event** | Pitch a workshop, meetup or online session with a poster and a live preview card; it goes to an admin for approval |
| `/create` | **Create Post** | Discussions, questions, ideas and projects with a photo/video, poll, event or link |
| `/profile` | **Profile** | Your picture, cover, bio, hobbies, communities, posts, saved posts, the people you follow, and settings (your private sign-up details, password, log out and delete account) |
| `/profile/my-events` | **My Hosted Events** | The events you've pitched: pending, approved or rejected, with the admin's feedback and a way to resubmit |
| `/people/:id` | **Person** | Anyone else's profile: their hobbies (with the ones you share marked), posts, communities, follower counts, what you have in common, and a Follow button. Opens when you click a name or picture anywhere in the app |
| `/signup` | **Sign up** | Four quick steps: name, age, email and password; hobbies; workshops and when you're free; what you're looking for, city and a short intro |
| `/login` | **Log in** | Email and password, or an emailed sign-in link if you've forgotten it |
| `/admin/login` | **Admin Log In** | Entry to event review (prototype: any email gets in for now) |
| `/admin/events` | **Event Review** | Approve pitched events so they go live on Events, or reject them with feedback for the host |

Old links keep working: `/onboarding` goes to `/discover`, and `/ground?tab=discover` goes to `/explore`.

> **Hosted events are a prototype.** Pitched events, their approval status and their RSVPs live in this browser (`src/services/eventService.js`, on `localStorage`), so an admin only sees events pitched in the same browser. The service is shaped so it can move to Supabase without changing the pages.

---

## ✨ Key Features

<table>
<tr>
<td width="50%">

### 🃏 Hobby Swipe Deck
A pile of hobby cards in the poster style of the rest of the site. Drag, flick, tap or use the arrow keys; cards tilt as you drag, fly off the way you sent them, and the next one springs forward. Undo brings a card back from the side it left.

### 🌻 Living Sunflower Mascot
SVG character with cursor-tracking eyes (spring-based), random idle blinking, click reactions, and button awareness.

### ♟️ Interactive Checkerboard
240 DOM tiles that react to cursor proximity — tiles push away, flash accent colours, and smoothly transition via `requestAnimationFrame`.

</td>
<td width="50%">

### 🌓 Dark / Light Mode
Full theme support via `[data-theme]` attribute with CSS custom properties. Persisted in `localStorage`. Smooth transitions.

### 📱 Fully Responsive
10+ breakpoints from 1440px → 360px, with a bottom dock nav on phones. Every page is checked at 390px and 360px, signed in and out: nothing scrolls sideways or gets cut off. On phones, rows that would scroll sideways (profile stats and tabs) become grids, long hobby names shrink to fit their tiles, and the landing page's scroll-stacked steps become a plain list.

### 🎭 Hand-Drawn Personality
Doodles, sunflowers, smileys, stickers and a Caveat handwritten font layer — all on top of a Swiss-clean grid structure.

### 💬 Replies, Saves, Follows & Live Notifications
Reply to any post, bookmark posts for later, click anyone's name or picture to see their profile, follow people who share your hobbies, and get a notification (with a toast) the moment someone replies, likes your post or follows you.

### 🪪 Real Accounts
Sign up in four short steps (name, age, hobbies, workshops, when you're free, what you're after) and it all lands in your profile. Your age and event preferences stay private to you; edit them any time in Settings.

### 📚 Community Resources
Every community has a Resources tab: curated starter PDFs and YouTube playlists, filterable by topic and type. Members can add their own (PDFs up to 15 MB, or a playlist link) and edit or remove what they added.

### 🗓️ Host an Event
Pitch an event with a poster and see the card it will become as you type. Admins approve it onto the Events page or send it back with feedback, and you track it all under My Hosted Events.

</td>
</tr>
</table>

---

## 🎨 Design Philosophy

> **"Keep the structure Swiss-clean. Make the personality hand-drawn."**

```
BLACK AND WHITE CREATE THE WORLD.
COLOR MARKS WHAT MATTERS.
IMPERFECTION MAKES IT HUMAN.
```

### Color System

```
 Light Mode                              Dark Mode
 ─────────────────────────────           ─────────────────────────────
 Background   #F7F6F2  ░░░░░░           Background   #0D0D0D  ██████
 Surface      #FFFFFF  ░░░░░░           Surface      #171717  ██████
 Text         #111111  ██████           Text         #F7F6F2  ░░░░░░
 Muted        #6F6F6A  ▓▓▓▓▓▓           Muted        #A6A49D  ▓▓▓▓▓▓
 Border       #191919  ██████           Border       #F7F6F2  ░░░░░░
```

### Accent Palette (~10–15% of the UI)

```
 Yellow  ■ #FFD43B    Blue  ■ #4D7CFE    Pink    ■ #FF72B6
 Red     ■ #FF5C5C    Green ■ #5BCB77    Orange  ■ #FF914D
 Purple  ■ #9B72FF
```

### Visual Motifs

| Motif | Meaning | Used In |
|:------|:--------|:--------|
| ♟️ **Chessboard** | Common ground — different things meeting | Hero backgrounds, section headers, page canvases |
| 🌻 **Sunflower** | Discovery & growth | Mascot, Discover completion, navbar, community joins |
| 😊 **Smileys** | Human warmth | Empty states, success moments, reactions |
| ✏️ **Doodles** | Playful imperfection | Sketch arrows, hand-drawn shapes, annotations |

---

## 🏗️ Architecture

```mermaid
graph TB
    subgraph Pages["📄 Pages (15 Routes)"]
        Landing["Landing"]
        Discover["Discover"]
        Ground["Ground"]
        Explore["Explore"]
        Community["Community/:id"]
        Events["Events + Host an Event"]
        CreatePost["Create Post"]
        Profile["Profile + My Hosted Events"]
        Person["Person/:id"]
        Auth["Sign up / Log in"]
        Admin["Admin log in + Event Review"]
    end

    subgraph Components["🧩 Components"]
        Layout["Layout: Navbar, Footer, PageCanvas, ChannelCurtain"]
        Common["Common: Button, InterestTag, Sunflower, Ticker, Toasts..."]
        Feed["Feed: PostCard, Replies"]
        CommunityC["Community: ResourcesSection, ResourceCard, AddResourceModal"]
        People["People: PersonRow, FollowButton, NotificationBell"]
        ProfileC["Profile: ProfileHeader, ProfileStats, ConnectionsCard..."]
        DiscoverC["Discover: HobbyCard (drag, flick, fly-out)"]
    end

    subgraph Engine["⚡ Engine"]
        FM["Framer Motion — Gestures, springs, layout"]
        GSAP["GSAP — Complex timeline animations"]
        Lenis["Lenis — Smooth scrolling"]
        Router["React Router — Client-side routing"]
    end

    subgraph Data["💾 Data Layer"]
        AppData["AppDataContext — catalogue, joins, likes, saves, RSVPs, posts, replies"]
        Social["SocialContext — people, follows, live notifications"]
        Services["Services — resourceService (Supabase), eventService (this browser)"]
        Backend["Supabase (or demo mode: sample data + localStorage)"]
    end

    Pages --> Components
    Pages --> Engine
    Pages --> Data

    style Pages fill:#4D7CFE,stroke:#191919,stroke-width:2px,color:#fff
    style Components fill:#FFD43B,stroke:#191919,stroke-width:2px,color:#111
    style Engine fill:#9B72FF,stroke:#191919,stroke-width:2px,color:#fff
    style Data fill:#5BCB77,stroke:#191919,stroke-width:2px,color:#111
```

---

## 📁 Project Structure

```
common-ground/
├── index.html                      # Entry HTML — meta, fonts, favicon
├── package.json                    # Dependencies & scripts
├── vite.config.js                  # Vite build config
├── scripts/generate-seed.mjs       # Builds supabase/seed.sql from src/data
├── supabase/
│   ├── migrations/                 # Tables, triggers, row-level security, storage, realtime
│   ├── seed.sql                    # Sample hobbies, communities, events and posts
│   └── seed_resources.sql          # Curated starter resources for each community
│
└── src/
    ├── main.jsx                    # React DOM entry point
    ├── App.jsx                     # Providers + BrowserRouter + Routes
    ├── index.css                   # 🎨 Global design tokens & CSS reset
    │
    ├── animations/variants.js      # Shared Framer Motion presets
    │
    ├── components/
    │   ├── auth/
    │   │   ├── LoginForm.jsx       # Email + password, or an emailed sign-in link
    │   │   ├── SignInDialog.jsx    # Log-in dialog when something needs an account
    │   │   ├── AuthButtons.jsx     # "Log in" / "Join free" in page headers
    │   │   ├── AuthShell.jsx       # The page around /signup and /login
    │   │   └── Choices.jsx         # Chips and option cards on real inputs
    │   ├── common/                 # ♻️ Buttons, tags, sunflowers, tickers, toasts, confetti…
    │   ├── community/
    │   │   ├── ResourcesSection.jsx # The Resources tab: filters, list, add/edit/delete
    │   │   ├── ResourceCard.jsx    # One PDF or playlist
    │   │   └── AddResourceModal.jsx # Upload a PDF or paste a playlist link
    │   ├── discover/HobbyCard.jsx  # One draggable card in the Discover pile
    │   ├── feed/
    │   │   ├── PostCard.jsx        # One post: like, reply, save, delete your own
    │   │   └── Replies.jsx         # The reply thread under a post
    │   ├── landing/                # Landing page sections
    │   ├── layout/                 # Navbar dock, Footer, PageCanvas, ScrollToTop, ChannelCurtain
    │   ├── people/
    │   │   ├── PersonRow.jsx       # A person in a list, with Follow; opens their profile
    │   │   ├── PeopleLikeYou.jsx   # People who share your hobbies
    │   │   ├── FollowButton.jsx
    │   │   ├── PersonAvatar.jsx
    │   │   └── NotificationBell.jsx # Unread badge + live notifications panel
    │   └── profile/                # ProfileHeader, ProfileStats, ProfileTabs, HobbiesCard,
    │                               # PostsCard, CommunitiesCard (shared with Person),
    │                               # ConnectionsCard, ShareVibeCard, ProfileCompletionCard,
    │                               # MemberDetails, PasswordSection, DeleteAccount (Settings)
    │
    ├── context/
    │   ├── AuthContext.jsx         # Session, sign up, log in, password, log-in dialog
    │   ├── AppDataContext.jsx      # Catalogue and everything you do with it
    │   └── SocialContext.jsx       # Follows, people, notifications
    │
    ├── data/                       # 📊 Sample data (demo mode + seed source)
    │   ├── hobbies.js, communities.js, posts.js, events.js
    │   ├── users.js                # Names on the sample posts
    │   ├── vibes.js, art.js        # Explore's vibe quiz and sticker art
    │   ├── signup.js               # Sign-up choices (workshops, availability…)
    │   ├── resources.js            # Starter resources (demo mode + seed source)
    │   ├── discoverDeck.js         # The 12 Discover cards and their reaction notes
    │   └── profileData.js          # Editable profile fields
    │
    ├── hooks/
    │   ├── useProfile.js           # Your profile, picture and cover uploads
    │   ├── useMemberDetails.js     # Your private sign-up details
    │   └── useTheme.js             # Theme + localStorage + DOM sync
    │
    ├── lib/                        # supabase client, toast, format, images, celebrate…
    │
    ├── services/
    │   ├── resourceService.js      # Community resources: Supabase reads/writes, PDF and link checks
    │   └── eventService.js         # Hosted events and admin review (in this browser for now)
    │
    └── pages/                      # 📄 Landing, Discover, Ground, Explore, Community,
                                    #    Events, CreateEvent, MyHostedEvents, AdminLogin,
                                    #    AdminEvents, CreatePost, Profile, Person, SignUp,
                                    #    LogIn, NotFound
```

---

## 🔧 Tech Stack

| Layer | Technology | Version | Purpose |
|:------|:-----------|:--------|:--------|
| **Framework** | React | 19.2 | UI components & state management |
| **Build Tool** | Vite | 8.2 | Lightning-fast HMR & bundling |
| **Routing** | React Router | 7.18 | Client-side navigation with dynamic routes |
| **Animation** | Framer Motion | 13.0 | Gesture physics, springs, layout animations |
| **Animation** | GSAP | 3.15 | Complex timeline animations (TextLoop) |
| **Scrolling** | Lenis | 1.3 | Smooth scroll on desktop views (Profile, landing step cards) |
| **Icons** | Lucide React | 1.28 | Clean, consistent icon set |
| **Fonts** | Inter + Caveat | — | Swiss typography + hand-drawn accents |
| **Backend** | Supabase | 2.120 | Postgres, auth, storage, realtime |
| **Linting** | oxlint | 1.75 | Fast Rust-based linter |

---

## 🔄 Hobby Swipe — State Machine

```mermaid
stateDiagram-v2
    [*] --> Idle: Deck Loaded

    Idle --> Dragging: Pointer Down
    Dragging --> Idle: Released short of a swipe (springs back)

    Dragging --> SwipedRight: Right > 110px, fast, or a quick flick
    Dragging --> SwipedLeft: Left > 110px, fast, or a quick flick
    Idle --> SwipedRight: Into it button or →
    Idle --> SwipedLeft: Skip button or ←

    SwipedRight --> SaveInterest: Add to your hobbies
    SwipedLeft --> NextCard: Skip

    SaveInterest --> NextCard: Advance
    NextCard --> Idle: Cards remaining
    NextCard --> Idle: Undo (U) brings the last card back
    NextCard --> Complete: Deck finished

    Complete --> Ground: See your Ground
    Complete --> Idle: Start over
```

---

## ⚖️ How We're Different

```mermaid
quadrantChart
    title Where CommonGround Sits
    x-axis "Low Community Intent" --> "High Community Intent"
    y-axis "Vanity Metrics" --> "Shared Interests"
    quadrant-1 "CommonGround Zone"
    quadrant-2 "Content Consumption"
    quadrant-3 "Broadcast Noise"
    quadrant-4 "Discussion Boards"
    "Instagram": [0.2, 0.85]
    "TikTok": [0.15, 0.95]
    "Reddit": [0.65, 0.35]
    "Discord": [0.55, 0.45]
    "Meetup": [0.75, 0.6]
    "CommonGround": [0.88, 0.92]
```

| | Instagram | Reddit | Discord | **CommonGround** |
|:--|:----------|:-------|:--------|:-----------------|
| Core unit | Post | Thread | Chat | **Interest** |
| Discovery | Algorithm | Subreddits | Servers | **Hobby swiping** |
| Identity | Followers | Karma | Roles | **What you enjoy** |
| Goal | Engagement | Discussion | Conversation | **Participation → People** |

---

## 📊 Hobby Categories

```
Creative      ████████████████████  7   Photography, Pottery, Film, Drawing,
                                        Writing, Fashion, Calligraphy
Fitness       █████████             3   Running, Bouldering, Cycling
Lifestyle     ██████                2   Cooking, Gardening
Music         ████                  1   Guitar
Tech          ████                  1   AI & Machine Learning
Performance   ████                  1   Dance
Strategy      ████                  1   Chess
Entertainment ████                  1   Gaming
Making        ████                  1   Woodworking
Science       ████                  1   Astronomy
Sports        ████                  1   Skateboarding
─────────────────────────────────────────────
Total                              20   hobbies across 11 categories
```

---

## ⚡ Quick Start

```bash
# Clone
git clone https://github.com/KhushiBagga20/Common-Ground.git
cd Common-Ground

# Install
npm install

# Dev server (localhost:5173)
npm run dev

# Production build
npm run build

# Preview production build
npm run preview

# Lint
npm run lint
```

---

## 🗄️ Backend (Supabase)

The app runs in **demo mode** out of the box: sample data, with your joins, likes, saves, RSVPs, posts, replies and profile picture kept in this browser. Accounts, following people and notifications need Supabase, so they only appear once it's connected.

1. **Create a project** at [supabase.com](https://supabase.com).
2. **Create the tables.** In the dashboard's SQL Editor, run every file in [`supabase/migrations`](supabase/migrations) in name order, then [`supabase/seed.sql`](supabase/seed.sql) and [`supabase/seed_resources.sql`](supabase/seed_resources.sql). If you use the Supabase CLI, `supabase db push` and `supabase db reset` do the same.
3. **Set up sign-up.** Under Authentication → URL Configuration, set the Site URL to your deployed URL and add `http://localhost:5173/**` and `https://<your-site>/**` to Redirect URLs, so email links come back to the app. Then choose how new accounts start:
   - **Straight in:** Authentication → Sign In / Providers → Email → turn off **Confirm email**. Sign-up logs people in immediately.
   - **Confirm by email:** leave it on, and add your own SMTP under Authentication → Emails. Supabase's built-in email only reaches your project's team and sends a few an hour.
4. **Add your keys.** Copy `.env.example` to `.env.local` and fill in the project URL and anon key from Project Settings → API. Restart `npm run dev`. On Vercel, add the same two variables under Project Settings → Environment Variables, then redeploy: Vite bakes them in at build time, so a deploy made before they existed stays in demo mode. [`vercel.json`](vercel.json) sends every path to the app, so links like `/profile` and email sign-in links work on a fresh load.

| What | Where it lives |
|:-----|:---------------|
| Hobbies, communities, events, posts, replies | public tables, readable by anyone |
| Your profile (name, bio, city, picture, hobbies) | `profiles` — one row per account, filled in from the sign-up page |
| Your sign-up details (age, workshops, formats, availability, goals, email opt-in) | `member_details` — private: only you can read or edit yours |
| Joins, follows | `community_members`, `follows` — public, but only you can add or remove yours |
| Likes, saves, RSVPs | `post_likes`, `saved_posts`, `event_rsvps` — only you can see or change yours |
| Notifications | `notifications` — written by the database when someone replies, likes or follows; only you can read yours |
| Community resources (PDF guides, YouTube playlists) | `community_resources` — readable on public communities; members add their own; whoever added one, or a community admin, can edit or delete it |
| Private communities, community admins | `communities.is_private` and `community_members.role` (`member` or `admin`) — everyone joins as a member; only the database can make someone an admin |
| Pictures | public Storage buckets `post-media` and `avatars`, under your user id |
| Resource PDFs | private Storage bucket `community-resources` (PDF only, 15 MB max), under `<community>/<your user id>/`, readable by the same people who can see that community's resources |

Deleting your account (Profile → Settings) removes your pictures from Storage, then calls `delete_my_account()`, which deletes your login and, with it, everything above that's yours. Resources you added stay up for the community, credited to "Former member".

Member, post, like, reply and interested counts start at zero and are kept by database triggers. Row-level security means people can only write their own rows. New posts, replies, count changes and your notifications arrive live over Supabase Realtime.

If you edit the sample data in `src/data`, regenerate the seed with `npm run db:seed-sql`. Starter resources live in `supabase/seed_resources.sql` and `src/data/resources.js`; keep the two in step by hand.

---

## 👥 Team

Built by a 4-person team as a frontend prototype over ~12 days.

---

<div align="center">

### 🌻 ♟️ 😊

**CommonGround** — *Find your people, not just hobbies.*

*The structure is Swiss-clean. The personality is hand-drawn.*

</div>
