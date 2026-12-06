<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep the donation dialog on Radix Dialog primitives with shared Button controls so focus trapping, Escape dismissal, and focus restoration work consistently.
- Medical documents open in a Radix dialog with shared Buttons; load PDF.js and its bundled worker only in browser effects so PDFs render on mobile without SSR browser dependencies.
