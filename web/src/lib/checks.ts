/**
 * The seven checks, in the API's order (CHECK_ORDER in api/app/checks/models.py), described for
 * people who haven't run one yet. Shown on the landing page and beside the upload form.
 */
export const CHECKS: { title: string; body: string }[] = [
  { title: "Balances add up", body: "Every running balance is recalculated, so an edited number stands out." },
  { title: "Documents agree", body: "The salary paid into the account matches the take-home pay on the payslip." },
  { title: "Payslip is realistic", body: "Tax and National Insurance fit the stated salary." },
  { title: "Employer is real", body: "Checked against the public Companies House register." },
  { title: "Looks like real life", body: "The everyday spending a genuine account would show." },
  { title: "Names match", body: "The same person on every document." },
  { title: "Files weren't tampered with", body: "Mismatched fonts, and files changed after they were issued." },
];
