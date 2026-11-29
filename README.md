# Caviar Empire

A standalone 3D browser prototype for the Founders’ Plot. Players advance from an empty lot through a park bench, tent, apartment, house, mansion, grand mansion, and skyscraper. The bench requires the player’s chosen focus challenge. The other two pillars are optional at that stage. Later upgrades require all three.

## Dev3pack build disclosure

The November 27–29, 2026 submission extends [ROE Protocol](https://github.com/xstacy3/Roe-protocol), the existing Solana education marketplace.

| When | Work |
| --- | --- |
| Before the event | ROE Protocol's Solana Devnet program, educational product registration, SOL and USDC revenue sharing, purchase receipts, and the CAVIAR MINDSET marketplace frontend. The [November 24 repository history](https://github.com/xstacy3/Roe-protocol/commits/main/) records that baseline. |
| During the event | CAVIAR EMPIRE's playable estate and daily plan, action, and review loop, pillar rewards, Shopify graduate access with Supabase completion sync, server-side mission and estate persistence, and integration of Solana certificate lookup and wallet verification into the game. The [mentor preview](#hackathon-mentor-preview) adds personalized goal generation, a handoff into daily tasks, and optional mentor audio. |

The public game entry is the [verification preview](https://verification-caviar-empire-test.theroevault.workers.dev/missions). A Roe Vault graduate account unlocks the live missions. AI text and speech passed automated and browser tests with simulated responses. Live provider verification requires preview credentials. The [Solana Devnet program](https://explorer.solana.com/address/AgLgRNkHxgryW1c254Fm1X7Jo9FnuL9C3KeDCCZbihdb?cluster=devnet) is the existing ROE Protocol deployment.

The game source uses the [MIT License](LICENSE). Vendored Three.js retains its [upstream license](vendor/THREE-LICENSE.txt).

## Play locally

From this folder, run `npm run dev` and open [the local game](http://127.0.0.1:4173). The preview uses Python 3 and the scripts use Node/npm. Three.js is bundled under its MIT license, so the game itself can run offline. Use a browser with WebGL 2 enabled.

- Walk with WASD and sprint with Shift. Drag the scene or use the arrow keys to orbit the camera.
- Approach a floating gold diamond and press E or click the interaction prompt.
- Choose your first focus, pick or write a goal, describe your starting point, and set a weekly time budget. Mission templates use the selected goal and time budget. Use **My goal** to revise your plan.
- Set a personal goal, tracking unit, and starting target for Money (left of the path), Mindset (right), and Wellness (farther up on the right). Log completed work and a written reflection. Targets rise by one starting target each stage.
- Return to the end of the path after completing the required challenges to spend your demo credits on the next build. Previous saves with a completed starter house resume at House.
- On touch, use the directional pad and drag the scene to look around.
- Reload on the same browser and origin to resume. Clear the site’s local storage to replay from the vacant plot.

## Source and checks

`src/world.js` contains the original procedural geometry, textures, lighting, props and avatar. `src/main.js` handles the camera, input, animation, collisions, and HUD. `src/progress.js` contains mission and reward rules.

Run `npm test` for reward, build, and save-state checks. Run `npm run build` to assemble `dist/` for any static HTTP host. A build can be played locally by serving that folder over HTTP.

## Prototype limits

The graphics use lightweight procedural models, simple walk animation, and exterior-only structures. Goal work is self-reported. Each new stage asks for fresh work, and the game does not independently verify entries. Progress stays in local browser storage. The UI labels rewards as demo credits. The local preview includes a labeled goal and mentor sample, three visible pillar rewards, and a cosmetic holder preview. The optional Devnet certificate lookup is separate from Mainnet holder verification. The prototype does not submit on-chain transactions.

## Learning program pilot

Open **Programs** to choose Money Foundations. Complete the first two lessons to unlock the Park bench and Tent through the build marker. Estates already past those stages can complete the lessons at their current property. The Caviar Personality Test is pending integration.

**Caviar Mindset Introduction** is a two-lesson program under Programs. Pass both lesson checks to unlock its two game missions. On a new estate, complete the first mission and build the Park bench, then complete the follow-up mission and build the Tent. This local course simulation stores progress in the browser. The authenticated graduate route uses the separate server-side gate below.

## Daily mission demo

Open [the demo graduate](http://127.0.0.1:4173/?demo=graduate) and choose **Today’s tasks**. The program is simulated as completed, and daily progress is stored separately from your existing estate. The [demo learner](http://127.0.0.1:4173/?demo=learner) illustrates the pre-completion lock. These demo URLs are fixtures and do not authenticate Shopify customers.

Log the plan, action, and review to count a local calendar day. The bench requires three counted days, the tent six more, and each subsequent stage requires three more counted days than the last. A day cannot be reused after an upgrade. Visit the build marker at the end of the path when your stage is ready.

Each stage adds exactly one construction piece after three tasks are logged on the same local calendar day. The bench gains its legs on the first counted day, its seat on the second, and its backrest on the third. The tent adds pegs, a groundsheet, poles, and its cover. Larger builds rise in sections. Finished pieces survive a day change. An unfinished day adds zero pieces. Finalizing a build still requires the stage's full number of counted days and a visit to the build marker.

The introduction's daily assignments apply the course's plan, measure, and adjust lessons to a spending review, conversation rehearsal, or movement break. The verified program automatically assigns one activity per local day and uses it for all three tasks. Results remain self-reported.

## Authenticated staging setup

The Worker serves `/missions` as the Shopify Customer Account entry. It uses PKCE, checks signed identity claims at the callback and queries the existing Shopify course metafield. A Shopify-completed customer also needs the matching completed row in Supabase. Missing configuration or an upstream failure closes the gate. Demo routes remain independent and never grant authenticated API access.

The Worker first checks existing non-demo records in `public.program_completions` through its relationships to `players` and `programs`. After Shopify verifies a new graduate, the Worker records their customer GID and program in `public.shopify_game_completions` without requiring a separate Supabase Auth login. Apply `server/shopify-completion-sync.sql` before deploying. Repeated requests ignore duplicate records, and Shopify still has to confirm completion on every access check.

Set these values in the staging Worker's environment:

| Setting | Purpose |
| --- | --- |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Server-side Data API read. Keep the service-role key out of the browser and repository. |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | Server-side Responses API with a model that supports JSON output. Only verified graduates can call it. |
| `CERTIFICATE_PROOF_SECRET` | High-entropy Worker secret for time-limited, session-bound wallet challenges. |
| `SOLANA_MAINNET_DAS_URL` | HTTPS Mainnet DAS endpoint that indexes Metaplex Core assets. |
| `SOLANA_DEVNET_RPC_URL` | Optional HTTPS Devnet override for the educational certificate lookup. |

The Mainnet holder check verifies a Phantom message signature and looks for an unburned asset belonging to the 888 VAULT Core collection. The Gold Pearl beacon is a session-only cosmetic. A public Devnet certificate lookup does not confer holder status.

Apply `server/estate-progress.sql` before deploying the server-save build. The signed-in Worker stores mission notes and estate stages by verified Shopify customer ID. It derives completed days from three sequential tasks, uses a server date in the timezone set when the save was created, and rejects writes with a stale revision. Character and goal preferences and the standalone demo still save in the browser. Earlier browser-only progression is retained in local storage and is not imported as verified progress.

Run `npm test` and `npm run build` before deployment. Verify an incomplete learner becoming a graduate, a signed-in estate restored in a second browser session, and eligible and ineligible Mainnet wallets before promoting the verification preview.

## Hackathon mentor preview

The [verification preview](https://verification-caviar-empire-test.theroevault.workers.dev/missions) uses the registered Shopify callback at that hostname. Build with `npm run build`. Upload with `wrangler versions upload --preview-alias verification --keep-vars`. This updates the preview URL without routing main-demo traffic to the uploaded version. The version preview shares the configured Shopify and Supabase resources, so use a designated graduate test account.

Add `OPENAI_API_KEY`, `OPENAI_MODEL`, `ELEVENLABS_API_KEY`, and `ELEVENLABS_VOICE_ID` as preview version secrets using `--secrets-file` on that upload command. Use a private, operator-created file outside the checkout or use the interactive command below. Keep `CERTIFICATE_PROOF_SECRET` available in the preview for the voice authorization signature. For example, use `gpt-5.4-mini` and ElevenLabs' George voice (`JBFqnCBsd6RMkjVDRZzb`), or enter your own supported model and voice ID. To enable only text, omit both ElevenLabs settings.

From this directory, run the following in your own terminal. It prompts privately for keys and removes the temporary secrets file after the upload. Use a signed-in Wrangler installation.

```sh
python3 - <<'PY'
import getpass
import json
import subprocess
import tempfile

secrets = {
    "OPENAI_API_KEY": getpass.getpass("OpenAI API key: ").strip(),
    "OPENAI_MODEL": input("OpenAI model [gpt-5.4-mini]: ").strip() or "gpt-5.4-mini",
}
if not secrets["OPENAI_API_KEY"]:
    raise SystemExit("An OpenAI key is required.")
voice_key = getpass.getpass("ElevenLabs API key (Enter to skip voice): ").strip()
if voice_key:
    secrets["ELEVENLABS_API_KEY"] = voice_key
    secrets["ELEVENLABS_VOICE_ID"] = input("ElevenLabs voice ID [George]: ").strip() or "JBFqnCBsd6RMkjVDRZzb"
with tempfile.NamedTemporaryFile(mode="w", suffix=".json") as secrets_file:
    json.dump(secrets, secrets_file)
    secrets_file.flush()
    subprocess.run([
        "npx", "wrangler", "versions", "upload", "--preview-alias", "verification",
        "--keep-vars", "--secrets-file", secrets_file.name,
    ], check=True)
PY
```

Use a same-day test goal before logging the first task so the new focus becomes today's track. Sign in as a verified graduate, open **Goal & mentor**, choose a focus and starting point, and ask the AI mentor. Generate voice and play the clip. Accept the goal and confirm the first action opens in **Today's tasks**. If work was already logged under a different pillar, the existing day's assignment remains in place. Preferences save in that browser, and mission logs and construction continue to save through Supabase.
