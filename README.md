<<<<<<< HEAD
# mse-simulation-trainer-main
=======
<<<<<<< HEAD
# mee-preceptor
=======
# MSE Simulation Trainer — standalone AWS deployment

A standalone version of the MSE Simulation Trainer, rebuilt to run on your own AWS account
instead of inside Quick Suite's app platform. Same features (self-learning modules,
AI-simulated patient practice across two case rosters, competency assessment, self-assessment
quizzes, and history) — rewired against a small AWS backend you deploy yourself.

**Architecture — why there's no Amplify or CloudFront:**
- **Backend:** API Gateway (HTTP API) + 3 Lambda functions (Python) + DynamoDB, deployed with
  AWS SAM. One Lambda calls Bedrock (the AI), one reads/writes DynamoDB (history/progress), and
  one serves the built frontend's static files (a fourth handles feedback — see below).
- **Frontend hosting:** that third Lambda serves `index.html`/JS/CSS directly through the same
  API Gateway the backend already uses. So the whole app — frontend and API — lives behind
  **one URL**, entirely in whichever region you deploy to. This sidesteps Amplify Gen 3's
  `us-east-1`-anchored control plane, which free-tier accounts can have blocked by an
  auto-applied Service Control Policy you can't edit yourself.
- **Access control:** a single shared passcode (set at deploy time) gates the app. Logging in
  gets a signed, 7-day bearer token stored in the browser; no per-person accounts.
- **History/progress storage:** each browser generates a random device ID (stored in
  localStorage) that scopes its own quiz attempts, practice sessions, and module progress in
  DynamoDB — similar to how the original Quick app scoped by signed-in user, just per-device
  instead of per-account since there are no individual logins here.

**Feedback feature — a second, independent passcode:**
The app includes an in-app "Feedback" button (bottom-right, on every screen) that anyone using
the app can submit through — message, optional category, optional 1-5 rating, optional name.
Submissions are stored in the same DynamoDB table under a shared partition and reviewed by
stakeholders at a **separate URL: `<ApiUrl>/#feedback-admin`**, gated by its own passcode
(the `FeedbackPasscode` parameter) that is completely independent of the app's own `Passcode`:
- A stakeholder only needs the review passcode — never the app passcode — to see feedback.
- A nurse using the app can submit feedback but can never read anyone else's submissions.
- The two logins issue differently-scoped signed tokens (checked server-side by role), so a
  token from one login can never be replayed against the other's routes — entering the app
  passcode does not grant feedback-review access, and vice versa.

Share the `<ApiUrl>/#feedback-admin` link (with the review passcode, told to them separately)
with whoever should see feedback — it does not need to be the same people who use the app.

**What's NOT included from the original:** anything that only works inside Quick Suite's own
sandbox (the `@amzn/quick-pages-runtime-lib` calls) has been replaced with calls to this
project's own backend. Everything else — all six Mdm Siti cases, all five Scenario 1 cases,
self-learning, self-assessment, and history — is the same logic, ported as-is.

**A bug fixed along the way:** the Scenario 1 roster's rubric-evaluation call and the
self-assessment quiz generator never set a token budget (`maxTokens`) for their AI calls, so
they silently fell back to a small default (1024 tokens) — too little to score 10 rubric domains
or generate a 5-question quiz, so those calls would fail or truncate. Both now set an explicit
budget (4096 and 3000 tokens respectively), matching the pattern the Mdm Siti engine already
used correctly.

---

## Prerequisites

1. **AWS CLI** configured with credentials for your account (`aws configure`).
2. **AWS SAM CLI** installed ([install guide](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html)).
3. **Node.js 18+** and npm, for building the frontend.
4. **Bedrock model access for Anthropic Claude**, in your deploy region:
   - Go to the [Bedrock console](https://console.aws.amazon.com/bedrock/home#/modelaccess) in your
     deploy region (e.g. `ap-southeast-2`).
   - Request/enable access to the Claude Sonnet model you intend to use.
   - Anthropic models often also require a one-time **"use case details" form**, triggered the
     first time you invoke the model (easiest way to trigger it: use the Bedrock console's
     **Playground** to send one test message with that model selected, fill out the form if
     it appears, then wait ~15 minutes before trying the real app).
5. Decide your **deploy region**. This project defaults to **`ap-southeast-2`** (Sydney) and a
   matching cross-region inference profile ID (`au.anthropic.claude-sonnet-4-6`). If you deploy
   somewhere else, change `BedrockModelId` at deploy time to a profile valid for that region
   (e.g. `us.anthropic.claude-sonnet-4-6` for US regions) — check the Bedrock console's model
   catalogue for the exact ID available to your account.

---

## Step 1 — Deploy the backend

```bash
cd backend
sam build
sam deploy --guided
```

You'll be prompted for stack settings. Suggested answers:
- **Stack Name:** `mse-trainer`
- **AWS Region:** `ap-southeast-2` (or your chosen region)
- **Parameter Passcode:** the passcode you want users to type to get in
- **Parameter AuthSecret:** a long random string — generate one with `openssl rand -hex 32`
- **Parameter FeedbackPasscode:** a *different* passcode for stakeholders reviewing feedback — must not be the same as Passcode
- **Parameter BedrockModelId:** leave as default unless you're in a different region
- **Parameter AllowedOrigin:** leave as `*`
- **Confirm changes before deploy:** `y`
- **Allow SAM CLI IAM role creation:** `y`
- You'll see a security prompt for each Lambda exposed with no authentication
  (`AuthFunction`/`AiFunction`/`StorageFunction`/`FeedbackFunction`/`StaticSiteFunction` "has no
  authentication. Is this okay?") — answer **`y`** to each. This is expected: the app does its own passcode-based
  authentication inside the Lambda code, not via API Gateway's IAM/Cognito auth.
- **Save arguments to configuration file:** `y` (so future `sam deploy` runs don't re-prompt)

When it finishes, copy the **`ApiUrl`** value from the Outputs section. Test it:

```bash
curl https://<your-api-url>/api/auth/login -X POST -H "Content-Type: application/json" -d '{"passcode":"wrong"}'
# Expect: {"error": "Incorrect passcode."}  (a 401 — confirms the backend is live)
```

## Step 2 — Build and deploy the frontend

```bash
cd ../frontend
cp .env.example .env
# edit .env — set VITE_API_BASE_URL to the ApiUrl from Step 1 (no trailing slash)
npm install
npm run build
```

Copy the build into the backend's static-site Lambda folder, then redeploy:

```bash
cd ../backend
rm -rf static_site/dist
mkdir -p static_site/dist
cp -r ../frontend/dist/* static_site/dist/
sam build
sam deploy
```

(No more prompts this time — `sam deploy` reuses the saved config from Step 1.)

## Step 3 — Open it

Open the same `ApiUrl` from Step 1 directly in your browser. You should see the passcode
screen; enter the passcode you set as the `Passcode` parameter, and the app loads. The
feedback button appears bottom-right on every screen once inside.

Separately, stakeholders reviewing feedback go to `<ApiUrl>/#feedback-admin` and enter the
`FeedbackPasscode` value — not the app's own `Passcode`.

**If you are updating from a version before the feedback feature:** the signed-token format
changed (it now embeds a role), so everyone's existing session is invalidated by this deploy —
anyone already using the app will simply see the passcode screen again and log in once more.
Nothing is lost; it is a one-time re-login, not a data loss.

---

## Updating later

Whenever you change backend code (`backend/src/*.py` or `template.yaml`):
```bash
cd backend && sam build && sam deploy
```

Whenever you change frontend code (`frontend/src/*`):
```bash
cd frontend && npm run build
cd ../backend
rm -rf static_site/dist && mkdir -p static_site/dist
cp -r ../frontend/dist/* static_site/dist/
sam build && sam deploy
```

## Tearing it down

```bash
cd backend
sam delete
```
This removes the Lambda functions, API Gateway, and DynamoDB table (and all stored history with
it) from your AWS account.

## Troubleshooting

- **"This model version has reached the end of its life"** — Bedrock retired the model ID. Check
  the Bedrock console for the current Claude Sonnet model/profile ID in your region, then:
  `sam deploy --parameter-overrides BedrockModelId=<new-id>` (no frontend rebuild needed).
- **"Model use case details have not been submitted for this account"** — see prerequisite 4
  above (Bedrock Playground, one test message, fill the form, wait ~15 minutes).
- **Voice dictation says "Microphone access was blocked"** even after allowing it — check your
  OS-level microphone permission for the browser (not just the browser's own per-site setting),
  and confirm you're on Chrome, Edge, or Safari (the Web Speech API has no Firefox support).
- **Nothing loads at the `ApiUrl` / blank page** — confirm you copied `frontend/dist/*` into
  `backend/static_site/dist/` *before* running `sam build` for the frontend-serving Lambda to
  pick it up, then redeployed.
>>>>>>> e0b6fea (Initial commit)
>>>>>>> c1abc15 (Initial commit)
