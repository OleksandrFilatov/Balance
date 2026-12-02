# Payroll forecast for 2027

Checked 2 December 2026. The application uses a **draft forecast**, not a final 2027 payroll calculation.

- BMF PAP draft dated 8 October 2026, Anlage 1, pages 14 and 39: annual allowance 12,564 EUR, tariff coefficients and thresholds, social-insurance deduction parameters. The standard monthly class-I flow is shared with the existing PAP engine; the 2027 parameter and tariff methods are separate. Age relief, bonuses, church tax and child tax allowances are outside the supported configuration.
- Approved 2027 contribution ceilings: pension/unemployment 8,850 EUR per month; health/care 6,375 EUR per month. Employee pension 9.3%, unemployment 1.3%, health 7.3% plus half the user's configured Zusatzbeitrag.
- The forecast follows the draft's **proposed** childless care surcharge of 0.9%, with the Saxony allocation and existing child discounts. This assumption remains provisional; it is not presented as enacted law.
- Tax year is reported as 2027 and status remains `PROVISIONAL`. The 2026 engine's numerical behavior is unchanged.
- Stored salary settings, receipts, manual household amounts, paid bills and deferred liabilities are not rewritten. Shift-based income forecasts use the updated live estimate.

Sources:

- [BMF draft and explicit provisional status](https://www.bundesfinanzministerium.de/Content/DE/Downloads/Steuern/Steuerarten/Lohnsteuer/Programmablaufplan/2026-10-08-PAP-2027-Entwurf.html)
- [BMF draft algorithm, Anlage 1](https://www.bundesfinanzministerium.de/Content/DE/Downloads/Steuern/Steuerarten/Lohnsteuer/Programmablaufplan/2026-10-08-PAP-2027-anlage-1-Entwurf.pdf?__blob=publicationFile&v=3)
- [DRV: Bundesrat approval on 20 November 2026](https://www.deutsche-rentenversicherung.de/DRV/DE/Ueber-uns-und-Presse/Presse/Meldungen/2026/261120-sv-rechengroessen-vo-2027)
- [TK: proposed 2027 care-insurance surcharge](https://www.tk.de/firmenkunden/versicherung/jahreswechsel/jw-beitraege-und-rechengroessen/pv-beitrag-2027-2148006)
