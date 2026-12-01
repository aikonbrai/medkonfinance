export type CurrencyCode = "BRL" | "USD" | "EUR" | "GBP";

export type MemberRole = "admin" | "controller" | "member" | "viewer";

export interface Workspace {
  id: string;
  name: string;
  legal_name: string;
  cnpj: string;
  phone: string;
  address: string;
  billing_email: string;
  fiscal_year_start: number;
  currency: CurrencyCode;
  buffer_amount: number;
  approval_threshold: number;
  logo_url?: string | null;
  logo_path?: string | null;
}

export interface WorkspaceMember {
  id: string;
  workspace_id: string;
  user_id?: string | null;
  email: string;
  full_name: string;
  job_title: string;
  role: MemberRole;
  avatar_url?: string | null;
  status: "active" | "invited";
}

export interface BankAccount {
  id: string;
  workspace_id: string;
  name: string;
  mask: string;
  account_type: "operating" | "tax_reserve" | "treasury";
  institution: string;
  balance: number;
  apy: number;
}

export type CardTheme = "ink" | "citron" | "lavender" | "sky" | "teal" | "rose";

export interface CorporateCard {
  id: string;
  workspace_id: string;
  label: string;
  holder_name: string;
  holder_initials: string;
  last4: string;
  card_type: "physical" | "virtual";
  theme: CardTheme;
  exp_date: string;
  monthly_limit: number;
  spent_month: number;
  frozen: boolean;
  description: string;
}

export interface Transaction {
  id: string;
  workspace_id: string;
  account_id?: string | null;
  account_label: string;
  card_id?: string | null;
  tx_date: string;
  description: string;
  sublabel: string;
  category: string;
  amount: number;
  status: "posted" | "pending";
  receipt_url?: string | null;
  receipt_path?: string | null;
  receipt_status: "attached" | "missing" | "not_required";
}

export type BillStatus = "to_review" | "needs_approval" | "scheduled" | "overdue" | "paid";

export interface Bill {
  id: string;
  workspace_id: string;
  code: string;
  vendor_name: string;
  vendor_initials: string;
  description: string;
  category: string;
  due_date: string;
  pay_on?: string | null;
  status: BillStatus;
  amount: number;
  attachment_url?: string | null;
  attachment_path?: string | null;
}

export type InvoiceStatus = "draft" | "sent" | "overdue" | "paid";

export interface Invoice {
  id: string;
  workspace_id: string;
  code: string;
  customer_name: string;
  customer_initials: string;
  description: string;
  issued_date: string;
  due_date: string;
  status: InvoiceStatus;
  amount: number;
  last_reminded_at?: string | null;
  attachment_url?: string | null;
}

export interface Payee {
  id: string;
  workspace_id: string;
  name: string;
  initials: string;
  kind: "vendor" | "customer";
  category: string;
  email: string;
  phone: string;
  payment_method: string;
  total_volume: number;
}

export interface BudgetItem {
  id: string;
  workspace_id: string;
  month_key: string;
  category: string;
  group_name: string;
  monthly_limit: number;
  spent_amount: number;
}

export interface LoanContract {
  id: string;
  workspace_id: string;
  name: string;
  lender: string;
  description: string;
  kind: "loan" | "credit_line";
  borrowed_amount: number;
  balance_left: number;
  credit_limit: number;
  rate_pct: number;
  monthly_payment: number;
  payments_made: number;
  total_payments: number;
  next_payment_date?: string | null;
  payoff_label: string;
}

export interface PayrollPerson {
  id: string;
  workspace_id: string;
  full_name: string;
  initials: string;
  role_title: string;
  pay_type: "salary" | "hourly";
  annual_salary: number;
  hourly_rate: number;
  default_hours: number;
  active: boolean;
}

export interface PayrollRun {
  id: string;
  workspace_id: string;
  pay_date: string;
  period_label: string;
  status: "needs_approval" | "approved" | "paid";
  gross_total: number;
  employer_tax_total: number;
  total_cash_out: number;
  people_count: number;
}

export interface CloseTask {
  id: string;
  workspace_id: string;
  month_key: string;
  group_name: string;
  title: string;
  owner_name: string;
  owner_initials: string;
  due_label: string;
  done: boolean;
  done_at?: string | null;
}

export interface SavedReport {
  id: string;
  workspace_id: string;
  name: string;
  metric: string;
  range_key: string;
}

export interface ActivityItem {
  id: string;
  workspace_id: string;
  actor_name: string;
  actor_initials: string;
  message: string;
  target_route: string;
  created_at: string;
}

export interface CrmSnapshot {
  workspace: Workspace;
  members: WorkspaceMember[];
  accounts: BankAccount[];
  cards: CorporateCard[];
  transactions: Transaction[];
  bills: Bill[];
  invoices: Invoice[];
  payees: Payee[];
  budgets: BudgetItem[];
  loans: LoanContract[];
  payrollPeople: PayrollPerson[];
  payrollRuns: PayrollRun[];
  closeTasks: CloseTask[];
  savedReports: SavedReport[];
  activity: ActivityItem[];
}

export interface ToastMessage {
  id: string;
  text: string;
  tone?: "default" | "good" | "bad";
  undoLabel?: string;
  onUndo?: () => void;
}

export interface WorkspaceSummaryItem {
  id: string;
  role: MemberRole;
  memberName: string;
  jobTitle: string;
  avatarUrl?: string | null;
  workspace: Workspace;
}
