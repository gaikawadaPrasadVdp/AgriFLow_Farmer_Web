import { apiClient } from './apiClient';
import { PaginatedResponse, TransactionOut } from '@/types';

export interface TransactionQueryParams {
  page?: number;
  pageSize?: number;
  fromDate?: string;
  toDate?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export const transactionService = {
  // List farmer financial transactions with pagination, date filters & sorting
  getTransactions: async (
    params: TransactionQueryParams = {}
  ): Promise<PaginatedResponse<TransactionOut>> => {
    const { page = 1, pageSize = 10, fromDate, toDate, search, sortBy, sortOrder } = params;
    const response = await apiClient.get<PaginatedResponse<TransactionOut>>(
      '/farmer/transactions',
      {
        params: {
          page,
          page_size: pageSize,
          ...(fromDate ? { from_date: fromDate } : {}),
          ...(toDate ? { to_date: toDate } : {}),
          ...(search && search.trim() ? { search: search.trim() } : {}),
          ...(sortBy ? { sort_by: sortBy, sort_order: sortOrder || 'desc' } : {}),
        },
      }
    );
    return response.data;
  },
};
