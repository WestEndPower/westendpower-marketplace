# Tractor spec lookup

This Worker is available for a future API integration. The Implements page currently opens ChatGPT or Gemini in a separate tab and uses manually entered tractor specs. That workflow works independently of this Worker. The Worker takes only tractor brand and model. It does not read or change the workbook, cart, or order.

Deploy the Worker to the existing West End Cloudflare account. Run these commands from this directory with Wrangler authenticated to that account.

```sh
npx wrangler secret put OPENAI_API_KEY
npx wrangler deploy
```

Use a dedicated OpenAI project key with an appropriate project budget. The optional API endpoint is `https://westendpower-tractor-specs.westendpower-nm.workers.dev/tractor-specs`. The Worker defaults to `gpt-6.1-terra`. Set `TRACTOR_SPECS_MODEL` in Wrangler to use another Responses API model that supports web search and structured outputs.

The lookup searches known manufacturer domains first and distinguishes that result from an unrestricted search. It returns only source-backed values for customers to review. The Implements page uses workbook specs from the published Yanmar attachments CSV for fitment. It does not write AI results back to the catalog.
