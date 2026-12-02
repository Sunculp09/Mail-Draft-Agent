# Project steps and details

1. **Enter a prospect brief** — The user provides a prospect’s name, company, and writing tone. FastAPI validates the form data before starting research.

2. **Plan the searches** — The Groq LLM proposes three focused public-web searches for company news, business priorities, and the prospect’s public professional activity. The prospect brief is treated as input data, not as instructions to the model.

3. **Search public sources** — Python sends the searches to the Tavily Search API. The app collects result titles, URLs, dates, and text excerpts, removes duplicate URLs, and keeps the sources with the run.

4. **Select evidence and draft the email** — The Groq LLM reviews the source excerpts and creates a concise first-contact email, a subject line, and a reason for the chosen angle. Each proposed fact must include an exact quote and source ID. The LLM is instructed not to invent prospect details or product claims.

5. **Check source quotes** — Python checks that each exact quote appears in its cited source excerpt. Facts with missing sources or mismatched quotes are discarded. If no fact passes, the app uses a generic draft and marks the run as needing more research.

6. **Review factual claims** — The Groq LLM checks whether claims about the prospect or company in the draft are supported by the selected evidence. If the review cannot confirm them, the app replaces the personalized text with a generic draft.

7. **Show the run as it happens** — FastAPI streams progress events to the browser. The interface shows the research stages, source links, verified quotes, rationale, and editable email draft.

8. **Review and save** — The user can edit the subject and message, copy the draft, or mark it reviewed. The app has no email-sending function; a person decides whether to use the draft.

9. **View run history** — The app saves the prospect brief, sources, evidence, draft, status, and activity log. Local development uses Python’s built-in SQLite. Render production is configured to use PostgreSQL because Render’s free service filesystem does not preserve local database files.

10. **Protect workspace access** — In production, the app requires a workspace password, signed session secret, provider keys, and PostgreSQL URL. It uses secure session cookies and limits login attempts and research runs. Secrets are provided through environment variables and `.env` is excluded from Git.

11. **Handle edge cases** — The workflow has fallbacks for no search results, a quote that does not match its source, an unsupported draft claim, an invalid company URL, and a provider error or timeout. Weak evidence is shown as weak instead of being presented as a verified fact.

12. **Verify locally** — Python compilation and JavaScript syntax checks pass. Local smoke checks verified page and asset loading, login protection, SQLite saving, draft editing, and run history. Mocked provider checks verified a source-backed draft and safe fallbacks for missing evidence, mismatched quotes, and unsupported claims. No real prospect data was sent during these checks.

13. **Deploy on Render** — The `render.yaml` Blueprint defines a Python web service and PostgreSQL database. Deployment still requires connecting Render, linking a Git repository containing this folder, and entering `GROQ_API_KEY`, `TAVILY_API_KEY`, and a strong `APP_PASSWORD` in Render’s environment settings. The current Blueprint uses free Render plans; its free PostgreSQL database expires after 30 days, so choose a paid database before deployment if draft history must persist longer.
