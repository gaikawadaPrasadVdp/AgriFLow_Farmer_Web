export type TransactionDirection = 'credit' | 'debit';
export type TransactionStatus = 'pending' | 'completed' | 'failed' | string;

export interface TransactionOut {
  id: string;
  reference_type: string;
  reference_id?: string | null;
  amount: number;
  direction: TransactionDirection | string;
  status: TransactionStatus;
  description?: string | null;
  invoice_number?: string | null;
  transaction_id?: string | null;
  created_at: string;
}

export interface PublicStatsResponse {
  farmers: number;
  crops: number;
  seeds: number;
  warehouses: number;
}
