export interface UpdatePaymentInitiationParams {
  paymentId: string;
  gateway: string;
  method?: string;
  userId: string;
  pushHistory?: boolean;
}

export interface UpdatePaymentStatusParams {
  paymentStatus: string;
  paymentId: string;
  gateway: string;
  method?: string;
  userId: string;
}

export interface InitiatePaymentParams {
  orderId: string;
  userId: string;
  method?: string;
}

export interface PaymentWebhookPayload {
  orderId: string;
  status: string;
  paymentId: string;
  gateway: string;
  method?: string;
  [key: string]: any;
}
