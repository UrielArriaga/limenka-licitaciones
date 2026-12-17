import { apiClient } from '@/lib/apiClient';
import {
  CreatePurchaseRequestInput,
  PurchaseRequest,
} from '../types/purchaseRequest.types';

type ApiRecord = Record<string, unknown>;

const asRecord = (value: unknown): ApiRecord =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as ApiRecord)
    : {};

const unwrapList = (payload: unknown): ApiRecord[] => {
  const root = asRecord(payload);
  const value = root.results ?? root.data ?? payload;
  return Array.isArray(value) ? value : [];
};

const normalizePurchaseRequest = (value: unknown): PurchaseRequest => {
  const item = asRecord(value);
  const tender = asRecord(item.tender);
  const rawItems = Array.isArray(item.items)
    ? item.items
    : Array.isArray(item.purchase_request_items)
      ? item.purchase_request_items
      : [];
  return {
  id: String(item.id || item._id || ''),
  folio: item.folio || item.number || item.code,
  tender_id: String(item.tender_id || item.tenderId || ''),
  tender_folio: String(
    tender.folio || tender.number || item.tender_folio || item.tender_number || ''
  ) || undefined,
  tender_name: String(
    tender.name || tender.concept || item.tender_name || ''
  ) || undefined,
  status: String(item.status || 'draft'),
  assigned_buyer_user_id:
    item.assigned_buyer_user_id || item.assignedBuyerUserId,
  due_at: item.due_at || item.dueAt,
  sent_at: item.sent_at || item.sentAt,
  created_at: item.created_at || item.createdAt,
  items: rawItems.map((rawItem, index) => {
    const requestItem = asRecord(rawItem);
    const rawComponents = Array.isArray(requestItem.components)
      ? requestItem.components
      : Array.isArray(requestItem.purchase_request_components)
        ? requestItem.purchase_request_components
        : [];
    return {
      line_number: String(
        requestItem.line_number || requestItem.lineNumber || index + 1
      ),
      product_opportunity_id: String(
        requestItem.product_opportunity_id ||
          requestItem.productOpportunityId ||
          ''
      ) || undefined,
      description: String(requestItem.description || requestItem.name || ''),
      requested_quantity: Number(
        requestItem.requested_quantity || requestItem.requestedQuantity || 0
      ),
      requested_unit: String(
        requestItem.requested_unit || requestItem.requestedUnit || ''
      ),
      components: rawComponents.map((rawComponent) => {
        const component = asRecord(rawComponent);
        return {
          name: String(component.name || ''),
          specifications: String(component.specifications || '') || undefined,
          quantity_per_item: Number(
            component.quantity_per_item || component.quantityPerItem || 0
          ),
          required_unit: String(
            component.required_unit || component.requiredUnit || ''
          ),
        };
      }),
    };
  }),
  } as PurchaseRequest;
};

export const purchaseRequestService = {
  async listAll(): Promise<PurchaseRequest[]> {
    const response = await apiClient.get('/purchase_requests', {
      params: { skip: 1, limit: 100, count: 1, include: 'tender' },
    });
    return unwrapList(response.data).map(normalizePurchaseRequest);
  },

  async getById(requestId: string): Promise<PurchaseRequest> {
    const response = await apiClient.get(`/purchase_requests/${requestId}`);
    const root = asRecord(response.data);
    const results = Array.isArray(root.results) ? root.results : [];
    return normalizePurchaseRequest(
      results[0] || root.purchase_request || root.data || response.data
    );
  },

  async listByTender(tenderId: string): Promise<PurchaseRequest[]> {
    const response = await apiClient.get('/purchase_requests', {
      params: {
        tender_id: tenderId,
        skip: 1,
        limit: 100,
        count: 1,
      },
    });

    return unwrapList(response.data).map(normalizePurchaseRequest);
  },

  async create(
    payload: CreatePurchaseRequestInput,
    idempotencyKey: string
  ): Promise<PurchaseRequest> {
    const response = await apiClient.post('/purchase_requests', payload, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
    const root = asRecord(response.data);
    const results = Array.isArray(root.results) ? root.results : [];
    const created =
      results[0] || root.purchase_request || root.data || response.data;

    return normalizePurchaseRequest(created);
  },
};
