# Nutrition defaults

SRS 6.8 requires a documented scientific reference for every default number.
The values live in `src/domain/targets.ts`, `src/domain/weight.ts` and `src/domain/weekly.ts`.

Every result is an estimate that the user can change. None of it is medical advice.

## Supported by a source

| Default | Value | Source |
|---|---|---|
| Resting energy | Mifflin–St Jeor | [PubMed 2305711](https://pubmed.ncbi.nlm.nih.gov/2305711/), named in the SRS |
| Protein | 1.8 g/kg/day | Inside the SRS range of 1.4–2.0 g/kg ([ISSN](https://link.springer.com/article/10.1186/s12970-017-0177-8)) and the 1.6–2.2 g/kg of [Iraki 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6680710/) |
| Energy per gram | 4 / 4 / 9 kcal | SRS 6.7 |
| Fat share | 27% of calories | Inside the 20–35% range for adults ([Manore 2005](https://pubmed.ncbi.nlm.nih.gov/16004827/)) |
| Fiber | 14 g per 1,000 kcal | [Shaw 2024](https://pubmed.ncbi.nlm.nih.gov/39203848/), [Li 2023](https://pubmed.ncbi.nlm.nih.gov/37892509/) |
| Calorie minimum | 1,200 kcal (female), 1,500 kcal (male) | Lower ends of the weight-loss intakes in the [2013 AHA/ACC/TOS guideline](https://pmc.ncbi.nlm.nih.gov/articles/PMC5819889/) |
| Fastest expected loss | 1% of body weight a week | 0.5–1% in [Helms 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC4033492/) |
| Expected gain | 0.25–0.5% of body weight a week | [Iraki 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6680710/) |

## Milder than the source

| Default | Value | Compared with |
|---|---|---|
| Weight loss | −450 kcal | The 2013 guideline uses a deficit of 500 kcal or more |
| Muscle gain | +250 kcal | [Slater 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6710320/) suggests about 360–480 kcal |

## No source found: product choices that need review

| Default | Value | Note |
|---|---|---|
| Activity multipliers | 1.2 / 1.375 / 1.55 / 1.725 / 1.9 | Widely used, but no primary source was found. The [FAO/WHO/UNU table](https://www.fao.org/4/y5686e/y5686e07.htm) uses other ranges: 1.40–1.69, 1.70–1.99 and 2.00–2.40 |
| Recomposition | −150 kcal | From the design prototype |
| Water | 2,500 ml | From the design prototype |
| Calorie "on target" | within 10% | Display choice |
| Check-in step | 100 kcal, at most every 21 days | Kept small on purpose |
| Maintenance band | ±0.25% a week | Display choice |
| Slowest expected loss | 0.25% a week | Below it, a change is suggested |

A dietitian should review this last table before a public release.
