# Allie AI Resume Builder

Turn rough notes into a resume that's ready to send. Tell Allie about your work, paste a job posting if you have one, and she writes the resume to match it.

**[Try it live](https://ervinclay13.github.io/Allie-AI-Resume/)**. The first request can take a little longer while the server wakes up.

## What it does

- **Writes a full first draft** from plain notes about your background
- **Matches the job posting**, using its wording and keywords where they truthfully fit you
- **Improves one part at a time**, such as your summary, skills, or the bullet points for a single job
- **Sticks to your facts.** Allie is told never to invent employers, dates, numbers, or awards
- **Downloads as PDF or Word.** The PDF has real, selectable text that resume-screening software can read

## Built with

| Part | Tools |
| --- | --- |
| Website | React 19, Vite, jsPDF, docx |
| Server | Node.js, Express |
| AI | OpenAI API |
| Hosting | GitHub Pages (website), Render (server) |

## How it works

The website never holds the AI key. It sends your notes to a small [separate server](https://github.com/ErvinClay13/allie-resume-backend), which keeps the key private, limits how many requests each visitor can make, and only accepts requests from this site.

## Run it on your computer

You need Node.js 20 or newer.

```bash
git clone https://github.com/ErvinClay13/Allie-AI-Resume.git
cd Allie-AI-Resume/allie-resume-ai
npm install
npm run dev
```

The site opens at `http://localhost:5173/Allie-AI-Resume/` and uses the live server by default. To use your own server, set `VITE_API_URL` to its address.

## Author

Built by [Ervin Clay](https://ervinclay13.github.io/my-portfolio/).
