
export type FeedbackStatus = "pending" | "reviewed" | "resolved";

export interface IFeedback {
  _id: string;
  fullName: string;
  email: string;
  phone: string;
  orderNumber?: string;

  productQualityRating: number;
  priceRating: number;
  customerServiceRating: number;

  comments?: string;
  wouldRecommend: boolean;

  status: FeedbackStatus;

  createdAt: string;
}

export interface FeedbackStatistics {
  total: number;
  returned: number;
  productQuality: number;
  price: number;
  customerService: number;
  recommended: number;
}
