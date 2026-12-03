import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const airports = defineCollection({
  // One Markdown file per airport: src/content/airports/<iata-lowercase>.md
  loader: glob({ pattern: '**/*.md', base: './src/content/airports' }),
  schema: z.object({
    iata: z.string().length(3),
    airportName: z.string(),
    city: z.string(),
    country: z.string(),
    title: z.string().min(20).max(70),
    description: z.string().min(120).max(160),
    lastUpdated: z.coerce.date(),
    lastChecked: z.string(), // human-readable, e.g. "19 Nov 2026"
    currency: z.string(),
    summary: z.string(),
    cheapestOfficial: z.object({
      label: z.string(),
      price: z.string(),
      sourceUrl: z.string().url(),
    }),
    partners: z.array(z.string()).default([]),
    sources: z.array(z.object({ label: z.string(), url: z.string().url() })).min(2),
    faq: z.array(z.object({ q: z.string(), a: z.string() })).min(3),
    // Optional structured copy of rates already printed on the page. Omitted when a daily total cannot be copied without guessing.
    parkingRates: z
      .object({
        sourceUrl: z.string().url(),
        sourceLabel: z.string().min(3),
        note: z.string().optional(),
        options: z
          .array(
            z
              .object({
                name: z.string().min(1),
                note: z.string().optional(),
                perDay: z.number().nonnegative().optional(),
                bands: z
                  .array(
                    z.object({
                      through: z.number().int().positive().optional(),
                      each: z.number().nonnegative(),
                    }),
                  )
                  .min(1)
                  .optional(),
                stays: z
                  .array(
                    z.object({
                      days: z.number().int().positive(),
                      total: z.number().nonnegative(),
                      from: z.boolean().optional(),
                    }),
                  )
                  .min(1)
                  .optional(),
                weekTotal: z.number().nonnegative().optional(),
                afterDay: z.object({ day: z.number().int().min(2), each: z.number().nonnegative() }).optional(),
                package: z
                  .object({
                    minDays: z.number().int().positive(),
                    base: z.number().nonnegative(),
                    each: z.number().nonnegative(),
                  })
                  .optional(),
                freeDay: z.number().int().positive().optional(),
                prebookFromPerDay: z.number().positive().optional(),
                once: z.number().nonnegative().optional(),
              })
              .superRefine((opt, ctx) => {
                if (opt.bands?.length && (opt.perDay != null || opt.package || opt.stays?.length || opt.weekTotal != null || opt.freeDay != null)) {
                  ctx.addIssue({ code: 'custom', message: `${opt.name}: bands cannot be combined with another drive-up model` });
                }
                if ((opt.weekTotal != null || opt.afterDay || opt.freeDay != null) && opt.perDay == null) {
                  ctx.addIssue({ code: 'custom', message: `${opt.name}: week, after-day and free-day rates need perDay` });
                }
                const priced = Boolean(opt.bands?.length || opt.perDay != null || opt.package || opt.stays?.length || opt.prebookFromPerDay != null);
                if (!priced) ctx.addIssue({ code: 'custom', message: `${opt.name}: needs a published rate` });
                if (opt.bands) {
                  opt.bands.forEach((band, i) => {
                    const last = i === opt.bands!.length - 1;
                    if (!last && band.through == null) ctx.addIssue({ code: 'custom', message: `${opt.name}: only the last band can omit through` });
                    if (i > 0 && band.through != null && opt.bands![i - 1].through != null && band.through <= opt.bands![i - 1].through!) {
                      ctx.addIssue({ code: 'custom', message: `${opt.name}: band ends must increase` });
                    }
                  });
                }
              }),
          )
          .min(1),
      })
      .optional(),
  }),
});

const guides = defineCollection({
  // One Markdown file per guide: src/content/guides/<slug>.md
  // Every fact in a guide must come from the linked airport pages (same check dates) or an official source listed in `sources`.
  loader: glob({ pattern: '**/*.md', base: './src/content/guides' }),
  schema: z.object({
    title: z.string().min(20).max(70),
    description: z.string().min(120).max(160),
    keyword: z.string(), // the search query this guide targets
    topic: z.enum(['Parking', 'Lounges', 'Budget travel']),
    airports: z.array(z.string()).default([]), // airport collection ids, e.g. ["jfk"]
    partners: z.array(z.string()).default([]), // keys from src/data/partners.json
    answer: z.string(), // one-paragraph quick answer shown in the ticket at the top
    lastUpdated: z.coerce.date(),
    lastChecked: z.string(),
    order: z.number().default(100),
    sources: z.array(z.object({ label: z.string(), url: z.string().url() })).default([]),
  }),
});

export const collections = { airports, guides };
