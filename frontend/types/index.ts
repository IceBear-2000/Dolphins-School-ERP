export interface School {
  id: number;
  name: string;
  address: string;
  city: string;
  state: string;
  contact_number: string;
  email: string;
  principal_name: string;
  affiliation_board: string;
  academic_year: string;
  is_active: boolean;
  created_at: string;
}

export interface User {
  id: number;
  name: string;
  email: string;
  mobile: string;
  role_name: string;
  school_name: string;
  school_id: number;
  status: string;
  last_login: string;
  created_at: string;
}

export interface Role {
  id: number;
  name: string;
  is_fixed: boolean;
  school_ids: number[];
  school_names: string[];
  created_at: string;
}

export interface Permission {
  id: number;
  module: string;
  action: string;
  description: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
}