# Put VaaNi online (free, about 15 minutes)

This guide puts VaaNi on a public web address such as `https://vaani-learn.vercel.app`,
so judges, teachers and students can open it on any phone or computer. It uses
**Vercel's free Hobby plan**, which is meant for personal, non-commercial projects like
this one. You need no credit card and no AI key.

What you need:

- The project zip `vaani-voice-learning-assistant.zip` (it contains the full git history).
- A computer with **git** installed (`git --version` should print a version).
- The GitHub account that owns the repository
  (`krishnakumarmaurya0897-dev/vaani-voice-learning-assistant`), or your own account with
  your own copy (see step 1, option B).

---

## Step 1. Put the latest code on GitHub

The work was committed in a sandbox that cannot log in to GitHub, so one push from your
own computer is needed.

**Option A: push to the existing repository** (Krishna's account)

```bash
unzip vaani-voice-learning-assistant.zip
cd vaani-voice-learning-assistant
git status                 # should say: Your branch is ahead of 'origin/main'
git push origin main
```

GitHub asks you to sign in. A password does not work for git: use the browser sign-in that
pops up, or a personal access token (GitHub → Settings → Developer settings → Personal
access tokens → Fine-grained token, with access to this repository and "Contents: Read and
write").

**Option B: your own copy** (if the push in option A is refused)

1. On GitHub, click **+** → **New repository**. Name it `vaani-voice-learning-assistant`.
   Leave it empty: no README, no licence.
2. Then:

```bash
cd vaani-voice-learning-assistant
git remote set-url origin https://github.com/YOUR-NAME/vaani-voice-learning-assistant.git
git push -u origin main
```

Check: open the repository on GitHub. The latest commit should start with `docs:` or
`deploy:` and the folder `content/lessons/science` should be there.

## Step 2. Create a free Vercel account

1. Go to **vercel.com** and choose **Sign Up**.
2. Choose the **Hobby** plan and **Continue with GitHub**. Use the same GitHub account
   as in step 1.
3. Allow Vercel to see your repositories when GitHub asks. You can allow only this one
   repository.

## Step 3. Import the project

1. On the Vercel dashboard click **Add New…** → **Project**.
2. Find `vaani-voice-learning-assistant` and click **Import**.
3. Vercel detects **Next.js** by itself. Leave every setting as it is:
   - Root directory: `./`
   - Build command: `next build` (default)
   - Output: default
4. **Environment variables: leave them empty for now.** With no AI key, VaaNi answers
   questions from the lesson text only, which is free and cannot run up a bill.
5. Click **Deploy**. The build takes about 2 to 4 minutes.

When it finishes you get a web address ending in `.vercel.app`. To choose a nicer name:
Project → **Settings** → **Domains** → edit the `.vercel.app` name, for example
`vaani-learn.vercel.app` (if nobody has taken it).

## Step 4. Check it works (5 minutes)

Open the address on a phone **and** on a computer, in Chrome.

| Check | What you should see or hear |
| --- | --- |
| Home page | VaaNi heading, three subject groups: Mathematics (7), Science (3), Artificial Intelligence (3) |
| A maths lesson | Open *Understanding Percentages* → **Start lesson**. VaaNi speaks. Type `next` and press Enter. |
| A science lesson | Open *Exploring Forces*. Answer a check question by typing `push`. |
| Voice | Press the **Speak** button and allow the microphone. Say "next". (Needs Chrome or Edge.) |
| Screen reader | Turn on TalkBack (Android) or VoiceOver (iPhone) and move through the home page. |
| Offline | Open a lesson once, switch on airplane mode, reload. The lesson still works. |
| Label | Each lesson card says "Draft · teacher review pending". |

The microphone works only on `https://` addresses. Vercel addresses are always https, so
this is already fine.

## Step 5 (optional). Turn on the AI tutor

Without a key, free-form questions are answered from the lesson text. To get AI answers:

1. Get a key from any OpenAI-compatible provider (OpenAI, Groq, OpenRouter, or Google
   Gemini's OpenAI-compatible endpoint). Many have a free tier. **Set a spending limit in
   that provider's dashboard first.**
2. In Vercel: Project → **Settings** → **Environment Variables**, add:

| Name | Example value |
| --- | --- |
| `LLM_PROVIDER` | `openai` |
| `LLM_BASE_URL` | the provider's OpenAI-compatible URL, for example `https://api.openai.com/v1` |
| `LLM_API_KEY` | your key (keep it secret: never put it in the code or a screenshot) |
| `LLM_MODEL` | a model name from the provider's list, for example `gpt-4o-mini` |

3. Project → **Deployments** → the latest one → **⋯** → **Redeploy**. Variables only apply
   to new deployments.

**The same key also switches on the camera reader** (`/read`: photograph a textbook page
and hear it read, explained and answered). It needs a model that can see images. All
current Gemini models can, so with Gemini nothing more is needed. With Gemini, use:

| Name | Value |
| --- | --- |
| `LLM_BASE_URL` | `https://generativelanguage.googleapis.com/v1beta/openai/` |
| `LLM_MODEL` | a model id copied from Google AI Studio, for example `gemini-3.5-flash` |
| `READER_MODEL` | optional: a different model just for photos; leave it out to use `LLM_MODEL` |

Without a key, the Read a page screen still opens, but it says plainly that the reader is
not switched on, and points to lessons that work without one. Each photo is sent to the
provider, so tell students and families before you switch it on. On a free tier the
provider may use what is sent to improve its products: check its terms.

Be careful with a public site: anyone with the link can ask questions, and each question
uses your key. VaaNi limits how often one visitor can ask, but that limit is kept in each
server's memory, so it is a speed bump, not a guarantee. The spending limit at the
provider is the real protection.

## Step 6 (optional). Phone line and WhatsApp

These need a paid Twilio account and are off unless you set `TWILIO_AUTH_TOKEN`. Set
`PHONE_PUBLIC_URL` to your Vercel address (for example `https://vaani-learn.vercel.app`)
and follow [PHONE.md](PHONE.md). Phone and WhatsApp practice are maths only.

## Check it in 30 seconds

On your own computer, in the project folder:

```bash
npm run smoke -- https://your-site.vercel.app              # every page, the tutor, the reader, the voice
npm run smoke -- https://your-site.vercel.app --expect-ai  # after step 5: fails if the AI is not answering
```

It opens every page a student can use (all lessons, the Lab demo links and the offline
files), asks the tutor one question and tells you whether **Gemini** or **the lesson**
answered, checks that the reader has its key (without sending a photo), and looks for the
recorded voice. Nothing to install; it needs only Node.js. `FAILED` means something a
student needs is broken; a `note` is only for your information.

## After that

- **Every `git push` to `main` redeploys the site by itself** within a few minutes.
- Pushing another branch gives a separate *preview* address. That is useful for trying a
  change before it goes live.
- Progress and answers are stored only on each student's device (IndexedDB); they are not
  sent to the server. Vercel sees ordinary page requests, like any website host. If the AI
  tutor is on, the text of a free-form question goes to the AI provider. See the privacy
  section in the README.

## If something goes wrong

| Problem | Fix |
| --- | --- |
| `git push` says permission denied | You are signed in as a different GitHub user. Use option B in step 1, or sign in as the owner. |
| Vercel build fails with a Node.js version message | Project → Settings → **Build and Deployment** → Node.js Version → choose 22.x (or 20.x or newer) and redeploy. |
| Build fails with a lesson error | A lesson file was edited by hand and has a mistake. Run `npm ci && npm run lesson:check` on your computer: it names the file and line. |
| Microphone button does nothing | Use Chrome or Edge, allow the microphone, and make sure the address starts with `https://`. Typing always works. |
| "The AI tutor is busy right now" | The free tier's limit for the minute or the day is used up (or the model is overloaded). VaaNi answers from the lesson meanwhile, and the next question tries the AI again. Wait, or pick a lighter model such as `gemini-3.1-flash-lite` for `LLM_MODEL`. |
| AI answers do not appear | Check the four variables in step 5, then redeploy. Without them VaaNi answers from the lesson, which is expected. |
| `/api/phone/...` shows 404 | Expected: the phone line is off until Twilio is set up. |
| The site shows an old version | Reload twice: the offline helper updates saved pages after a new deployment. |

## What a deployment does not change

The honest limits in the README stay true online: the lessons are checked by the team but
not yet reviewed by a teacher, the Hindi needs native-speaker review, and VaaNi has not yet
been tested with blind students in a pilot.
