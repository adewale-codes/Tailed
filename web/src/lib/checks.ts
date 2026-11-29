/**
 * The seven checks, in the API's order (CHECK_ORDER in api/app/checks/models.py), described for
 * people who haven't run one yet. Shown beside the upload form ("What we check") and used for the
 * check names on the live checks screen before the first progress update arrives.
 * Wording from the approved upload screen; the seventh (file signals) isn't on it but is a real check.
 */
export const CHECKS: { title: string; body: string }[] = [
  { title: "Balances add up", body: "Every line is re-calculated, so edited numbers stand out." },
  { title: "Documents agree", body: "Salary on the statement matches take-home on the payslip." },
  { title: "Payslip is realistic", body: "Tax and National Insurance fit the stated salary." },
  { title: "Employer is real", body: "Checked against the public company register." },
  { title: "Looks like real life", body: "Spending patterns a genuine account would show." },
  { title: "Names match", body: "The same person on every document." },
  { title: "File signals", body: "No sign the files were edited after they were issued." },
];
