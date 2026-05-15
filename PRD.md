# SetBy — Product Requirements Document
**Version:** 1.0  
**Status:** Draft  
**Base Path:** `/api/v1/`  
**Last Updated:** 2026-05-15  

---

## Table of Contents
1. [Product Overview](#1-product-overview)
2. [Goals & Success Metrics](#2-goals--success-metrics)
3. [User Personas](#3-user-personas)
4. [Scope](#4-scope)
5. [Authentication Module](#5-authentication-module)
6. [Goal Creation Module](#6-goal-creation-module)
7. [Goal Dashboard & Management](#7-goal-dashboard--management)
8. [Notifications & EMI Reminders](#8-notifications--emi-reminders)
9. [API Contract](#9-api-contract)
10. [Data Models](#10-data-models)
11. [User Flows](#11-user-flows)
12. [Non-Functional Requirements](#12-non-functional-requirements)
13. [Error Handling](#13-error-handling)
14. [Open Questions](#14-open-questions)

---

## 1. Product Overview

**SetBy** is a mobile-first personal finance application that helps users create, manage, and achieve savings goals by breaking them down into automated, scheduled EMI-style micro-deductions. Users define a goal (e.g., buying a gadget, building an emergency fund), set a target amount, pick a duration, and the app calculates and tracks periodic contributions automatically.

### Core Value Proposition
> "Set a goal. Set the date. SetBy handles the rest."

| Dimension | Description |
|-----------|-------------|
| Platform | Mobile (iOS + Android via React Native) |
| Primary Users | Individuals aged 18–40 looking to save with discipline |
| Core Loop | Create goal → Set EMI schedule → Track progress → Achieve goal |
| Revenue Model | Freemium (Phase 2; out of scope for MVP) |

---

## 2. Goals & Success Metrics

### Business Goals
- Acquire 10,000 registered users within 3 months of launch
- Achieve 40% goal-completion rate within the first cohort
- Maintain Day-30 retention ≥ 35%

### Product KPIs

| Metric | Target (Month 1) |
|--------|-----------------|
| Signup conversion (landing → account created) | ≥ 60% |
| Goal creation rate (logged-in → goal created) | ≥ 70% |
| EMI schedule adherence | ≥ 80% |
| OTP login success rate | ≥ 95% |
| App crash rate | < 0.5% |

---

## 3. User Personas

### Persona 1 — The Disciplined Saver (Primary)
- **Name:** Rahul, 27, Software Engineer, Bengaluru
- **Pain point:** Spends impulsively; has no savings system
- **Goal:** Buy a new MacBook in 6 months without a credit card
- **Behaviour:** Checks the app weekly; prefers automated deductions on salary day

### Persona 2 — The Emergency Planner
- **Name:** Sneha, 34, Freelance Designer, Mumbai
- **Pain point:** Irregular income; no emergency buffer
- **Goal:** Build a ₹1 lakh emergency fund over 90 days
- **Behaviour:** Wants flexibility in EMI dates; checks progress daily

### Persona 3 — The New Saver
- **Name:** Anjali, 21, College Student, Pune
- **Pain point:** Never saved before; intimidated by finance apps
- **Goal:** Save for a vacation (custom goal)
- **Behaviour:** Needs guided onboarding; responds well to progress visuals

---

## 4. Scope

### In Scope — Phase 1 MVP
- User Authentication (OTP + username-password)
- User Registration & Profile
- Goal Creation (Emergency, Gadget, Custom + more types)
- EMI Schedule Configuration
- Goal Summary & Progress View
- Push / SMS / Email Notifications for EMI reminders
- Audit log (internal)

### Out of Scope — Phase 2+
- Payment gateway integration (auto-debit)
- Multi-goal portfolio view
- Social sharing of goals
- Goal milestones & rewards
- Verifiers / co-savers
- KYC

---

## 5. Authentication Module

### 5.1 Overview
Two parallel authentication paths:
1. **OTP-based** — Phone number → OTP → access
2. **Password-based** — Email + password → access (+ MFA optional)

Both paths converge to the same session model (JWT access token + refresh token).

---

### 5.2 Screens

#### Screen A — Landing / Auth Gate
- Single CTA split: **"Sign In"** | **"Create Account"**
- App logo + tagline centered

#### Screen B — Sign Up
| Field | Type | Validation |
|-------|------|-----------|
| First Name | Text input | Required, min 2 chars, letters only |
| Last Name | Text input | Required, min 2 chars, letters only |
| Phone Number | Tel input (E.164) | Required, valid Indian mobile (+91XXXXXXXXXX) |
| Email | Email input | Required, valid RFC 5322 format |
| Password | Password input (masked) | Required, min 12 chars, 1 uppercase, 1 digit, 1 special char |
| Confirm Password | Password input | Must match Password |

- **CTA:** "Create Account" → triggers `POST /auth/signup`
- Below CTA: "Already have an account? Sign In" link
- Password strength indicator shown inline (weak / fair / strong)

#### Screen C — Sign In (Tab Toggle)
Two tabs on the same screen:

**Tab 1 — OTP Login**
| Field | Type | Validation |
|-------|------|-----------|
| Phone Number | Tel input | Required, valid E.164 |

- CTA: "Send OTP" → triggers `POST /auth/otp/send`
- After OTP sent, screen transitions to OTP Entry:
  - 6-digit OTP input (auto-focus, digit-by-digit)
  - Resend OTP timer (60 s countdown)
  - CTA: "Verify OTP" → triggers `POST /auth/otp/verify`

**Tab 2 — Password Login**
| Field | Type | Validation |
|-------|------|-----------|
| Email | Email input | Required |
| Password | Password input | Required |

- CTA: "Sign In" → triggers `POST /auth/login`
- "Forgot Password?" link (Phase 2)

---

### 5.3 Auth Flow Logic

```
SIGN UP
User fills form → client validates → POST /auth/signup
  → 201: send OTP to phone → OTP verify screen
  → 409 CONFLICT: show "Email already registered"
  → 400 VALIDATION_FAILED: show inline field errors

OTP LOGIN
Enter phone → POST /auth/otp/send
  → 200: show OTP input
Enter 6-digit code → POST /auth/otp/verify
  → 200: store access_token + refresh_token → go to Dashboard
  → 401 OTP_INVALID: "Incorrect OTP, try again" (max 3 attempts)
  → 410 OTP_EXPIRED: show "Resend OTP"

PASSWORD LOGIN
Enter email + password → POST /auth/login
  → 200: store tokens → go to Dashboard
  → 401 INVALID_CREDENTIALS: "Incorrect email or password"
  → 429 RATE_LIMITED: "Too many attempts. Try again in X seconds"
```

---

### 5.4 Token Management
- Access token: 1-hour TTL (JWT)
- Refresh token: 30-day TTL, rotated on every `/auth/refresh` call
- Tokens stored in device secure storage (Keychain / Keystore)
- Silent refresh when access token is within 5 minutes of expiry

---

## 6. Goal Creation Module

### 6.1 Overview
After login, users can create a savings goal through a single, multi-step form. The form concludes with a **Goal Summary** card that shows calculated EMI before final submission.

---

### 6.2 Create Goal Flow (Step-by-Step)

#### Step 1 — Goal Name
| Element | Detail |
|---------|--------|
| Input | Free text, max 60 chars |
| Placeholder | "e.g., New iPhone, Emergency Fund, Bali Trip" |
| Validation | Required, non-empty after trim |
| Helper text | "Give your goal a name you'll remember" |

---

#### Step 2 — Goal Type
Displayed as a **horizontal scroll card selector** with icon + label. Selecting a type pre-fills relevant defaults (target amount hint, recommended duration).

| Type Key | Display Label | Icon | Default Duration | Notes |
|----------|--------------|------|-----------------|-------|
| `emergency` | Emergency Fund | 🛡️ | 90 days | Recommended target: 3× monthly income |
| `gadget` | Gadget / Tech | 📱 | 60 days | Free-form target amount |
| `travel` | Travel | ✈️ | 90 days | Free-form target amount |
| `education` | Education | 🎓 | 180 days | Free-form target amount |
| `vehicle` | Vehicle | 🚗 | 365 days | Free-form target amount |
| `custom` | Custom | ⭐ | User-defined | No defaults applied |

- At least one type must be selected (single select)
- Type can be changed freely before submission

---

#### Step 3 — Target Amount
| Element | Detail |
|---------|--------|
| Input | Numeric, integer only (stored as minor units / paise internally) |
| Currency | INR (₹), non-editable label |
| Display | Formatted with Indian number system (e.g., ₹1,00,000) |
| Validation | Required, > ₹0, max ₹99,99,99,900 |
| Helper | Shows "Recommended: ₹X" for non-custom types if profile data available |

---

#### Step 4 — Duration
**Toggle between Preset and Custom:**

**Preset chips (single select):**
- 30 Days
- 60 Days
- 90 Days
- 6 Months
- 1 Year

**Custom input (shown when "Custom" chip selected):**
| Field | Type | Validation |
|-------|------|-----------|
| Duration Value | Numeric | Required, ≥ 7 |
| Duration Unit | Dropdown: Days / Months | Required |

- Minimum duration: 7 days
- Maximum duration: 1095 days (3 years)
- Selecting a preset updates the EMI preview in the Summary section in real time

---

#### Step 5 — EMI Days (Deduction Schedule)
Defines **on which day(s) of the month** the EMI amount is "set aside."

| Element | Detail |
|---------|--------|
| Selection type | Multi-select day picker (1–28; 29/30/31 excluded to avoid month-end issues) |
| Min selection | 1 day |
| Max selection | 4 days per month |
| Default | Day 1 (first of the month) |
| Helper | "On these dates each month, your EMI will be marked as due" |

**Frequency modes** (radio toggle above day picker):
| Mode | Behaviour |
|------|-----------|
| Monthly | EMI deducted once per month on selected day(s) |
| Weekly | EMI deducted on selected day(s) of the week (Mon–Sun picker shown instead) |
| One-time | Single lump-sum on a chosen future date |

> **Note:** In MVP, "deduction" is a tracked/reminder action only — actual bank auto-debit is Phase 2.

---

#### Step 6 — Goal Summary (Bottom Card — always visible)
The summary card is a **sticky bottom sheet** that updates live as the user fills in steps 3–5.

| Summary Row | Formula / Source |
|-------------|-----------------|
| **Goal Name** | Step 1 input |
| **Goal Type** | Step 2 selection |
| **Target Amount** | Step 3 input, formatted (e.g., ₹1,00,000) |
| **Duration** | Step 4 input (e.g., "90 Days") |
| **End Date** | `today + duration`, displayed as DD MMM YYYY |
| **EMI Amount** | `target_amount / number_of_emis_in_duration` (rounded up to nearest rupee) |
| **EMI Frequency** | "Monthly on 1st" / "Weekly on Monday" / "One-time on DD MMM" |
| **Total EMIs** | Calculated count |

**CTA at bottom of summary:**
- **"Create Goal"** button (primary, full-width) — disabled until all required fields are valid
- Tapping triggers `POST /goals` → on success navigate to Goal Detail screen

---

### 6.3 Validation Rules (Create Goal)

| Rule | Behaviour |
|------|-----------|
| All required steps incomplete | "Create Goal" button stays disabled |
| target_amount = 0 | Inline error: "Target amount must be greater than ₹0" |
| duration < 7 days | Inline error: "Minimum duration is 7 days" |
| No EMI day selected | Inline error: "Please select at least one EMI day" |
| EMI amount < ₹1 | Warning: "Your EMI is less than ₹1 — consider increasing the amount or reducing duration" |

---

## 7. Goal Dashboard & Management

### 7.1 Dashboard Screen
Shown immediately after login. Lists all active goals.

**Empty state:** Illustration + "You haven't set any goals yet" + "Create Your First Goal" CTA.

**Goal Card (per goal):**
| Element | Detail |
|---------|--------|
| Goal name + type icon | Top left |
| Progress bar | % of target saved |
| Amount saved vs target | "₹X of ₹Y" |
| Next EMI date + amount | "Next EMI: 1 Jun · ₹5,000" |
| Days remaining | Countdown badge |
| Status pill | Active / Paused / Completed / Overdue |

---

### 7.2 Goal Detail Screen
Tapping a goal card opens the detail view.

**Sections:**
1. **Header** — Goal name, type, status pill
2. **Progress Ring** — % complete, amount saved, target
3. **Timeline** — Start date, end date, days remaining
4. **EMI Schedule** — List of upcoming and past EMI entries with status (Pending / Marked Done / Missed)
5. **Edit Goal** — CTA to edit name, target amount, or EMI schedule (amount and duration recalculated)
6. **Mark EMI as Done** — Manual tap to log an EMI payment
7. **Pause / Delete Goal** — Destructive actions (confirmation dialog required)

---

### 7.3 Goal States

| State | Trigger | UI Indicator |
|-------|---------|-------------|
| `active` | Goal created | Green pill |
| `paused` | User manually pauses | Yellow pill |
| `completed` | Saved amount ≥ target | 🎉 Confetti + Blue pill |
| `overdue` | End date passed, target not met | Red pill |
| `deleted` | User deletes | Hidden from dashboard |

---

## 8. Notifications & EMI Reminders

### 8.1 Notification Triggers

| Event | Channel | Timing |
|-------|---------|--------|
| OTP for login/signup | SMS + Push | Immediate |
| Goal created successfully | Push | Immediate |
| EMI due today | Push + SMS | 9:00 AM on EMI day |
| EMI overdue (not marked done) | Push + SMS | +24 hrs after EMI day |
| Goal 50% complete | Push | Milestone |
| Goal completed | Push + Email | On completion |
| Goal approaching end date (3 days left) | Push | -3 days from end date |

### 8.2 Notification Preferences
Users can toggle each channel (Push / SMS / Email) per notification type in Settings (Phase 2). MVP default: all channels enabled.

---

## 9. API Contract

> Follows the same conventions as the base architecture: HTTPS only, JSON, cursor-based pagination, UUID v4 IDs, integer minor units for money, ISO 8601 UTC timestamps, idempotency keys on mutating requests, standard error envelope.

### Base URL
```
Production:  https://api.setby.app/v1
Staging:     https://staging-api.setby.app/v1
```

---

### 9.1 Authentication Endpoints

#### `POST /auth/signup`
Register a new user account.

**Auth:** None · **Rate limit:** 10/min/IP

**Request**
```json
{
  "first_name":   "Rahul",
  "last_name":    "Sharma",
  "phone_e164":   "+919876543210",
  "email":        "rahul@example.com",
  "password":     "SecurePass@123"
}
```
**201 Created**
```json
{
  "user_id":        "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  "email":          "rahul@example.com",
  "phone_e164":     "+919876543210",
  "email_verified": false,
  "created_at":     "2026-05-15T10:00:00Z"
}
```
**Errors:** `400 VALIDATION_FAILED` · `409 CONFLICT` (email/phone already registered)

---

#### `POST /auth/otp/send`
Send a 6-digit OTP to the provided phone number. Used for both login and post-signup phone verification.

**Auth:** None · **Rate limit:** 5/min/IP

**Request**
```json
{ "phone_e164": "+919876543210" }
```
**200 OK**
```json
{
  "otp_ref":    "otp_abc123",
  "expires_in": 60,
  "resend_after": 60
}
```
**Errors:** `400 VALIDATION_FAILED` · `404 NOT_FOUND` (phone not registered, OTP login path) · `429 RATE_LIMITED`

---

#### `POST /auth/otp/verify`
Verify OTP and issue tokens.

**Auth:** None

**Request**
```json
{
  "phone_e164":        "+919876543210",
  "otp":               "482913",
  "device_fingerprint": "sha256:..."
}
```
**200 OK**
```json
{
  "access_token":  "eyJhbGci...",
  "refresh_token": "eyJhbGci...",
  "token_type":    "Bearer",
  "expires_in":    3600,
  "user": {
    "id":         "7c9e6679-...",
    "first_name": "Rahul",
    "last_name":  "Sharma",
    "email":      "rahul@example.com",
    "phone_e164": "+919876543210"
  }
}
```
**Errors:** `401 OTP_INVALID` · `410 OTP_EXPIRED` · `429 RATE_LIMITED`

---

#### `POST /auth/login`
Login with email and password.

**Auth:** None · **Rate limit:** 10/min/IP

**Request**
```json
{
  "email":              "rahul@example.com",
  "password":           "SecurePass@123",
  "device_fingerprint": "sha256:..."
}
```
**200 OK** — Same response shape as `POST /auth/otp/verify`

**Errors:** `401 INVALID_CREDENTIALS` · `429 RATE_LIMITED`

---

#### `POST /auth/refresh`
Rotate access token using refresh token.

**Request**
```json
{ "refresh_token": "eyJhbGci..." }
```
**200 OK**
```json
{
  "access_token":  "eyJhbGci...",
  "refresh_token": "eyJhbGci...",
  "token_type":    "Bearer",
  "expires_in":    3600
}
```

---

#### `POST /auth/logout`
Revoke refresh token.

**Auth:** Bearer · **Response:** `204 No Content`

---

### 9.2 User Endpoints

#### `GET /users/me`
Return authenticated user profile.

**Auth:** Bearer

**200 OK**
```json
{
  "id":           "7c9e6679-...",
  "first_name":   "Rahul",
  "last_name":    "Sharma",
  "email":        "rahul@example.com",
  "phone_e164":   "+919876543210",
  "created_at":   "2026-05-15T10:00:00Z"
}
```

---

#### `PATCH /users/me`
Update profile fields. All fields optional.

**Auth:** Bearer

**Request**
```json
{
  "first_name": "Rahul",
  "last_name":  "S."
}
```
**200 OK** — Returns updated user object.

---

### 9.3 Goal Endpoints

#### `GET /goals`
List all goals for the authenticated user. Paginated.

**Auth:** Bearer

**Query parameters**

| Param | Type | Description |
|-------|------|-------------|
| `status` | string | Filter: `active`, `paused`, `completed`, `overdue` |
| `limit` | int | 1–100, default 20 |
| `cursor` | string | Opaque pagination cursor |

**200 OK**
```json
{
  "data": [
    {
      "id":                  "g_5e4d3c2b-...",
      "name":                "New MacBook",
      "type":                "gadget",
      "status":              "active",
      "target_amount_minor": 15000000,
      "target_currency":     "INR",
      "saved_amount_minor":  3000000,
      "emi_amount_minor":    500000,
      "emi_frequency":       "monthly",
      "emi_days":            [1],
      "start_date":          "2026-05-15",
      "end_date":            "2026-11-15",
      "duration_days":       184,
      "next_emi_date":       "2026-06-01",
      "progress_pct":        20,
      "created_at":          "2026-05-15T10:30:00Z"
    }
  ],
  "meta": {
    "cursor":   "eyJpZCI6Imc1ZTRkIn0",
    "has_more": false,
    "count":    1
  }
}
```

---

#### `POST /goals`
Create a new savings goal.

**Auth:** Bearer · **Idempotent:** Via `Idempotency-Key`

**Request**
```json
{
  "name":                  "New MacBook",
  "type":                  "gadget",
  "target_amount_minor":   15000000,
  "target_currency":       "INR",
  "duration_days":         184,
  "emi_frequency":         "monthly",
  "emi_days":              [1],
  "start_date":            "2026-05-15"
}
```

**Field Reference**

| Field | Type | Required | Validation |
|-------|------|----------|-----------|
| `name` | string | Yes | 1–60 chars |
| `type` | enum | Yes | `emergency`, `gadget`, `travel`, `education`, `vehicle`, `custom` |
| `target_amount_minor` | integer | Yes | > 0 |
| `target_currency` | string | Yes | ISO 4217, default `"INR"` |
| `duration_days` | integer | Yes | 7–1095 |
| `emi_frequency` | enum | Yes | `monthly`, `weekly`, `one_time` |
| `emi_days` | array[int] | Yes | Monthly: 1–28; Weekly: 0–6 (0=Mon); One-time: single ISO date string |
| `start_date` | date | No | ISO 8601 date, default today |

**201 Created** — Returns the full goal object (same shape as list item).

**Errors:** `400 VALIDATION_FAILED` · `422 UNPROCESSABLE` (e.g., emi_amount < 1)

---

#### `GET /goals/:id`
Fetch a single goal with full EMI schedule.

**Auth:** Bearer

**200 OK**
```json
{
  "id":                  "g_5e4d3c2b-...",
  "name":                "New MacBook",
  "type":                "gadget",
  "status":              "active",
  "target_amount_minor": 15000000,
  "target_currency":     "INR",
  "saved_amount_minor":  3000000,
  "emi_amount_minor":    500000,
  "emi_frequency":       "monthly",
  "emi_days":            [1],
  "start_date":          "2026-05-15",
  "end_date":            "2026-11-15",
  "duration_days":       184,
  "progress_pct":        20,
  "emi_schedule": [
    {
      "id":          "emi_1a2b3c-...",
      "due_date":    "2026-06-01",
      "amount_minor": 500000,
      "status":      "pending"
    },
    {
      "id":          "emi_2b3c4d-...",
      "due_date":    "2026-05-15",
      "amount_minor": 500000,
      "status":      "completed",
      "marked_at":   "2026-05-15T11:00:00Z"
    }
  ],
  "created_at": "2026-05-15T10:30:00Z",
  "updated_at": "2026-05-15T11:00:00Z"
}
```

---

#### `PATCH /goals/:id`
Update goal fields. Re-calculates EMI schedule on save.

**Auth:** Bearer

**Request** (all fields optional)
```json
{
  "name":                  "MacBook Pro 16\"",
  "target_amount_minor":   20000000,
  "duration_days":         200,
  "emi_days":              [1, 15]
}
```
**200 OK** — Returns updated goal object.

---

#### `DELETE /goals/:id`
Soft-delete a goal.

**Auth:** Bearer · **Confirmation required in UI**

**204 No Content**

---

#### `POST /goals/:id/pause`
Pause an active goal (suspends EMI reminders).

**Auth:** Bearer

**Request**
```json
{ "reason": "On vacation this month" }
```
**200 OK**
```json
{
  "id":     "g_5e4d3c2b-...",
  "status": "paused",
  "paused_at": "2026-05-15T12:00:00Z"
}
```
**Errors:** `409 STATE_CONFLICT` (already paused or completed)

---

#### `POST /goals/:id/resume`
Resume a paused goal.

**Auth:** Bearer

**200 OK**
```json
{
  "id":        "g_5e4d3c2b-...",
  "status":    "active",
  "resumed_at": "2026-05-20T09:00:00Z"
}
```

---

### 9.4 EMI Endpoints

#### `POST /goals/:id/emis/:emi_id/complete`
Manually mark an EMI as paid/done.

**Auth:** Bearer · **Idempotent:** Via `Idempotency-Key`

**Request**
```json
{ "marked_via": "app" }
```
**200 OK**
```json
{
  "emi_id":       "emi_1a2b3c-...",
  "status":       "completed",
  "marked_at":    "2026-06-01T10:05:00Z",
  "marked_via":   "app",
  "saved_amount_minor": 3500000,
  "progress_pct": 23
}
```

---

### 9.5 Audit Endpoint

#### `GET /audit`
Append-only log of all material actions.

**Auth:** Bearer

| Parameter | Description |
|-----------|-------------|
| `action` | Filter by action, e.g., `goal.created`, `emi.completed` |
| `since` | ISO 8601 lower bound |
| `limit` | 1–100, default 50 |
| `cursor` | Pagination cursor |

**Audit Actions Reference**

| Action | Trigger |
|--------|---------|
| `user.signup` | New account created |
| `user.login` | Successful login (any method) |
| `goal.created` | Goal created |
| `goal.updated` | Goal fields changed |
| `goal.paused` | Goal paused |
| `goal.resumed` | Goal resumed |
| `goal.completed` | Saved ≥ target |
| `goal.deleted` | Goal soft-deleted |
| `emi.completed` | EMI marked done |
| `emi.missed` | EMI not marked by end of due day |

---

## 10. Data Models

### `users`
| Column | Type | Notes |
|--------|------|-------|
| `id` | UUID PK | |
| `first_name` | VARCHAR(100) | |
| `last_name` | VARCHAR(100) | |
| `email` | VARCHAR(255) UNIQUE | |
| `phone_e164` | VARCHAR(20) UNIQUE | |
| `password_hash` | TEXT | bcrypt, nullable (OTP-only users) |
| `email_verified` | BOOLEAN | default false |
| `phone_verified` | BOOLEAN | default false |
| `created_at` | TIMESTAMPTZ | |
| `updated_at` | TIMESTAMPTZ | |

### `otp_requests`
| Column | Type | Notes |
|--------|------|-------|
| `id` | UUID PK | |
| `phone_e164` | VARCHAR(20) | |
| `otp_hash` | TEXT | bcrypt hash of 6-digit OTP |
| `expires_at` | TIMESTAMPTZ | now + 60s |
| `attempts` | INT | max 3 |
| `verified_at` | TIMESTAMPTZ | nullable |
| `created_at` | TIMESTAMPTZ | |

### `refresh_tokens`
| Column | Type | Notes |
|--------|------|-------|
| `id` | UUID PK | |
| `user_id` | UUID FK → users | |
| `token_hash` | TEXT UNIQUE | SHA-256 of raw token |
| `device_fingerprint` | TEXT | |
| `expires_at` | TIMESTAMPTZ | |
| `revoked_at` | TIMESTAMPTZ | nullable |
| `created_at` | TIMESTAMPTZ | |

### `goals`
| Column | Type | Notes |
|--------|------|-------|
| `id` | UUID PK | |
| `user_id` | UUID FK → users | |
| `name` | VARCHAR(60) | |
| `type` | VARCHAR(20) | emergency, gadget, travel, education, vehicle, custom |
| `status` | VARCHAR(20) | active, paused, completed, overdue, deleted |
| `target_amount_minor` | BIGINT | Paise |
| `target_currency` | CHAR(3) | default 'INR' |
| `saved_amount_minor` | BIGINT | default 0 |
| `emi_amount_minor` | BIGINT | computed on creation |
| `emi_frequency` | VARCHAR(10) | monthly, weekly, one_time |
| `emi_days` | INT[] | day numbers |
| `start_date` | DATE | |
| `end_date` | DATE | computed: start_date + duration_days |
| `duration_days` | INT | |
| `paused_at` | TIMESTAMPTZ | nullable |
| `pause_reason` | TEXT | nullable |
| `completed_at` | TIMESTAMPTZ | nullable |
| `deleted_at` | TIMESTAMPTZ | nullable (soft delete) |
| `created_at` | TIMESTAMPTZ | |
| `updated_at` | TIMESTAMPTZ | |

### `emi_schedule`
| Column | Type | Notes |
|--------|------|-------|
| `id` | UUID PK | |
| `goal_id` | UUID FK → goals | |
| `user_id` | UUID FK → users | denormalized for query perf |
| `due_date` | DATE | |
| `amount_minor` | BIGINT | |
| `status` | VARCHAR(10) | pending, completed, missed, skipped |
| `marked_at` | TIMESTAMPTZ | nullable |
| `marked_via` | VARCHAR(20) | app, notification, auto |
| `created_at` | TIMESTAMPTZ | |

### `notifications`
| Column | Type | Notes |
|--------|------|-------|
| `id` | UUID PK | |
| `user_id` | UUID FK → users | |
| `goal_id` | UUID FK → goals | nullable |
| `emi_id` | UUID FK → emi_schedule | nullable |
| `type` | VARCHAR(20) | push, sms, email |
| `template` | VARCHAR(50) | e.g., emi_reminder |
| `provider` | VARCHAR(20) | expo, msg91, sendgrid |
| `provider_msg_id` | TEXT | nullable |
| `status` | VARCHAR(10) | pending, sent, delivered, failed |
| `error` | TEXT | nullable |
| `sent_at` | TIMESTAMPTZ | nullable |
| `created_at` | TIMESTAMPTZ | |

### `audit_logs`
| Column | Type | Notes |
|--------|------|-------|
| `id` | UUID PK | |
| `user_id` | UUID FK → users | nullable (system actor) |
| `actor_display` | VARCHAR(100) | "Rahul Sharma" or "System" |
| `action` | VARCHAR(50) | e.g., goal.created |
| `target_type` | VARCHAR(20) | goal, emi, user |
| `target_id` | UUID | nullable |
| `metadata` | JSONB | additional context |
| `ip_hash` | TEXT | SHA-256 of client IP |
| `created_at` | TIMESTAMPTZ | |

### `idempotency_keys`
| Column | Type | Notes |
|--------|------|-------|
| `id` | UUID PK | |
| `user_id` | UUID FK → users | |
| `endpoint` | VARCHAR(100) | |
| `key` | UUID | client-supplied |
| `response` | JSONB | |
| `status_code` | INT | |
| `expires_at` | TIMESTAMPTZ | now + 24h |
| `created_at` | TIMESTAMPTZ | |
| | UNIQUE | (user_id, endpoint, key) |

---

## 11. User Flows

### 11.1 New User Onboarding
```
App open
  └── Auth Gate
        ├── "Create Account"
        │     └── Signup Form (first_name, last_name, phone, email, password)
        │           └── POST /auth/signup → 201
        │                 └── OTP sent to phone
        │                       └── OTP Entry Screen
        │                             └── POST /auth/otp/verify → tokens stored
        │                                   └── Dashboard (empty state)
        │                                         └── "Create Your First Goal" CTA
        │
        └── "Sign In" (existing user — see 11.2)
```

### 11.2 Returning User Login
```
Sign In screen (tab toggle)
  ├── OTP Tab
  │     └── Enter phone → POST /auth/otp/send
  │           └── OTP Entry → POST /auth/otp/verify → Dashboard
  │
  └── Password Tab
        └── Enter email + password → POST /auth/login → Dashboard
```

### 11.3 Create Goal
```
Dashboard → "+" / "Create Goal"
  └── Step 1: Enter goal name
  └── Step 2: Select goal type (card carousel)
  └── Step 3: Enter target amount
        └── Summary card updates live
  └── Step 4: Select duration (chip or custom)
        └── End date + EMI amount recalculate
  └── Step 5: Select EMI frequency + day(s)
        └── EMI schedule preview in summary
  └── Review Goal Summary (sticky bottom card)
  └── "Create Goal" → POST /goals → 201
        └── Goal Detail Screen
              └── Push notification: "Goal created! 🎯"
```

### 11.4 Mark EMI as Done
```
Dashboard → Goal Card → "Next EMI due: 1 Jun"
  └── Goal Detail → EMI Schedule list
        └── Tap EMI row → "Mark as Done" bottom sheet
              └── POST /goals/:id/emis/:emi_id/complete
                    └── Progress bar updates
                    └── Saved amount increases
                    └── If saved ≥ target → Goal marked completed 🎉
```

---

## 12. Non-Functional Requirements

### 12.1 Performance
| Requirement | Target |
|-------------|--------|
| API response time (p95) | < 300 ms |
| Goal list load time | < 500 ms |
| OTP delivery | < 5 s |
| Concurrent users (MVP) | 5,000 |

### 12.2 Security
- All API communication over TLS 1.3 minimum
- Passwords hashed with bcrypt (cost factor ≥ 12)
- OTPs are hashed (bcrypt) before storage; plaintext never persisted
- JWT signed with RS256; keys rotated every 90 days
- Rate limiting on all auth endpoints (see §9.1)
- IP hash stored in audit log (never raw IP)
- No financial account numbers or bank credentials stored in Phase 1

### 12.3 Reliability
| Requirement | Target |
|-------------|--------|
| API uptime | 99.5% |
| Data durability | 99.99% (Postgres + daily backups) |
| Notification delivery | ≥ 95% within SLA |

### 12.4 Scalability
- Stateless API servers behind a load balancer
- Database connection pooling (PgBouncer or Supabase pooler)
- Background jobs (EMI scheduler, notification sender) run as separate workers

### 12.5 Compliance
- DPDP Act 2023 (India): user consent on signup, data deletion on request
- No PCI-DSS scope in Phase 1 (no payment processing)

---

## 13. Error Handling

All errors follow the standard envelope:

```json
{
  "error": {
    "code":       "VALIDATION_FAILED",
    "message":    "One or more fields failed validation.",
    "details":    [
      { "field": "target_amount_minor", "issue": "must_be_positive" }
    ],
    "request_id": "req_8e4f6a2c1b3d"
  }
}
```

### Error Code Reference

| HTTP | Code | When | Client Action |
|------|------|------|--------------|
| 400 | `VALIDATION_FAILED` | Schema/format invalid | Fix request; show inline errors |
| 401 | `UNAUTHENTICATED` | Missing/invalid token | Redirect to login |
| 401 | `INVALID_CREDENTIALS` | Wrong email/password | Show "Incorrect credentials" |
| 401 | `OTP_INVALID` | Wrong OTP code | "Incorrect OTP, try again" |
| 410 | `OTP_EXPIRED` | OTP past TTL | Show "Resend OTP" |
| 403 | `FORBIDDEN` | Caller not owner | Do not retry |
| 404 | `NOT_FOUND` | Resource not found | Do not retry |
| 409 | `CONFLICT` | Duplicate resource | Fetch existing |
| 409 | `STATE_CONFLICT` | Invalid state transition | Refetch goal state |
| 413 | `PAYLOAD_TOO_LARGE` | Body > 1 MB | Reduce size |
| 422 | `UNPROCESSABLE` | Semantic error (e.g., EMI < ₹1) | Fix and retry |
| 429 | `RATE_LIMITED` | Quota exceeded | Wait per `Retry-After` header |
| 500 | `INTERNAL` | Server error | Retry with same `Idempotency-Key` |
| 503 | `UPSTREAM_UNAVAILABLE` | DB/SMS/Push outage | Retry with backoff |

---

## 14. Open Questions

| # | Question | Owner | Priority |
|---|----------|-------|----------|
| 1 | What is the minimum target amount for a goal? ₹1 or ₹100? | Product | High |
| 2 | Should pausing a goal extend the end date automatically, or keep it fixed? | Product | High |
| 3 | What happens to "missed" EMIs — do they roll over or stay missed? | Product | High |
| 4 | Is there a maximum number of concurrent active goals per user (MVP)? | Product | Medium |
| 5 | Which SMS provider for OTP — MSG91, Fast2SMS, or Twilio? | Engineering | High |
| 6 | Should the "one_time" frequency EMI auto-complete the goal on the due date? | Product | Medium |
| 7 | What goal types should appear in v1 besides emergency, gadget, travel, education, vehicle, custom? | Design | Medium |
| 8 | Do we need a "Forgot Password" flow in Phase 1 or defer to Phase 2? | Product | Medium |
| 9 | Are EMI days stored as day-of-month integers (1–28) or as ISO dates? | Engineering | High |
| 10 | What is the data retention policy for deleted goals and audit logs? | Legal / Eng | Low |

---

*End of SetBy Phase 1 PRD — v1.0*
