export interface ApiResponse<T> {
  success: boolean;
  status: number;
  message: string;
  data: T;
  timestamp?: string;
  path?: string;
}

export interface PagedResponse<T> {
  content: T[];
  pageNumber: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
  empty: boolean;
}

export interface PageResponse<T> extends PagedResponse<T> {}

export interface ApiError {
  success?: boolean;
  status?: number;
  message?: string;
  data?: unknown;
  timestamp?: string;
}
