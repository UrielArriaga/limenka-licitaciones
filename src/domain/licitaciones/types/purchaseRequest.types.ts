export type PurchaseRequestStatus =
  | 'draft'
  | 'submitted'
  | 'in_review'
  | 'completed'
  | 'cancelled';

export interface PurchaseRequestComponentInput {
  name: string;
  specifications?: string;
  quantity_per_item: number;
  required_unit: string;
}

export interface PurchaseRequestItemInput {
  line_number: string;
  product_opportunity_id?: string;
  description: string;
  requested_quantity: number;
  requested_unit: string;
  components: PurchaseRequestComponentInput[];
}

export interface CreatePurchaseRequestInput {
  tender_id: string;
  submit: boolean;
  due_at?: string;
  items: PurchaseRequestItemInput[];
}

export interface PurchaseRequest {
  id: string;
  folio?: string;
  tender_id: string;
  tender_folio?: string;
  tender_name?: string;
  status: PurchaseRequestStatus | string;
  assigned_buyer_user_id?: string;
  due_at?: string;
  sent_at?: string;
  created_at?: string;
  items?: PurchaseRequestItemInput[];
}
