export interface CreateOrderInput {
  reference: string;
  description: string;
  amount: number;
  currency: string;
  requestId: string;
}

export interface CreatedOrder {
  orderId: string;
  approveUrl: string;
}

export interface CapturedOrder {
  captureId: string;
  fee: number | null;
}

export interface RefundInput {
  captureId: string;
  amount: number;
  currency: string;
  requestId: string;
}

export interface RefundResult {
  refundId: string;
  completed: boolean;
}

export interface PaymentGateway {
  readonly name: string;
  createOrder(input: CreateOrderInput): Promise<CreatedOrder>;
  captureOrder(orderId: string, requestId: string): Promise<CapturedOrder>;
  refund(input: RefundInput): Promise<RefundResult>;
}

export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');
