# DietX

## Environment variables

| Name | Where it is used |
|---|---|
| `GROQ_API_KEY` | Server only (`api/`). Never give it a `VITE_` prefix: those are published in the site's JavaScript. |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Browser and server |
| `VITE_USDA_API_KEY` | Browser (food search) |

## Running locally

AI features need the `api/` functions, which `npm run dev` does not serve. Use `npx vercel dev` instead.

## Pantry-based plans

Choose **Use my pantry** after the onboarding questions (or the coach interview), or **Plan from my pantry** on an existing saved plan. Enter available foods, optionally their total quantities in g/kg/ml/l/pieces, and select one or seven days. Water is the only implicit staple. Approved additions are tracked separately for the grocery list.

The authenticated `/api/pantry-plan` endpoint asks for additional ingredients when there are gaps, checks exact ingredient names and cumulative amounts, and returns a draft. It never scales portions to fit targets after generation. The user reviews and confirms it before saving; a replacement affects only the selected dates, extending the plan if necessary. Stored day-level pantry metadata preserves warnings and the additional grocery requirements without a schema change.

Pantry nutrition is estimated, not clinically verified. The endpoint rejects substantially inadequate or restricted plans; individualized medical diets are not supported. Ordinary AI meal edits are disabled on pantry days and whole-week edits are disabled on weeks containing pantry days, so users must replan with current pantry quantities.

Run `npm test`, `npm run lint`, and `npm run build` to verify locally. Live AI generation requires the existing Groq and Supabase configuration.

---

# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) (or [oxc](https://oxc.rs) when used in [rolldown-vite](https://vite.dev/guide/rolldown)) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
